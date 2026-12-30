// Problem solutions (题解) regression suite:
//  - schema scripts contain problem_solution table
//  - admin create/edit/approve via backend, public list/detail and problem page entry
//  - user submission requires solved + config enabled, pending visible only to author/admin,
//    visible to others after approval
//  - AI generation through aiapi queue + cron.php stub updates the article draft
//  - browser rendering of Markdown/LaTeX with XSS sanitization
const { test, expect } = require('@playwright/test');
const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { storageFor, assertNoPhpError } = require('../helpers/common');
const { resetDatabase, query, exec } = require('../helpers/db');
const { withGlobal } = require('../helpers/config');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const WEB_ROOT = path.join(REPO_ROOT, 'trunk', 'web');
const AIAPI_DIR = path.join(WEB_ROOT, 'aiapi');
const LOCAL_PHP_BIN = path.resolve(__dirname, '../../../phpbin/php.exe');
const PHP_BIN = process.env.PHP_BIN || (fs.existsSync(LOCAL_PHP_BIN) ? LOCAL_PHP_BIN : 'php');
const PHP_INI = process.env.PHP_INI || path.resolve(__dirname, '../../../php-local.ini');
const STUB_PROVIDER = path.join(AIAPI_DIR, '_e2e_ai_stub.php');

function sqlLiteral(s) {
  return "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "''") + "'";
}

