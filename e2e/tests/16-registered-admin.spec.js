// Register a brand-new user through the public registration flow, promote it to
// administrator, then exercise /admin backend functions with that account.
const { test, expect } = require('@playwright/test');
const { assertNoPhpError } = require('../helpers/common');
const { resetDatabase, query, exec } = require('../helpers/db');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const ADMIN_USER = 'e2eadmin';
const ADMIN_PASS = 'Admin1234!';
const ADDED_USER = 'e2e_added';
const NEWS_TITLE = 'E2E registered admin news';
const CONTEST_TITLE = 'E2E registered admin contest';

const createdContests = [];

function checkNoPhp(body, label) {
  assertNoPhpError(body, label);
}

function encodeForm(params) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (Array.isArray(v)) v.forEach((x) => sp.append(k, String(x)));
    else sp.append(k, String(v));
  }
  return sp.toString();
}

async function postForm(ctx, url, params, extra = {}) {
  return ctx.post(url, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    data: encodeForm(params),
    failOnStatusCode: false,
    maxRedirects: 0,
    ...extra,
  });
}

function adminHeaders() {
  return { Referer: `${BASE_URL}/admin/` };
}

async function loginCtx(playwright, userId, password) {
  const ctx = await playwright.request.newContext({
    baseURL: BASE_URL,
    extraHTTPHeaders: adminHeaders(),
    ignoreHTTPSErrors: true,
  });
  const res = await ctx.post('/login.php', {
    form: { user_id: userId, password },
    failOnStatusCode: false,
  });
  const body = await res.text();
  checkNoPhp(body, `login ${userId}`);
  return { ctx, body };
}

async function postKey(ctx, page) {
  const res = await ctx.get(page, { failOnStatusCode: false });
  const html = await res.text();
  checkNoPhp(html, `postkey page ${page}`);
  const m = html.match(/name=["']?postkey["']?\s+value=["']?([A-Za-z0-9]+)/i);
  if (!m) throw new Error(`postkey not found on ${page} (status ${res.status()})`);
  return m[1];
}

