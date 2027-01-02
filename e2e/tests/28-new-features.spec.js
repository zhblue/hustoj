// New features regression suite:
//  - problem_solution_list source filter and batch approve/delete
//  - problem health page, audit log page and AI tutor history pages
//  - contest clarification ask/answer visibility & manager permissions
//  - login failure captcha escalation (login guard)
//  - backup db_only mode, download and delete
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { storageFor, assertNoPhpError } = require('../helpers/common');
const { query, exec } = require('../helpers/db');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const OJ_DATA = process.env.OJ_DATA_DIR || 'C:/home/judge/data';

function extractPostKey(html) {
  const m = String(html).match(/name=["']postkey["']\s+value=["']([^"']+)["']/i);
  return m ? m[1] : '';
}

function sqlStr(s) {
  return "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "''") + "'";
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
  return newCtx(playwright, 'admin', { Referer: `${BASE_URL}/admin/` });
}

async function postForm(ctx, url, data) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(data)) {
    if (Array.isArray(v)) v.forEach((x) => params.append(k, x));
    else params.append(k, v);
  }
  return ctx.post(url, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    data: params.toString(),
    failOnStatusCode: false,
  });
}

test.describe('new features', () => {
  test('problem solution list filters by source and supports batch approve/delete', async ({ playwright }) => {
    exec("DELETE FROM problem_solution WHERE title LIKE 'BatchTest%'; INSERT INTO problem_solution (problem_id,user_id,title,content,source,status) VALUES (1000,'admin','BatchTest-A','bodyA','admin',0),(1000,'testuser','BatchTest-B','bodyB','user',0);");
    const ids = query("SELECT id FROM problem_solution WHERE title LIKE 'BatchTest%' ORDER BY id").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    expect(ids.length).toBe(2);

    const admin = await adminCtx(playwright);
    try {
      const page = await admin.get('/admin/problem_solution_list.php?source=user');
      expect(page.status()).toBe(200);
      const html = await page.text();
      assertNoPhpError(html, 'problem_solution_list source filter');
      expect(html).toContain('BatchTest-B');
      expect(html).not.toContain('BatchTest-A');
      expect(html).toContain('来源：管理员');

      let key = extractPostKey(html);
      let res = await postForm(admin, '/admin/problem_solution_list.php', {
        postkey: key, batch_action: 'approve', 'ids[]': ids,
      });
      let body = await res.text();
      assertNoPhpError(body, 'problem_solution batch approve');
      expect(body).toContain('已批量通过 2 篇题解');
      expect(query(`SELECT COUNT(*) FROM problem_solution WHERE id IN (${ids.join(',')}) AND status=1`)).toBe('2');

      // batch reject
      let pageR = await admin.get('/admin/problem_solution_list.php?source=user');
      key = extractPostKey(await pageR.text());
      res = await postForm(admin, '/admin/problem_solution_list.php', {
        postkey: key, batch_action: 'reject', 'ids[]': ids,
      });
      body = await res.text();
      assertNoPhpError(body, 'problem_solution batch reject');
      expect(body).toContain('已批量拒绝 2 篇题解');
      expect(query(`SELECT COUNT(*) FROM problem_solution WHERE id IN (${ids.join(',')}) AND status=2`)).toBe('2');

      // empty selection and invalid action
      let pageE = await admin.get('/admin/problem_solution_list.php?source=user');
      key = extractPostKey(await pageE.text());
      res = await postForm(admin, '/admin/problem_solution_list.php', {
        postkey: key, batch_action: 'approve',
      });
      body = await res.text();
      assertNoPhpError(body, 'problem_solution batch empty');
      expect(body).toContain('请先勾选要操作的题解');

      const pageI = await admin.get('/admin/problem_solution_list.php?source=user');
      key = extractPostKey(await pageI.text());
      res = await postForm(admin, '/admin/problem_solution_list.php', {
        postkey: key, batch_action: 'bogus', 'ids[]': ids,
      });
      body = await res.text();
      assertNoPhpError(body, 'problem_solution batch invalid');
      expect(body).toContain('不支持的操作');

      // single-item reject and delete actions
      const pageSR = await admin.get('/admin/problem_solution_list.php?source=user');
      key = extractPostKey(await pageSR.text());
      res = await postForm(admin, '/admin/problem_solution_list.php', {
        postkey: key, action: 'reject', id: ids[0],
      });
      body = await res.text();
      assertNoPhpError(body, 'problem_solution single reject');
      expect(body).toContain(`题解 #${ids[0]} 已标记为拒绝`);

      const pageSD = await admin.get('/admin/problem_solution_list.php?source=user');
      key = extractPostKey(await pageSD.text());
      res = await postForm(admin, '/admin/problem_solution_list.php', {
        postkey: key, action: 'delete', id: ids[0],
      });
      body = await res.text();
      assertNoPhpError(body, 'problem_solution single delete');
      expect(body).toContain(`题解 #${ids[0]} 已删除`);
      expect(query(`SELECT COUNT(*) FROM problem_solution WHERE id=${ids[0]}`)).toBe('0');

      const page2 = await admin.get('/admin/problem_solution_list.php?source=user');
      key = extractPostKey(await page2.text());
      res = await postForm(admin, '/admin/problem_solution_list.php', {
        postkey: key, batch_action: 'delete', 'ids[]': [ids[1]],
      });
      body = await res.text();
      expect(body).toContain('已批量删除 1 篇题解');
      expect(query(`SELECT COUNT(*) FROM problem_solution WHERE id IN (${ids.join(',')})`)).toBe('0');
    } finally {
      exec("DELETE FROM problem_solution WHERE title LIKE 'BatchTest%';");
      await admin.dispose();
    }
  });

  test('problem health, audit log and AI tutor history pages render for admin', async ({ playwright }) => {
    const taskIds = [9301, 9302];
    const req = JSON.stringify({
      messages: [
        { role: 'system', content: 'sys' },
        { role: 'user', content: '【学生当前问题】AIHistoryTest 为什么 TLE？\n\n请用循序渐进的提示' },
      ],
    });
    const resp = JSON.stringify({ choices: [{ message: { content: 'AIHistoryAnswer 检查循环边界' } }] });
    exec(`DELETE FROM openai_task_queue WHERE id IN (${taskIds.join(',')});
      INSERT INTO openai_task_queue (id,user_id,task_type,problem_id,request_body,status,response_body,create_date,update_date)
      VALUES (${taskIds[0]},'testuser','ai_tutor.php',1000,${sqlStr(req)},2,${sqlStr(resp)},NOW(),NOW()),
             (${taskIds[1]},'testuser','ai_tutor.php',1000,${sqlStr(req)},2,${sqlStr(resp)},NOW(),NOW());`);

    const admin = await adminCtx(playwright);
    try {
      const health = await admin.get('/admin/problem_health.php');
      expect(health.status()).toBe(200);
      const healthHtml = await health.text();
      assertNoPhpError(healthHtml, 'admin/problem_health.php');
      expect(healthHtml).toContain('题目质量体检');

      const healthFiltered = await admin.get('/admin/problem_health.php?only_issues=0&issue=no_desc&problem_id=1000');
      expect(healthFiltered.status()).toBe(200);
      assertNoPhpError(await healthFiltered.text(), 'admin/problem_health.php filtered');

      const audit = await admin.get('/admin/audit_log.php');
      expect(audit.status()).toBe(200);
      const auditHtml = await audit.text();
      assertNoPhpError(auditHtml, 'admin/audit_log.php');
      expect(auditHtml).toContain('操作审计日志');
      expect(auditHtml).toContain('user.login');

      const auditFiltered = await admin.get('/admin/audit_log.php?action=user.login&user=admin&limit=10');
      expect(auditFiltered.status()).toBe(200);
      const auditFilteredHtml = await auditFiltered.text();
      assertNoPhpError(auditFilteredHtml, 'admin/audit_log.php filtered');
      expect(auditFilteredHtml).toContain('user.login');

      const adminHist = await admin.get('/admin/ai_tutor_history.php');
      expect(adminHist.status()).toBe(200);
      const adminHistHtml = await adminHist.text();
      assertNoPhpError(adminHistHtml, 'admin/ai_tutor_history.php');
      expect(adminHistHtml).toContain('AIHistoryTest');
      expect(adminHistHtml).toContain('已完成');

      const adminHistFiltered = await admin.get('/admin/ai_tutor_history.php?user=testuser&problem_id=1000&status=2');
      assertNoPhpError(await adminHistFiltered.text(), 'admin/ai_tutor_history.php filtered');

      const adminHistHot = await admin.get('/admin/ai_tutor_history.php?view=hot');
      expect(adminHistHot.status()).toBe(200);
      const adminHistHotHtml = await adminHistHot.text();
      assertNoPhpError(adminHistHotHtml, 'admin/ai_tutor_history.php hot');
      expect(adminHistHotHtml).toContain('高频问题统计');
      expect(adminHistHotHtml).toContain('AIHistoryTest');
      expect(adminHistHotHtml).toMatch(/label-danger">2</);

      const user = await newCtx(playwright, 'testuser');
      try {
        const userHist = await user.get('/ai_tutor_history.php');
        expect(userHist.status()).toBe(200);
        const userHtml = await userHist.text();
        assertNoPhpError(userHtml, 'ai_tutor_history.php');
        expect(userHtml).toContain('AIHistoryTest');
        expect(userHtml).toContain('仅显示本人的 AI 助教对话');
      } finally {
        await user.dispose();
      }
    } finally {
      exec(`DELETE FROM openai_task_queue WHERE id IN (${taskIds.join(',')});`);
      await admin.dispose();
    }
  });

  test('contest clarification enforces ask/answer permissions and answer visibility', async ({ playwright }) => {
    exec('DELETE FROM contest_clarification WHERE contest_id=1000;');
    const user = await newCtx(playwright, 'testuser');
    const other = await newCtx(playwright, 'user2');
    const admin = await adminCtx(playwright);
    try {
      let page = await user.get('/contest_clarification.php?cid=1000');
      expect(page.status()).toBe(200);
      let html = await page.text();
      assertNoPhpError(html, 'contest_clarification ask form');
      let key = extractPostKey(html);
      let res = await postForm(user, '/contest_clarification.php?cid=1000', {
        postkey: key, action: 'ask', problem_id: '2000', question: 'ClarTest sample 2 wrong?',
      });
      let body = await res.text();
      assertNoPhpError(body, 'contest_clarification ask post');
      expect(body).toContain('提问已提交');
      const qid = query('SELECT id FROM contest_clarification WHERE contest_id=1000 ORDER BY id DESC LIMIT 1').trim();
      expect(Number(qid)).toBeGreaterThan(0);

      // pending question visible to owner only
      expect(await (await user.get('/contest_clarification.php?cid=1000')).text()).toContain('ClarTest sample 2 wrong?');
      expect(await (await other.get('/contest_clarification.php?cid=1000')).text()).not.toContain('ClarTest sample 2 wrong?');

      // admin answers privately
      const adminPage = await admin.get('/contest_clarification.php?cid=1000');
      key = extractPostKey(await adminPage.text());
      res = await postForm(admin, '/contest_clarification.php?cid=1000', {
        postkey: key, action: 'answer', id: qid, answer: 'ClarAnswer yes typo',
      });
      expect(await res.text()).toContain('回答已保存');
      expect(await (await user.get('/contest_clarification.php?cid=1000')).text()).toContain('ClarAnswer yes typo');
      expect(await (await other.get('/contest_clarification.php?cid=1000')).text()).not.toContain('ClarAnswer yes typo');

      // non-manager cannot delete
      const otherPage = await other.get('/contest_clarification.php?cid=1000');
      key = extractPostKey(await otherPage.text());
      res = await postForm(other, '/contest_clarification.php?cid=1000', { postkey: key, action: 'delete', id: qid });
      expect(await res.text()).toContain('没有权限');
      expect(query(`SELECT COUNT(*) FROM contest_clarification WHERE id=${qid}`)).toBe('1');

      // admin publishes answer publicly
      key = extractPostKey(await (await admin.get('/contest_clarification.php?cid=1000')).text());
      res = await postForm(admin, '/contest_clarification.php?cid=1000', {
        postkey: key, action: 'answer', id: qid, answer: 'ClarAnswer yes typo', is_public: '1',
      });
      expect(await res.text()).toContain('回答已保存');
      const otherHtml = await (await other.get('/contest_clarification.php?cid=1000')).text();
      expect(otherHtml).toContain('ClarAnswer yes typo');
      expect(otherHtml).toContain('已公开');

      // admin delete
      key = extractPostKey(await (await admin.get('/contest_clarification.php?cid=1000')).text());
      res = await postForm(admin, '/contest_clarification.php?cid=1000', { postkey: key, action: 'delete', id: qid });
      expect(await res.text()).toContain('该提问已删除');
      expect(query(`SELECT COUNT(*) FROM contest_clarification WHERE id=${qid}`)).toBe('0');
    } finally {
      exec('DELETE FROM contest_clarification WHERE contest_id=1000;');
      await user.dispose();
      await other.dispose();
      await admin.dispose();
    }
  });

  test('login guard requires captcha after repeated failures from one IP', async ({ playwright }) => {
    const ip = '10.77.77.77';
    exec(`DELETE FROM loginlog WHERE ip=${sqlStr(ip)};`);
    const ctx = await newCtx(playwright, null, { 'X-Forwarded-For': ip });
    try {
      const first = await ctx.get('/loginpage.php');
      expect(first.status()).toBe(200);
      expect(await first.text()).not.toContain('name="vcode"');
      for (let i = 0; i < 3; i++) {
        await postForm(ctx, '/login.php', { user_id: 'testuser', password: 'wrongpass', submit: '1' });
      }
      const after = await ctx.get('/loginpage.php');
      expect(await after.text()).toContain('name="vcode"');
    } finally {
      exec(`DELETE FROM loginlog WHERE ip=${sqlStr(ip)};`);
      await ctx.dispose();
    }
  });

  test('login guard locks account after reaching failure limit', async ({ playwright }) => {
    const lockUser = 'lockguarduser';
    const lockIp = '10.77.77.99';
    const seedIp = '10.77.77.98';
    exec(`DELETE FROM loginlog WHERE user_id=${sqlStr(lockUser)} OR ip IN (${sqlStr(lockIp)},${sqlStr(seedIp)});`);
    for (let i = 0; i < 5; i++) {
      exec(`INSERT INTO loginlog (user_id,password,ip,time) VALUES (${sqlStr(lockUser)},'login fail',${sqlStr(seedIp)},NOW());`);
    }
    const ctx = await newCtx(playwright, null, { 'X-Forwarded-For': lockIp });
    try {
      const res = await postForm(ctx, '/login.php', { user_id: lockUser, password: 'wrongpass', submit: '1' });
      const body = await res.text();
      assertNoPhpError(body, 'login guard lock');
      expect(body).toContain('Failed login too frequently');
      expect(body).toContain('秒后重试');
    } finally {
      exec(`DELETE FROM loginlog WHERE user_id=${sqlStr(lockUser)} OR ip IN (${sqlStr(lockIp)},${sqlStr(seedIp)});`);
      await ctx.dispose();
    }
  });

  test('backup page supports db_only mode, download and delete', async ({ playwright }) => {
    const fake = 'backup_1999-01-01_00-00-00.zip';
    const dir = path.join(OJ_DATA, '0');
    fs.mkdirSync(dir, { recursive: true });
    const fakePath = path.join(dir, fake);
    fs.writeFileSync(fakePath, 'fake-zip-content');

    const admin = await adminCtx(playwright);
    try {
      const dl = await admin.get(`/admin/backup_download.php?file=${encodeURIComponent(fake)}`);
      expect(dl.status()).toBe(200);
      expect(await dl.text()).toBe('fake-zip-content');

      const page = await admin.get('/admin/backup.php');
      expect(page.status()).toBe(200);
      const html = await page.text();
      assertNoPhpError(html, 'admin/backup.php');
      expect(html).toContain(fake);
      expect(html).toContain('backup_mode');
      const key = extractPostKey(html);
      const res = await postForm(admin, '/admin/backup.php', {
        postkey: key, action: 'delete_backup', file: fake,
      });
      expect(await res.text()).toContain('备份文件已删除');
      expect(fs.existsSync(fakePath)).toBe(false);

      // db_only backup: only database dump is packed
      const before = new Set(fs.readdirSync(dir));
      const page2 = await admin.get('/admin/backup.php');
      const res2 = await postForm(admin, '/admin/backup.php', {
        do: '1', backup_mode: 'db_only', postkey: extractPostKey(await page2.text()),
      });
      const body2 = await res2.text();
      assertNoPhpError(body2, 'admin/backup.php db_only');
      expect(body2).toContain('备份完成');
      expect(body2).toContain('含数据库导出');
      const created = fs.readdirSync(dir).filter((f) => !before.has(f));
      expect(created.some((f) => /^backup_.*\.zip$/.test(f))).toBe(true);
      expect(created.some((f) => /^jol_.*\.sql$/.test(f))).toBe(true);
      for (const f of created) fs.unlinkSync(path.join(dir, f));
    } finally {
      if (fs.existsSync(fakePath)) fs.unlinkSync(fakePath);
      await admin.dispose();
    }
  });

  test('markdown editor renders toolbar and live preview on solution edit page', async ({ browser }) => {
    const ctx = await browser.newContext({
      baseURL: BASE_URL,
      storageState: storageFor('admin'),
      locale: 'zh-CN',
      extraHTTPHeaders: { Referer: `${BASE_URL}/admin/` },
    });
    const page = await ctx.newPage();
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    try {
      const resp = await page.goto('/admin/problem_solution_edit.php');
      expect(resp.status()).toBe(200);
      await page.waitForSelector('.md-editor-toolbar');
      expect(await page.locator('.md-editor-toolbar button').count()).toBeGreaterThanOrEqual(8);
      const textarea = page.locator('textarea[data-markdown-editor]');
      await textarea.fill('## PreviewTitle\n\n**bold** text');
      await page.waitForFunction(() => {
        const preview = document.querySelector('.md-editor-preview');
        return preview && preview.innerHTML.indexOf('PreviewTitle') !== -1;
      });
      const previewHtml = await page.locator('.md-editor-preview').innerHTML();
      expect(previewHtml).toContain('<h2');
      expect(previewHtml).toContain('<strong>bold</strong>');
      expect(pageErrors).toEqual([]);
    } finally {
      await ctx.close();
    }
  });

  test('new pages enforce admin guards and validation branches', async ({ playwright }) => {
    const cid = 1000;
    const guest = await newCtx(playwright, null);
    const user = await newCtx(playwright, 'testuser');
    const teacher = await newCtx(playwright, 'teacher');
    const admin = await adminCtx(playwright);
    try {
      let res = await guest.get('/admin/backup_download.php?file=backup_1999-01-01_00-00-00.zip');
      expect(res.status()).toBe(403);
      res = await admin.get('/admin/backup_download.php?file=bad.txt');
      expect(res.status()).toBe(400);
      res = await admin.get('/admin/backup_download.php?file=backup_1999-01-01_00-00-00.zip');
      expect(res.status()).toBe(404);

      for (const url of ['/admin/problem_health.php', '/admin/audit_log.php', '/admin/ai_tutor_history.php']) {
        const r = await user.get(url);
        const t = await r.text();
        assertNoPhpError(t, url + ' guard');
        expect(t).not.toContain('题目质量体检');
        expect(t).not.toContain('操作审计日志');
        expect(t).not.toContain('AI 助教提问记录');
      }

      // teacher has problem_editor: allowed on problem health, but denied on administrator-only pages
      let teacherRes = await teacher.get('/admin/problem_health.php');
      let teacherHtml = await teacherRes.text();
      assertNoPhpError(teacherHtml, 'problem_health teacher access');
      expect(teacherHtml).toContain('题目质量体检');

      teacherRes = await teacher.get('/admin/audit_log.php');
      teacherHtml = await teacherRes.text();
      assertNoPhpError(teacherHtml, 'audit_log teacher guard');
      expect(teacherHtml).toContain('仅管理员可查看操作审计日志');

      teacherRes = await teacher.get('/admin/ai_tutor_history.php');
      teacherHtml = await teacherRes.text();
      assertNoPhpError(teacherHtml, 'ai_tutor_history teacher guard');
      expect(teacherHtml).toContain('仅管理员可查看 AI 助教记录');

      // guest sees login hint instead of the ask form on public contest clarification page
      let page = await guest.get(`/contest_clarification.php?cid=${cid}`);
      expect(page.status()).toBe(200);
      let html = await page.text();
      assertNoPhpError(html, 'contest_clarification guest');
      expect(html).toContain('请先');
      expect(html).not.toContain('提交提问');

      // empty question validation
      page = await user.get(`/contest_clarification.php?cid=${cid}`);
      html = await page.text();
      let key = extractPostKey(html);
      res = await postForm(user, `/contest_clarification.php?cid=${cid}`, {
        postkey: key, action: 'ask', problem_id: '0', question: '   ',
      });
      let body = await res.text();
      assertNoPhpError(body, 'contest_clarification empty question');
      expect(body).toContain('请输入你的问题');

      // admin empty answer validation
      exec(`DELETE FROM contest_clarification WHERE contest_id=${cid} AND user_id='testuser' AND question='GuardTest question';`);
      exec(`INSERT INTO contest_clarification (contest_id,problem_id,user_id,question,answer,answer_user,is_public,status,create_time,update_time)
            VALUES (${cid},0,'testuser','GuardTest question','','',0,0,NOW(),NOW());`);
      const qid = query(`SELECT id FROM contest_clarification WHERE contest_id=${cid} AND question='GuardTest question' ORDER BY id DESC LIMIT 1`).trim();
      page = await admin.get(`/contest_clarification.php?cid=${cid}`);
      html = await page.text();
      key = extractPostKey(html);
      res = await postForm(admin, `/contest_clarification.php?cid=${cid}`, {
        postkey: key, action: 'answer', id: qid, answer: '   ',
      });
      body = await res.text();
      assertNoPhpError(body, 'contest_clarification empty answer');
      expect(body).toContain('回答内容不能为空');
    } finally {
      exec(`DELETE FROM contest_clarification WHERE contest_id=${cid} AND user_id='testuser' AND question='GuardTest question';`);
      await guest.dispose();
      await user.dispose();
      await teacher.dispose();
      await admin.dispose();
    }
  });
});