function extractPostKey(html) {
  const m = String(html).match(/name=["']postkey["']\s+value=["']([^"']+)["']/i);
  return m ? m[1] : '';
}

function parseJsonHex(hexSql) {
  const out = query(hexSql);
  return out === 'NULL' ? null : JSON.parse(Buffer.from(out, 'hex').toString('utf8'));
}

async function newCtx(playwright, user, headers = {}) {
  return playwright.request.newContext({
    baseURL: BASE_URL,
    ignoreHTTPSErrors: true,
    extraHTTPHeaders: { Referer: `${BASE_URL}/`, ...headers },
    ...(user ? { storageState: storageFor(user) } : {}),
  });
}

async function adminCtx(playwright) {
  return newCtx(playwright, 'admin', { Referer: `${BASE_URL}/admin/problem_solution_list.php` });
}

test.describe('problem solution', () => {
  test.beforeAll(() => {
    resetDatabase();
  });

  test.beforeEach(() => {
    exec('DELETE FROM problem_solution');
  });

  test.afterAll(() => {
    exec('DELETE FROM problem_solution');
    if (fs.existsSync(STUB_PROVIDER)) fs.rmSync(STUB_PROVIDER, { force: true });
  });

  test('schema scripts include problem_solution table', async () => {
    for (const rel of ['trunk/install/db.sql', 'trunk/install/update.sql', 'trunk/web/admin/update_db.php']) {
      const text = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
      expect(text, rel).toContain('problem_solution');
    }
    expect(query("SHOW TABLES LIKE 'problem_solution'")).toContain('problem_solution');
  });

  test('admin creates solution, public can view, problem page exposes entry', async ({ playwright }) => {
    const admin = await adminCtx(playwright);
    const listRes = await admin.get('/admin/problem_solution_list.php');
    expect(listRes.status()).toBe(200);
    const listHtml = await listRes.text();
    assertNoPhpError(listHtml, 'admin problem_solution_list');
    expect(listHtml).toContain('problem_solution_edit.php');

    const editPage = await admin.get('/admin/problem_solution_edit.php');
    expect(editPage.status()).toBe(200);
    const editHtml = await editPage.text();
    assertNoPhpError(editHtml, 'admin problem_solution_edit form');
    const key = extractPostKey(editHtml);
    expect(key).not.toBe('');

    const saveRes = await admin.post('/admin/problem_solution_edit.php', {
      form: {
        action: 'save',
        id: '',
        problem_id: '1000',
        title: 'A+B Problem 官方题解',
        content: '## 思路\n\n读入两个整数并输出它们的和。',
        status: '1',
        postkey: key,
      },
    });
    expect(saveRes.status()).toBe(200);
    const saveHtml = await saveRes.text();
    assertNoPhpError(saveHtml, 'admin problem_solution_edit save');
    expect(saveHtml).toContain('题解已创建');

    const id = parseInt(query("SELECT id FROM problem_solution WHERE title='A+B Problem 官方题解'"), 10);
    expect(id).toBeGreaterThan(0);
    const row = parseJsonHex(
      `SELECT HEX(JSON_OBJECT('status',status,'source',source,'problem_id',problem_id,'user_id',user_id)) FROM problem_solution WHERE id=${id}`
    );
    expect(Number(row.status)).toBe(1);
    expect(row.source).toBe('admin');
    expect(Number(row.problem_id)).toBe(1000);
    expect(row.user_id).toBe('admin');

    const guest = await newCtx(playwright, null);
    const listPub = await guest.get('/problem_solution.php?pid=1000');
    expect(listPub.status()).toBe(200);
    const listPubHtml = await listPub.text();
    assertNoPhpError(listPubHtml, 'problem_solution list');
    expect(listPubHtml).toContain('A+B Problem 官方题解');
    expect(listPubHtml).toContain(`problem_solution.php?id=${id}`);

    const detail = await guest.get(`/problem_solution.php?id=${id}`);
    expect(detail.status()).toBe(200);
    const detailHtml = await detail.text();
    assertNoPhpError(detailHtml, 'problem_solution detail');
    expect(detailHtml).toContain('A+B Problem 官方题解');
    expect(detailHtml).toContain('window.OJ_PS_DETAIL');
    expect(detailHtml).toContain('include/problem-solution.js');

    const user = await newCtx(playwright, 'testuser');
    const probRes = await user.get('/problem.php?id=1000');
    expect(probRes.status()).toBe(200);
    const probHtml = await probRes.text();
    assertNoPhpError(probHtml, 'problem page with solution entry');
    expect(probHtml).toContain('problem_solution.php?pid=1000');

    const menuRes = await admin.get('/admin/menu.php');
    const menuHtml = await menuRes.text();
    assertNoPhpError(menuHtml, 'admin menu');
    expect(menuHtml).toContain('problem_solution_list.php');
  });

  test('user submission requires AC and approval before others can view', async ({ playwright }) => {
    await withGlobal('$OJ_SOLUTION_USER_SUBMIT = true;', async () => {
      const user = await newCtx(playwright, 'testuser');
      const formRes = await user.get('/problem_solution_submit.php?pid=1000');
      expect(formRes.status()).toBe(200);
      const formHtml = await formRes.text();
      assertNoPhpError(formHtml, 'user solution submit form');
      expect(formHtml).toContain('name="title"');
      const key = extractPostKey(formHtml);
      expect(key).not.toBe('');

      const postRes = await user.post('/problem_solution_submit.php', {
        form: {
          pid: '1000',
          title: '用户提交的题解',
          content: '## 我的做法\n\n用读入两个数相加即可，注意 `long long`。',
          postkey: key,
        },
      });
      expect(postRes.status()).toBe(200);
      const postHtml = await postRes.text();
      assertNoPhpError(postHtml, 'user solution submit result');
      expect(postHtml).toContain('用户提交的题解');

      const id = parseInt(query("SELECT id FROM problem_solution WHERE title='用户提交的题解'"), 10);
      expect(id).toBeGreaterThan(0);
      const row = parseJsonHex(
        `SELECT HEX(JSON_OBJECT('status',status,'source',source,'user_id',user_id)) FROM problem_solution WHERE id=${id}`
      );
      expect(Number(row.status)).toBe(0);
      expect(row.source).toBe('user');
      expect(row.user_id).toBe('testuser');

      // 作者本人可以看到待审核题解
      const authorView = await user.get(`/problem_solution.php?id=${id}`);
      expect(authorView.status()).toBe(200);
      expect(await authorView.text()).toContain('用户提交的题解');

      // 其他用户和游客看不到待审核题解
      const other = await newCtx(playwright, 'user2');
      const otherView = await other.get(`/problem_solution.php?id=${id}`);
      expect(otherView.status()).toBe(404);
      expect(await otherView.text()).not.toContain('用读入两个数相加');
      const otherList = await other.get('/problem_solution.php?pid=1000');
      expect(await otherList.text()).not.toContain('用户提交的题解');

      const guest = await newCtx(playwright, null);
      const guestView = await guest.get(`/problem_solution.php?id=${id}`);
      expect(guestView.status()).toBe(404);

      // 未 AC 的用户不能提交
      const u2Form = await other.get('/problem_solution_submit.php?pid=1000');
      expect(u2Form.status()).toBe(403);
      expect(await u2Form.text()).toContain('只有已经通过这道题');

      // 管理员审核通过
      const admin = await adminCtx(playwright);
      const pendingList = await admin.get('/admin/problem_solution_list.php?status=0');
      expect(pendingList.status()).toBe(200);
      const pendingHtml = await pendingList.text();
      assertNoPhpError(pendingHtml, 'admin pending list');
      expect(pendingHtml).toContain('用户提交的题解');
      const adminKey = extractPostKey(pendingHtml);
      const approveRes = await admin.post('/admin/problem_solution_list.php', {
        form: { action: 'approve', id: String(id), postkey: adminKey },
      });
      expect(approveRes.status()).toBe(200);
      assertNoPhpError(await approveRes.text(), 'admin approve');
      expect(Number(query(`SELECT status FROM problem_solution WHERE id=${id}`))).toBe(1);

      // 通过后普通用户可查看
      const otherList2 = await other.get('/problem_solution.php?pid=1000');
      expect(await otherList2.text()).toContain('用户提交的题解');
      const otherView2 = await other.get(`/problem_solution.php?id=${id}`);
      expect(otherView2.status()).toBe(200);
      expect(await otherView2.text()).toContain('用读入两个数相加');
    });
  });

  test('user submission is disabled by default and rejects non-admin access', async ({ playwright }) => {
    const user = await newCtx(playwright, 'testuser');
    const res = await user.get('/problem_solution_submit.php?pid=1000');
    expect(res.status()).toBe(403);
    const html = await res.text();
    assertNoPhpError(html, 'disabled user solution submit');
    expect(html).toContain('管理员暂未开放用户编写题解');

    const listRes = await user.get('/problem_solution.php?pid=1000');
    const listHtml = await listRes.text();
    expect(listHtml).not.toContain('problem_solution_submit.php?pid=1000');

    const adminPage = await user.get('/admin/problem_solution_list.php', {
      headers: { Referer: `${BASE_URL}/admin/index.php` },
    });
    const adminHtml = await adminPage.text();
    expect(adminHtml).not.toContain('problem_solution_edit.php');

    // 普通用户不能调用 AI 生成题解接口
    const aiRes = await user.post('/aiapi/demo.php', {
      form: { action: 'problem_solution', problem_id: '1000', article_id: '0' },
    });
    expect(await aiRes.text()).toContain('permission denied');
  });

  test('AI generation creates queue task and cron updates the draft', async ({ playwright }) => {
    exec('DELETE FROM openai_task_queue');
    exec(
      "INSERT INTO problem_solution (problem_id,user_id,title,content,source,status,create_time,update_time) VALUES (1000,'admin','','','ai',0,NOW(),NOW())"
    );
    const articleId = parseInt(query("SELECT id FROM problem_solution WHERE problem_id=1000 ORDER BY id DESC LIMIT 1"), 10);
    expect(articleId).toBeGreaterThan(0);

    let received = null;
    const server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (d) => (body += d));
      req.on('end', () => {
        try { received = JSON.parse(body); } catch (e) { received = { raw: body }; }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          choices: [{ message: { content: '## AI 题解\n\n关键观察：复杂度为 $O(n)$。\n\n```cpp\nint main(){return 0;}\n```' } }],
        }));
      });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;

    fs.writeFileSync(
      STUB_PROVIDER,
      [
        '<?php',
        'require_once(dirname(__FILE__)."/../include/db_info.inc.php");',
        'require_once(dirname(__FILE__)."/../include/my_func.inc.php");',
        `$url = 'http://127.0.0.1:${port}/v1/chat/completions';`,
        "$apiKey = 'test-key';",
        '$models = array("stub-model");',
        '$temperature = 0.2;',
        'if(basename(get_included_files()[0])!="cron.php") require_once(dirname(__FILE__)."/common.php");',
      ].join('\n')
    );

    const phpArgs = fs.existsSync(PHP_INI) ? ['-c', PHP_INI] : [];
    try {
      await withGlobal('$OJ_AI_API_URL = "aiapi/_e2e_ai_stub.php";', async () => {
        const admin = await adminCtx(playwright);
        const editRes = await admin.get(`/admin/problem_solution_edit.php?id=${articleId}`);
        expect(editRes.status()).toBe(200);
        const editHtml = await editRes.text();
        assertNoPhpError(editHtml, 'admin solution edit with AI');
        expect(editHtml).toContain('ps-ai-btn');
        expect(editHtml).toContain('window.OJ_PS_EDIT');

        const postRes = await admin.post('/aiapi/_e2e_ai_stub.php', {
          form: { action: 'problem_solution', problem_id: '1000', article_id: String(articleId) },
        });
        const postText = (await postRes.text()).trim();
        expect(/^\d+$/.test(postText), `provider response: ${postText}`).toBe(true);
        const taskId = parseInt(postText, 10);
        expect(taskId).toBeGreaterThan(0);

        const task = parseJsonHex(
          `SELECT HEX(JSON_OBJECT('task_type',task_type,'solution_id',solution_id,'problem_id',problem_id,'status',status,'request_body',request_body)) FROM openai_task_queue WHERE id=${taskId}`
        );
        expect(task.task_type).toBe('problem_solution.php');
        expect(Number(task.solution_id)).toBe(articleId);
        expect(Number(task.problem_id)).toBe(1000);
        expect(Number(task.status)).toBe(0);
        const reqBody = JSON.parse(task.request_body);
        const userPrompt = reqBody.messages.map((m) => m.content).join('\n');
        expect(userPrompt).toContain('A+B Problem');
        expect(userPrompt).toContain('题解');

        const out = await new Promise((resolve, reject) => {
          const child = spawn(PHP_BIN, [...phpArgs, path.join(AIAPI_DIR, 'cron.php')], {
            cwd: AIAPI_DIR,
            stdio: ['ignore', 'pipe', 'pipe'],
          });
          let stdout = '';
          let stderr = '';
          child.stdout.on('data', (d) => (stdout += d));
          child.stderr.on('data', (d) => (stderr += d));
          child.on('error', reject);
          child.on('close', (code) => resolve({ code, stdout, stderr }));
          setTimeout(() => {
            try { child.kill(); } catch (e) { /* ignore */ }
            reject(new Error('cron.php timed out'));
          }, 30000);
        });
        expect(out.code, `cron exit ${out.code}: ${out.stdout}\n${out.stderr}`).toBe(0);
      });
    } finally {
      if (fs.existsSync(STUB_PROVIDER)) fs.rmSync(STUB_PROVIDER, { force: true });
      await new Promise((resolve) => server.close(resolve));
    }

    expect(received, 'stub endpoint should have been called').toBeTruthy();
    const updated = parseJsonHex(
      `SELECT HEX(JSON_OBJECT('title',title,'content',content,'source',source,'status',status)) FROM problem_solution WHERE id=${articleId}`
    );
    expect(updated.content).toContain('AI 题解');
    expect(updated.content).toContain('O(n)');
    expect(updated.source).toBe('ai');
    expect(Number(updated.status)).toBe(0);
    expect(updated.title).toBe('题解：A+B Problem');
  });

  test('browser renders solution markdown and LaTeX safely', async ({ browser }) => {
    const content = [
      '## 思路',
      '',
      '设答案为 $x^2 + y^2$，总和为',
      '',
      '$$\\sum_{i=1}^{n} a_i$$',
      '',
      '```cpp',
      'int main(){return 0;}',
      '```',
      '',
      '<script>window.__psxss=1</script><img src=x onerror="window.__psxss=2">',
    ].join('\n');
    exec(
      `INSERT INTO problem_solution (problem_id,user_id,title,content,source,status,create_time,update_time) VALUES (1000,'admin',${sqlLiteral('渲染测试题解')},${sqlLiteral(content)},'admin',1,NOW(),NOW())`
    );
    const id = parseInt(query("SELECT id FROM problem_solution WHERE title='渲染测试题解'"), 10);

    const context = await browser.newContext({ storageState: storageFor('testuser'), baseURL: BASE_URL });
    const page = await context.newPage();
    await page.goto(`/problem_solution.php?id=${id}`);
    await expect(page.locator('.ps-content h2')).toContainText('思路', { timeout: 15000 });
    await page.waitForFunction(
      () => document.querySelectorAll('.ps-content mjx-container').length >= 2,
      null,
      { timeout: 15000 }
    );
    const contentEl = page.locator('#ps-content');
    expect(await contentEl.locator('mjx-container').count()).toBeGreaterThanOrEqual(2);
    await expect(contentEl.locator('pre code')).toContainText('int main');
    expect(await contentEl.locator('script').count()).toBe(0);
    expect(await contentEl.locator('[onerror]').count()).toBe(0);
    expect(await page.evaluate(() => window.__psxss)).toBeUndefined();
    assertNoPhpError(await page.content(), 'solution detail page');
    await context.close();
  });
});