test.describe('registered user promoted to administrator', () => {
  test.beforeAll(() => {
    resetDatabase();
  });

  test.afterAll(() => {
    // Remove everything created by this spec.
    for (const cid of createdContests) {
      exec(`DELETE FROM contest_problem WHERE contest_id=${cid}; DELETE FROM privilege WHERE rightstr IN ('m${cid}','c${cid}'); DELETE FROM contest WHERE contest_id=${cid};`);
    }
    exec(`DELETE FROM news WHERE title='${NEWS_TITLE}';`);
    exec(`DELETE FROM privilege WHERE user_id IN ('${ADMIN_USER}','${ADDED_USER}');`);
    exec(`DELETE FROM loginlog WHERE user_id IN ('${ADMIN_USER}','${ADDED_USER}');`);
    exec(`DELETE FROM users WHERE user_id IN ('${ADMIN_USER}','${ADDED_USER}');`);
  });

  test('register via /register.php, promote to administrator and access /admin', async ({ playwright }) => {
    // --- 1. register a brand-new user through the real registration page ---
    const guest = await playwright.request.newContext({
      baseURL: BASE_URL,
      ignoreHTTPSErrors: true,
    });
    let res = await guest.post('/register.php', {
      form: {
        user_id: ADMIN_USER,
        email: `${ADMIN_USER}@example.com`,
        school: 'E2E',
        nick: 'E2E Admin',
        password: ADMIN_PASS,
        rptpassword: ADMIN_PASS,
      },
      failOnStatusCode: false,
    });
    let body = await res.text();
    checkNoPhp(body, 'register new admin');
    expect(res.status()).toBeLessThan(500);
    expect(query(`SELECT COUNT(*) FROM users WHERE user_id='${ADMIN_USER}' AND defunct='N'`)).toBe('1');
    expect(query(`SELECT COUNT(*) FROM loginlog WHERE user_id='${ADMIN_USER}' AND password='registed'`)).toBe('1');

    // --- 2. before promotion the account must not see the admin backend ---
    {
      const { ctx, body: lb } = await loginCtx(playwright, ADMIN_USER, ADMIN_PASS);
      expect(lb).not.toContain("window.location.href='admin/'");
      const r = await ctx.get('/admin/user_list.php', { failOnStatusCode: false });
      const ab = await r.text();
      checkNoPhp(ab, 'pre-promotion admin access');
      expect(ab).toMatch(/Please Login First|请登录后继续操作/);
      await ctx.dispose();
    }
    expect(query(`SELECT COUNT(*) FROM privilege WHERE user_id='${ADMIN_USER}' AND rightstr='administrator'`)).toBe('0');

    // --- 3. promote the registered account to administrator ---
    exec(`INSERT INTO privilege (user_id,rightstr,valuestr,defunct) VALUES ('${ADMIN_USER}','administrator','true','N')`);

    // --- 4. log in again: login.php should redirect administrators to admin/ ---
    const { ctx, body: loginBody } = await loginCtx(playwright, ADMIN_USER, ADMIN_PASS);
    try {
      expect(loginBody).toContain("window.location.href='admin/'");

      // admin entry page (frameset) and menu
      const pages = [
        '/admin/index.php',
        '/admin/menu.php',
        '/admin/menu2.php',
        '/admin/help.php',
        '/admin/check.php',
        '/admin/problem_list.php',
        '/admin/problem_add_page.php',
        '/admin/problem_import.php',
        '/admin/problem_export.php',
        '/admin/contest_list.php',
        '/admin/contest_add.php',
        '/admin/news_list.php',
        '/admin/news_add_page.php',
        '/admin/user_list.php',
        `/admin/user_list.php?keyword=${ADMIN_USER}`,
        '/admin/user_add.php',
        '/admin/privilege_list.php',
        `/admin/privilege_list.php?keyword=${ADMIN_USER}`,
        `/admin/privilege_add.php?uid=${ADDED_USER}`,
        '/admin/settings.php',
        '/admin/rejudge.php',
        '/admin/suspect_list.php?cid=1000',
        '/admin/ranklist_export.php',
        '/admin/solution_statistics.php',
        '/admin/team_generate.php',
        '/admin/team_generate2.php',
        '/admin/offline_import.php',
        '/admin/watch.php?json=1',
        '/admin/ajax.php',
      ];
      for (const u of pages) {
        const r = await ctx.get(u, { failOnStatusCode: false, timeout: 30000 });
        const b = await r.text();
        expect(r.status(), `status for ${u}`).toBeLessThan(500);
        checkNoPhp(b, u);
        if (u === '/admin/index.php') expect(b).toContain('frameset');
        if (u === `/admin/user_list.php?keyword=${ADMIN_USER}`) expect(b).toContain(ADMIN_USER);
        if (u === `/admin/privilege_list.php?keyword=${ADMIN_USER}`) expect(b).toContain('administrator');
      }
    } finally {
      await ctx.dispose();
    }
    await guest.dispose();
  });

  test('new administrator exercises backend management actions', async ({ playwright }) => {
    // Allow running this test in isolation: register + promote when test 1 did not run.
    if (query(`SELECT COUNT(*) FROM users WHERE user_id='${ADMIN_USER}'`) !== '1') {
      const setupCtx = await playwright.request.newContext({ baseURL: BASE_URL, ignoreHTTPSErrors: true });
      const rr = await setupCtx.post('/register.php', {
        form: {
          user_id: ADMIN_USER,
          email: `${ADMIN_USER}@example.com`,
          school: 'E2E',
          nick: 'E2E Admin',
          password: ADMIN_PASS,
          rptpassword: ADMIN_PASS,
        },
        failOnStatusCode: false,
      });
      checkNoPhp(await rr.text(), 'setup register admin');
      exec(`INSERT INTO privilege (user_id,rightstr,valuestr,defunct) VALUES ('${ADMIN_USER}','administrator','true','N')`);
      await setupCtx.dispose();
    }
    const { ctx, body: loginBody } = await loginCtx(playwright, ADMIN_USER, ADMIN_PASS);
    expect(loginBody).toContain("window.location.href='admin/'");
    try {
      // --- user_add: add one user, report duplicate and malformed line ---
      let key = await postKey(ctx, '/admin/user_add.php');
      let r = await postForm(ctx, '/admin/user_add.php', {
        do: 'do',
        postkey: key,
        ulist: `${ADDED_USER} pw123456\n${ADDED_USER} pw123456\n${ADDED_USER}_bad`,
      });
      let b = await r.text();
      checkNoPhp(b, 'user_add');
      expect(b).toContain(`${ADDED_USER} is added!`);
      expect(b).toContain('User already exist!');
      expect(b).toContain('Line format error!');
      expect(query(`SELECT COUNT(*) FROM users WHERE user_id='${ADDED_USER}'`)).toBe('1');
      expect(query(`SELECT COUNT(*) FROM loginlog WHERE user_id='${ADDED_USER}' AND password='user added'`)).toBe('1');

      // --- privilege_add: grant a privilege to the added user ---
      key = await postKey(ctx, `/admin/privilege_add.php?uid=${ADDED_USER}`);
      r = await postForm(ctx, '/admin/privilege_add.php', {
        do: 'do',
        postkey: key,
        user_id: ADDED_USER,
        rightstr: 'vip',
        valuestr: 'true',
      });
      b = await r.text();
      checkNoPhp(b, 'privilege_add');
      expect(b).toContain('Privilege Added!');
      expect(query(`SELECT COUNT(*) FROM privilege WHERE user_id='${ADDED_USER}' AND rightstr='vip'`)).toBe('1');

      // --- privilege_delete: cannot strip own administrator right, but can delete others ---
      key = await postKey(ctx, '/admin/privilege_list.php');
      r = await postForm(ctx, '/admin/privilege_delete.php', {
        postkey: key,
        uid: ADMIN_USER,
        rightstr: 'administrator',
      });
      b = await r.text();
      checkNoPhp(b, 'privilege_delete self guard');
      expect(b).toContain("Can't remove administrator for yourself!");
      expect(query(`SELECT COUNT(*) FROM privilege WHERE user_id='${ADMIN_USER}' AND rightstr='administrator'`)).toBe('1');

      key = await postKey(ctx, '/admin/privilege_list.php');
      r = await postForm(ctx, '/admin/privilege_delete.php', {
        postkey: key,
        uid: ADDED_USER,
        rightstr: 'vip',
      });
      b = await r.text();
      checkNoPhp(b, 'privilege_delete other');
      expect(b).toContain(`${ADDED_USER} vip deleted!`);
      expect(query(`SELECT COUNT(*) FROM privilege WHERE user_id='${ADDED_USER}' AND rightstr='vip'`)).toBe('0');

      // --- news_add: publish a news item authored by the new administrator ---
      key = await postKey(ctx, '/admin/news_add_page.php');
      r = await postForm(ctx, '/admin/news_add.php', {
        postkey: key,
        title: NEWS_TITLE,
        content: '<p>hello from the registered administrator</p>',
        showInMenu: 'on',
      });
      b = await r.text();
      checkNoPhp(b, 'news_add');
      expect(b).toContain('保存成功');
      expect(query(`SELECT COUNT(*) FROM news WHERE title='${NEWS_TITLE}' AND user_id='${ADMIN_USER}' AND menu=1`)).toBe('1');
      const newsId = query(`SELECT news_id FROM news WHERE title='${NEWS_TITLE}' ORDER BY news_id DESC LIMIT 1`);
      // the news list should show the newly published item
      r = await ctx.get('/admin/news_list.php?keyword=registered+admin', { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'news_list after add');
      expect(b).toContain(NEWS_TITLE);

      // --- contest_add: create a private contest with problems and assigned user ---
      key = await postKey(ctx, '/admin/contest_add.php');
      r = await postForm(ctx, '/admin/contest_add.php', {
        postkey: key,
        title: CONTEST_TITLE,
        startdate: '2026-12-28',
        shour: '10',
        sminute: '0',
        enddate: '2026-12-29',
        ehour: '10',
        eminute: '0',
        cproblem: '1000,99999',
        subnet: '',
        description: '<p>contest created by registered admin</p>',
        'lang[]': ['0', '1'],
        'contest_type[]': ['0'],
        private: '1',
        password: 'e2epw',
        ulist: ADDED_USER,
      });
      b = await r.text();
      checkNoPhp(b, 'contest_add');
      const cm = b.match(/Add Contest (\d+)/);
      expect(cm, 'contest id in response').not.toBeNull();
      const cid = cm[1];
      createdContests.push(cid);
      expect(b).toContain('Problem not exists:99999');
      expect(b).toContain('contest_list.php');
      expect(query(`SELECT COUNT(*) FROM contest WHERE contest_id=${cid} AND user_id='${ADMIN_USER}' AND title='${CONTEST_TITLE}'`)).toBe('1');
      expect(query(`SELECT COUNT(*) FROM contest_problem WHERE contest_id=${cid} AND problem_id=1000`)).toBe('1');
      expect(query(`SELECT COUNT(*) FROM privilege WHERE user_id='${ADMIN_USER}' AND rightstr='m${cid}'`)).toBe('1');
      expect(query(`SELECT COUNT(*) FROM privilege WHERE user_id='${ADDED_USER}' AND rightstr='c${cid}'`)).toBe('1');

      // the contest appears in the backend list and its edit page loads
      r = await ctx.get('/admin/contest_list.php?keyword=registered+admin', { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'contest_list after add');
      expect(b).toContain(CONTEST_TITLE);
      r = await ctx.get(`/admin/contest_edit.php?cid=${cid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'contest_edit after add');
      expect(r.status()).toBeLessThan(500);
      expect(b).toContain(CONTEST_TITLE);

      // cleanup of the news created in this test (contest is removed in afterAll)
      exec(`DELETE FROM news WHERE news_id=${newsId}`);
    } finally {
      await ctx.dispose();
    }
  });
});
