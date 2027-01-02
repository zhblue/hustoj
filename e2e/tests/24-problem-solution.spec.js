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


function writeStubProvider(port) {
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
}

function runCronPhp() {
  const phpArgs = fs.existsSync(PHP_INI) ? ['-c', PHP_INI] : [];
  return new Promise((resolve, reject) => {
    const child = spawn(PHP_BIN, [...phpArgs, path.join(AIAPI_DIR, 'cron.php')], {
      cwd: AIAPI_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('error', reject);
    const timer = setTimeout(() => {
      try { child.kill(); } catch (e) { /* ignore */ }
      reject(new Error(`cron.php timed out: ${stdout}\n${stderr}`));
    }, 30000);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
  });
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
        expect(userPrompt).toContain('精炼');
        expect(reqBody.max_tokens).toBe(2000);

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


  test('auto AI solution switch is off by default and does not enqueue work', async () => {
    exec('DELETE FROM openai_task_queue');
    let calls = 0;
    const server = http.createServer((req, res) => {
      calls++;
      req.resume();
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ choices: [{ message: { content: 'should not be used' } }] }));
      });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    writeStubProvider(port);
    try {
      await withGlobal('$OJ_AI_API_URL = "aiapi/_e2e_ai_stub.php";', async () => {
        const out = await runCronPhp();
        expect(out.code, `cron exit ${out.code}: ${out.stdout}\n${out.stderr}`).toBe(0);
      });
    } finally {
      if (fs.existsSync(STUB_PROVIDER)) fs.rmSync(STUB_PROVIDER, { force: true });
      await new Promise((resolve) => server.close(resolve));
    }
    expect(calls).toBe(0);
    expect(query("SELECT COUNT(*) FROM problem_solution WHERE problem_id=1000")).toBe('0');
    expect(query("SELECT COUNT(*) FROM openai_task_queue WHERE task_type='problem_solution.php'")).toBe('0');
  });

  test('auto AI solution uses AC code, sets pending AI solution by AC submitter and prevents duplicates', async ({ playwright }) => {
    exec('DELETE FROM openai_task_queue');
    // 为另一道已有 AC 的题（2100，已结束比赛题）放一篇已有题解，确保本轮只处理 1000
    exec(
      "INSERT INTO problem_solution (problem_id,user_id,title,content,source,status,create_time,update_time) VALUES (2100,'admin','占位题解','占位','admin',1,NOW(),NOW())"
    );
    const received = [];
    const reply = '## 自动生成思路\n\n根据通过的参考代码，直接读入两个整数并输出它们的和。\n\n```cpp\nint main(){return 0;}\n```';
    const server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (d) => (body += d));
      req.on('end', () => {
        try { received.push(JSON.parse(body)); } catch (e) { received.push({ raw: body }); }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ choices: [{ message: { content: reply } }] }));
      });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    writeStubProvider(port);
    try {
      await withGlobal('$OJ_AI_SOLUTION_AUTO = true;\n$OJ_AI_API_URL = "aiapi/_e2e_ai_stub.php";', async () => {
        const out = await runCronPhp();
        expect(out.code, `cron exit ${out.code}: ${out.stdout}\n${out.stderr}`).toBe(0);
        expect(received.length).toBe(1);
        const messages = received[0].messages || [];
        const userMsg = (messages.find((m) => m.role === 'user') || {}).content || '';
        expect(userMsg).toContain('A+B Problem');
        expect(userMsg).toContain('cout<<a+b');
        expect(userMsg).toContain('testuser');
        expect(userMsg).toContain('精炼');
        expect(received[0].max_tokens).toBe(2000);

        const sol = parseJsonHex(
          "SELECT HEX(JSON_OBJECT('id',id,'problem_id',problem_id,'user_id',user_id,'title',title,'content',content,'source',source,'status',status)) FROM problem_solution WHERE problem_id=1000 ORDER BY id DESC LIMIT 1"
        );
        expect(sol, 'auto solution row should exist').toBeTruthy();
        expect(Number(sol.problem_id)).toBe(1000);
        expect(sol.user_id).toBe('testuser');
        expect(sol.source).toBe('ai');
        expect(Number(sol.status)).toBe(0);
        expect(sol.title).toBe('题解：A+B Problem');
        expect(sol.content).toContain('AI生成提示');
        expect(sol.content).toContain('自动生成思路');

        const task = parseJsonHex(
          "SELECT HEX(JSON_OBJECT('task_type',task_type,'solution_id',solution_id,'problem_id',problem_id,'status',status)) FROM openai_task_queue WHERE task_type='problem_solution.php' ORDER BY id DESC LIMIT 1"
        );
        expect(task, 'auto task row should exist').toBeTruthy();
        expect(task.task_type).toBe('problem_solution.php');
        expect(Number(task.solution_id)).toBe(Number(sol.id));
        expect(Number(task.problem_id)).toBe(1000);
        expect(Number(task.status)).toBe(2);

        // 第二次运行不会重复生成
        const out2 = await runCronPhp();
        expect(out2.code, `cron exit ${out2.code}: ${out2.stdout}\n${out2.stderr}`).toBe(0);
        expect(received.length).toBe(1);
        expect(query("SELECT COUNT(*) FROM problem_solution WHERE problem_id=1000")).toBe('1');
        expect(query("SELECT COUNT(*) FROM openai_task_queue WHERE task_type='problem_solution.php' AND problem_id=1000")).toBe('1');

        // 作者可以继续编辑 AI 题解（默认未开启用户投稿开关也允许）
        const user = await newCtx(playwright, 'testuser');
        const editRes = await user.get(`/problem_solution_submit.php?id=${sol.id}`);
        expect(editRes.status()).toBe(200);
        const editHtml = await editRes.text();
        assertNoPhpError(editHtml, 'author edit AI solution form');
        expect(editHtml).toContain('name="title"');
        const key = extractPostKey(editHtml);
        expect(key).not.toBe('');
        const postRes = await user.post('/problem_solution_submit.php', {
          form: {
            id: String(sol.id),
            pid: '1000',
            title: '作者修订后的题解',
            content: '## 作者修订\n\n作者补充了自己的理解。',
            postkey: key,
          },
        });
        expect(postRes.status()).toBe(200);
        const edited = parseJsonHex(
          `SELECT HEX(JSON_OBJECT('title',title,'content',content,'user_id',user_id,'source',source,'status',status)) FROM problem_solution WHERE id=${sol.id}`
        );
        expect(edited.title).toBe('作者修订后的题解');
        expect(edited.content).toContain('作者补充了自己的理解');
        expect(edited.user_id).toBe('testuser');
        expect(edited.source).toBe('ai');
        expect(Number(edited.status)).toBe(0);

        // 其他用户不能编辑该 AI 题解
        const other = await newCtx(playwright, 'user2');
        const otherRes = await other.get(`/problem_solution_submit.php?id=${sol.id}`);
        expect(otherRes.status()).toBe(403);
      });
    } finally {
      if (fs.existsSync(STUB_PROVIDER)) fs.rmSync(STUB_PROVIDER, { force: true });
      await new Promise((resolve) => server.close(resolve));
    }
  });


  test('idle cron writes AI solution for a popular unsolved problem without AC', async ({ playwright }) => {
    exec('DELETE FROM openai_task_queue');
    // 已有 AC 的题先放占位题解，避免抢占 AC 自动题解阶段
    exec(
      "INSERT INTO problem_solution (problem_id,user_id,title,content,source,status,create_time,update_time) VALUES " +
      "(1000,'admin','占位1','占位','admin',1,NOW(),NOW())," +
      "(2000,'admin','占位2','占位','admin',1,NOW(),NOW())," +
      "(2100,'admin','占位3','占位','admin',1,NOW(),NOW())"
    );
    // 1001「字符串反转」在种子里已有 2 人 2 次未通过；再补 2 人 3 次，达到 4 人 5 次且没有任何 AC
    exec(
      "INSERT INTO solution (solution_id,problem_id,user_id,nick,time,memory,in_date,result,language,ip,contest_id,valid,num,code_length,judgetime,pass_rate,first_time,lint_error,judger,remote_oj,remote_id) VALUES " +
      "(9801,1001,'user2','用户二',100,1024,NOW(),6,1,'127.0.0.1',0,1,-1,30,NOW(),0,0,0,'LOCAL','','')," +
      "(9802,1001,'user2','用户二',100,1024,NOW(),7,1,'127.0.0.1',0,1,-1,30,NOW(),0,0,0,'LOCAL','','')," +
      "(9803,1001,'user3','用户三',100,1024,NOW(),11,1,'127.0.0.1',0,1,-1,30,NOW(),0,0,0,'LOCAL','','')"
    );
    const received = [];
    const reply = '## 字符串反转题解\n\n双指针从两端交换字符即可，注意空串和奇数长度。';
    const server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (d) => (body += d));
      req.on('end', () => {
        try { received.push(JSON.parse(body)); } catch (e) { received.push({ raw: body }); }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ choices: [{ message: { content: reply } }] }));
      });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    writeStubProvider(port);
    try {
      await withGlobal('$OJ_AI_SOLUTION_AUTO = true;\n$OJ_AI_API_URL = "aiapi/_e2e_ai_stub.php";', async () => {
        const out = await runCronPhp();
        expect(out.code, `cron exit ${out.code}: ${out.stdout}\n${out.stderr}`).toBe(0);
        expect(received.length).toBe(1);
        const messages = received[0].messages || [];
        const userMsg = (messages.find((m) => m.role === 'user') || {}).content || '';
        expect(userMsg).toContain('字符串反转');
        expect(userMsg).toContain('4 位用户');
        expect(userMsg).toContain('5 次');
        expect(userMsg).toContain('没有人通过');
        expect(userMsg).not.toContain('参考代码');
        expect(userMsg).toContain('精炼');
        expect(received[0].max_tokens).toBe(2000);

        const sol = parseJsonHex(
          "SELECT HEX(JSON_OBJECT('id',id,'problem_id',problem_id,'user_id',user_id,'title',title,'content',content,'source',source,'status',status)) FROM problem_solution WHERE problem_id=1001 ORDER BY id DESC LIMIT 1"
        );
        expect(sol, 'idle auto solution should exist').toBeTruthy();
        expect(Number(sol.problem_id)).toBe(1001);
        expect(sol.user_id).toBe('');
        expect(sol.source).toBe('ai');
        expect(Number(sol.status)).toBe(0);
        expect(sol.title).toBe('题解：字符串反转');
        expect(sol.content).toContain('AI生成提示');
        expect(sol.content).toContain('字符串反转题解');

        const task = parseJsonHex(
          "SELECT HEX(JSON_OBJECT('task_type',task_type,'solution_id',solution_id,'problem_id',problem_id,'status',status)) FROM openai_task_queue WHERE task_type='problem_solution.php' AND problem_id=1001 ORDER BY id DESC LIMIT 1"
        );
        expect(task, 'idle task row should exist').toBeTruthy();
        expect(Number(task.solution_id)).toBe(Number(sol.id));
        expect(Number(task.status)).toBe(2);

        // 已生成题解后再次运行不会重复生成
        const out2 = await runCronPhp();
        expect(out2.code, `cron exit ${out2.code}: ${out2.stdout}\n${out2.stderr}`).toBe(0);
        expect(received.length).toBe(1);
        expect(query("SELECT COUNT(*) FROM problem_solution WHERE problem_id=1001")).toBe('1');
        expect(query("SELECT COUNT(*) FROM openai_task_queue WHERE task_type='problem_solution.php' AND problem_id=1001")).toBe('1');

        // 无 AC 提交人的 AI 题解作者显示为 AI
        const admin = await adminCtx(playwright);
        const listRes = await admin.get('/admin/problem_solution_list.php?problem_id=1001');
        expect(listRes.status()).toBe(200);
        const listHtml = await listRes.text();
        assertNoPhpError(listHtml, 'admin problem solution list with idle AI solution');
        expect(listHtml).toContain('题解：字符串反转');
        expect(listHtml).toContain('<td>AI</td>');
      });
    } finally {
      if (fs.existsSync(STUB_PROVIDER)) fs.rmSync(STUB_PROVIDER, { force: true });
      await new Promise((resolve) => server.close(resolve));
      exec('DELETE FROM solution WHERE solution_id IN (9801,9802,9803)');
      exec('DELETE FROM openai_task_queue');
      exec('DELETE FROM problem_solution WHERE problem_id IN (1000,2000,2100,1001)');
    }
  });

  test('auto AI solution is only generated when no other queue task is pending or running', async () => {
    exec('DELETE FROM openai_task_queue');
    const received = [];
    const server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (d) => (body += d));
      req.on('end', () => {
        try { received.push(JSON.parse(body)); } catch (e) { received.push({ raw: body }); }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ choices: [{ message: { content: '## 自动题解题解\n\n示例内容。' } }] }));
      });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    writeStubProvider(port);
    try {
      await withGlobal('$OJ_AI_SOLUTION_AUTO = true;\n$OJ_AI_API_URL = "aiapi/_e2e_ai_stub.php";', async () => {
        // 有一个正在处理中的其他任务（status=1），说明队列并不空闲
        exec(
          "INSERT INTO openai_task_queue (user_id,task_type,solution_id,problem_id,request_body,status,create_date,update_date) " +
          "VALUES ('admin','ai_tutor.php',0,0,'{}',1,NOW(),NOW())"
        );
        const busy = await runCronPhp();
        expect(busy.code, `cron exit ${busy.code}: ${busy.stdout}\n${busy.stderr}`).toBe(0);
        expect(received.length, 'no AI auto solution request while another task is running').toBe(0);
        expect(query('SELECT COUNT(*) FROM problem_solution')).toBe('0');
        expect(query("SELECT COUNT(*) FROM openai_task_queue WHERE task_type='problem_solution.php'")).toBe('0');

        // 其他任务结束后再次运行，队列空闲才会生成自动题解
        exec('DELETE FROM openai_task_queue');
        const idle = await runCronPhp();
        expect(idle.code, `cron exit ${idle.code}: ${idle.stdout}\n${idle.stderr}`).toBe(0);
        expect(received.length, 'idle cron should generate exactly one auto solution').toBe(1);
        expect(Number(query('SELECT COUNT(*) FROM problem_solution'))).toBeGreaterThan(0);
      });
    } finally {
      if (fs.existsSync(STUB_PROVIDER)) fs.rmSync(STUB_PROVIDER, { force: true });
      exec('DELETE FROM openai_task_queue');
      exec('DELETE FROM problem_solution');
      await new Promise((r) => server.close(r));
    }
  });

  test('settings.php exposes OJ_AI_SOLUTION_AUTO switch and saves it', async ({ playwright }) => {
    const cfgFile = path.join(WEB_ROOT, 'include', 'db_info.inc.php');
    const original = fs.readFileSync(cfgFile, 'utf8');
    const admin = await adminCtx(playwright);
    try {
      const res = await admin.get('/admin/settings.php');
      expect(res.status()).toBe(200);
      const html = await res.text();
      assertNoPhpError(html, 'admin settings with auto solution switch');
      expect(html).toContain('cfg_OJ_AI_SOLUTION_AUTO');
      expect(html).toContain('OJ_AI_SOLUTION_AUTO');
      const key = extractPostKey(html);
      expect(key).not.toBe('');
      const postRes = await admin.post('/admin/settings.php', {
        form: { postkey: key, cfg_OJ_AI_SOLUTION_AUTO: '1' },
      });
      expect(postRes.status()).toBe(200);
      const postHtml = await postRes.text();
      assertNoPhpError(postHtml, 'admin settings save auto solution switch');
      expect(postHtml).toContain('保存成功');
      expect(fs.readFileSync(cfgFile, 'utf8')).toMatch(/\$OJ_AI_SOLUTION_AUTO\s*=\s*true\s*;/);
    } finally {
      fs.writeFileSync(cfgFile, original);
      const bak = cfgFile + '.bak.php';
      if (fs.existsSync(bak)) fs.unlinkSync(bak);
    }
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
