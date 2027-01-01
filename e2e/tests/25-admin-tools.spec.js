// Admin tools regression suite:
//  - system health check page (admin only, read-only diagnostics)
//  - AI task queue monitor: filters, detail view, XSS escaping, retry/recover actions, CSRF & auth
//  - settings page search / only-modified filtering (browser)
const { test, expect } = require('@playwright/test');
const { storageFor, assertNoPhpError } = require('../helpers/common');
const { resetDatabase, query, exec } = require('../helpers/db');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';

function sqlLiteral(s) {
  return "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "''") + "'";
}

async function newCtx(playwright, user, referer = `${BASE_URL}/admin/`) {
  return playwright.request.newContext({
    baseURL: BASE_URL,
    ignoreHTTPSErrors: true,
    extraHTTPHeaders: { Referer: referer },
    ...(user ? { storageState: storageFor(user) } : {}),
  });
}

function extractPostKey(html) {
  const m = String(html).match(/name=["']postkey["']\s+value=["']([^"']+)["']/i);
  return m ? m[1] : '';
}

function cleanupQueue() {
  exec('DELETE FROM openai_task_queue WHERE id BETWEEN 9201 AND 9210');
}

function insertTask(id, opts) {
  const {
    userId = 'testuser',
    taskType = 'ai_tutor.php',
    solutionId = 0,
    problemId = 1000,
    requestBody = '{}',
    status = 0,
    responseBody = '',
    errorMessage = '',
    updateExpr = 'NOW()',
  } = opts;
  exec(
    'INSERT INTO openai_task_queue (id,user_id,task_type,solution_id,problem_id,request_body,status,response_body,error_message,create_date,update_date) VALUES ' +
      `(${id},${sqlLiteral(userId)},${sqlLiteral(taskType)},${Number(solutionId)},${Number(problemId)},` +
      `${sqlLiteral(requestBody)},${Number(status)},${sqlLiteral(responseBody)},${sqlLiteral(errorMessage)},NOW(),${updateExpr})`
  );
}

test.describe('admin tools', () => {
  test.beforeAll(() => {
    resetDatabase();
  });

  test.beforeEach(() => {
    cleanupQueue();
  });

  test.afterAll(() => {
    cleanupQueue();
  });

  test('health check page renders diagnostics for admin and is hidden from normal users', async ({ playwright }) => {
    const admin = await newCtx(playwright, 'admin');
    const res = await admin.get('/admin/check.php');
    expect(res.status()).toBe(200);
    const body = await res.text();
    assertNoPhpError(body, 'admin/check.php');
    expect(body).toContain('系统自检');
    expect(body).toContain('PHP 版本');
    expect(body).toContain('数据库连接');
    expect(body).toContain('AI 任务队列');
    expect(body).toContain('重新检查');
    await admin.dispose();

    const user = await newCtx(playwright, 'testuser');
    const userRes = await user.get('/admin/check.php');
    const userBody = await userRes.text();
    expect(userBody).not.toContain('系统自检');
    expect(userBody).not.toContain('PHP 版本');
    await user.dispose();
  });

  test('AI queue lists, filters, shows details safely and rejects non-admin', async ({ playwright }) => {
    insertTask(9201, {
      status: 3,
      requestBody: JSON.stringify({
        model: 'stub-model',
        messages: [
          { role: 'system', content: '你是助教' },
          { role: 'user', content: '题目正文 <b>加粗</b>' },
        ],
      }),
      responseBody: JSON.stringify({ choices: [{ message: { content: '失败任务的响应 <script>alert(1)</script>' } }] }),
      errorMessage: '失败原因 <script>alert(1)</script>',
    });
    insertTask(9202, { status: 0 });
    insertTask(9203, { status: 1, updateExpr: 'DATE_SUB(NOW(), INTERVAL 10 MINUTE)' });
    insertTask(9204, {
      status: 3,
      taskType: 'problem_solution.php',
      solutionId: 999999,
      errorMessage: '题解失败且草稿不存在',
    });
    insertTask(9205, { status: 2, responseBody: JSON.stringify({ choices: [{ message: { content: '已完成' } }] }) });

    const admin = await newCtx(playwright, 'admin');
    const res = await admin.get('/admin/ai_queue.php');
    expect(res.status()).toBe(200);
    const html = await res.text();
    assertNoPhpError(html, 'admin/ai_queue.php');
    for (const id of [9201, 9202, 9203, 9204, 9205]) {
      expect(html).toContain(`#${id}`);
    }
    expect(html).toContain('待处理');
    expect(html).toContain('处理中');
    expect(html).toContain('已完成');
    expect(html).toContain('失败');
    expect(html).toContain('卡住');
    expect(html).toContain('不可重试');
    // 错误信息与任务内容必须转义，不能注入脚本
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('name="id" value="9201"');
    expect(html).not.toContain('name="id" value="9202"');

    const filtered = await admin.get('/admin/ai_queue.php?status=3');
    const filteredHtml = await filtered.text();
    assertNoPhpError(filteredHtml, 'admin/ai_queue.php?status=3');
    expect(filteredHtml).toContain('ai_queue.php?id=9201');
    expect(filteredHtml).toContain('ai_queue.php?id=9204');
    expect(filteredHtml).not.toContain('ai_queue.php?id=9202');

    const typed = await admin.get('/admin/ai_queue.php?type=ai_tutor.php');
    const typedHtml = await typed.text();
    assertNoPhpError(typedHtml, 'admin/ai_queue.php?type=ai_tutor.php');
    expect(typedHtml).toContain('ai_queue.php?id=9201');
    expect(typedHtml).not.toContain('ai_queue.php?id=9204');

    const detail = await admin.get('/admin/ai_queue.php?id=9201');
    expect(detail.status()).toBe(200);
    const detailHtml = await detail.text();
    assertNoPhpError(detailHtml, 'admin/ai_queue.php?id=9201');
    expect(detailHtml).toContain('stub-model');
    expect(detailHtml).toContain('你是助教');
    expect(detailHtml).toContain('题目正文 &lt;b&gt;加粗&lt;/b&gt;');
    expect(detailHtml).toContain('失败任务的响应 &lt;script&gt;alert(1)&lt;/script&gt;');
    expect(detailHtml).toContain('失败原因');
    expect(detailHtml).not.toContain('<script>alert(1)</script>');
    await admin.dispose();

    const user = await newCtx(playwright, 'testuser');
    const userRes = await user.get('/admin/ai_queue.php');
    const userHtml = await userRes.text();
    expect(userHtml).not.toContain('9201');
    expect(userHtml).not.toContain('aq-wrap');
    await user.dispose();
  });

  test('AI queue retry, recover, stalled recovery and CSRF protection', async ({ playwright }) => {
    insertTask(9201, { status: 3, errorMessage: 'HTTP 500' });
    insertTask(9203, { status: 1, updateExpr: 'DATE_SUB(NOW(), INTERVAL 10 MINUTE)' });
    insertTask(9204, {
      status: 3,
      taskType: 'problem_solution.php',
      solutionId: 999999,
      errorMessage: '题解失败',
    });
    insertTask(9206, { status: 1, updateExpr: 'DATE_SUB(NOW(), INTERVAL 15 MINUTE)' });
    insertTask(9207, { status: 3, errorMessage: '等待 CSRF 校验' });

    const admin = await newCtx(playwright, 'admin');

    // 1) retry failed task
    let page = await admin.get('/admin/ai_queue.php');
    let html = await page.text();
    let key = extractPostKey(html);
    expect(key).not.toBe('');
    let post = await admin.post('/admin/ai_queue.php', {
      form: { postkey: key, do: 'retry', id: '9201' },
    });
    expect(post.status()).toBe(200);
    let postHtml = await post.text();
    assertNoPhpError(postHtml, 'retry 9201');
    expect(postHtml).toContain('已重新加入队列');
    expect(query("SELECT status FROM openai_task_queue WHERE id=9201")).toBe('0');
    expect(query("SELECT IFNULL(error_message,'') FROM openai_task_queue WHERE id=9201")).toBe('');

    // 2) retry task whose problem_solution draft was deleted is refused
    page = await admin.get('/admin/ai_queue.php');
    html = await page.text();
    key = extractPostKey(html);
    post = await admin.post('/admin/ai_queue.php', {
      form: { postkey: key, do: 'retry', id: '9204' },
    });
    postHtml = await post.text();
    assertNoPhpError(postHtml, 'retry 9204');
    expect(postHtml).toContain('对应的题解草稿已删除');
    expect(query("SELECT status FROM openai_task_queue WHERE id=9204")).toBe('3');

    // 3) recover a single stale running task
    page = await admin.get('/admin/ai_queue.php');
    html = await page.text();
    key = extractPostKey(html);
    post = await admin.post('/admin/ai_queue.php', {
      form: { postkey: key, do: 'recover', id: '9203' },
    });
    postHtml = await post.text();
    assertNoPhpError(postHtml, 'recover 9203');
    expect(postHtml).toContain('已恢复为待处理');
    expect(query("SELECT status FROM openai_task_queue WHERE id=9203")).toBe('0');

    // 4) recover all stale running tasks
    page = await admin.get('/admin/ai_queue.php');
    html = await page.text();
    key = extractPostKey(html);
    post = await admin.post('/admin/ai_queue.php', {
      form: { postkey: key, do: 'recover_all' },
    });
    postHtml = await post.text();
    assertNoPhpError(postHtml, 'recover_all');
    expect(postHtml).toContain('恢复为待处理');
    expect(query("SELECT status FROM openai_task_queue WHERE id=9206")).toBe('0');

    // 5) missing postkey is rejected and does not modify data
    post = await admin.post('/admin/ai_queue.php', {
      form: { do: 'retry', id: '9207' },
    });
    postHtml = await post.text();
    expect(postHtml).toContain('post key fail');
    expect(query("SELECT status FROM openai_task_queue WHERE id=9207")).toBe('3');

    await admin.dispose();
  });

  test('settings page toolbar filters rows and tracks modified items', async ({ browser }) => {
    const context = await browser.newContext({ storageState: storageFor('admin'), baseURL: BASE_URL });
    const page = await context.newPage();
    await page.goto('/admin/settings.php', { waitUntil: 'load' });
    assertNoPhpError(await page.content(), 'settings browser');
    await expect(page.locator('#settings-toolbar')).toBeVisible();

    await page.fill('#cfg-search', 'OJ_AI_SOLUTION_AUTO');
    await expect(page.locator('#tab-features')).toHaveClass(/active/);
    const visible = await page
      .locator('.tab-content .row:not(.cfg-hidden) [name^="cfg_"]')
      .evaluateAll((els) => els.map((e) => e.name));
    expect(visible).toEqual(['cfg_OJ_AI_SOLUTION_AUTO']);
    await expect(page.locator('#cfg-filter-summary')).toContainText('匹配 1 项');

    await page.click('#cfg-reset-filter');
    await expect(page.locator('.tab-content .row.cfg-hidden')).toHaveCount(0);

    await page.click('.tab-nav a[data-tab="tab-system"]');
    await page.fill('input[name="cfg_OJ_NAME"]', 'TEST OJ');
    await expect(page.locator('#cfg-filter-summary')).toContainText('已修改 1 项');

    await page.check('#cfg-only-modified');
    const onlyModified = await page
      .locator('.tab-content .row:not(.cfg-hidden) [name^="cfg_"]')
      .evaluateAll((els) => els.map((e) => e.name));
    expect(onlyModified).toEqual(['cfg_OJ_NAME']);
    await expect(page.locator('#tab-system')).toHaveClass(/active/);

    await page.fill('#cfg-search', 'nothing-match-xyz');
    await expect(page.locator('#cfg-no-result')).toBeVisible();
    await expect(page.locator('#cfg-filter-summary')).toContainText('匹配 0 项');

    await page.fill('#cfg-search', 'OJ_NAME');
    await expect(page.locator('#cfg-no-result')).toBeHidden();
    await page.press('#cfg-search', 'Enter');
    expect(page.url()).toContain('/admin/settings.php');
    expect(await page.locator('input[name="cfg_OJ_NAME"]').inputValue()).toBe('TEST OJ');
    await expect(page.locator('#cfg-filter-summary')).toContainText('已修改 1 项');

    await context.close();
  });
});
