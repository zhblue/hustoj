// Session key prefix ($skpre): md5(HTTP_HOST . $OJ_NAME) so $OJ_NAME may contain spaces.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { assertNoPhpError } = require('../helpers/common');
const { resetDatabase } = require('../helpers/db');
const { withGlobal } = require('../helpers/config');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const HOST = new URL(BASE_URL).host;
const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');

async function newCtx(playwright, headers) {
  return playwright.request.newContext({
    baseURL: BASE_URL,
    ignoreHTTPSErrors: true,
    extraHTTPHeaders: { Referer: `${BASE_URL}/`, ...(headers || {}) },
  });
}

async function sessionFileOf(ctx) {
  const st = await ctx.storageState();
  const cookie = (st.cookies || []).find((c) => c.name === 'PHPSESSID');
  if (!cookie) throw new Error('PHPSESSID cookie not found');
  return fs.readFileSync(path.join(os.tmpdir(), 'sess_' + cookie.value), 'utf8');
}

test.describe('session key prefix', () => {
  test.beforeAll(() => resetDatabase());

  test('$OJ_NAME with spaces keeps display name and uses md5(host+OJ_NAME) as session prefix', async ({ playwright }) => {
    const OJ_NAME = 'E2E OJ';
    const prefix = md5(HOST + OJ_NAME);

    await withGlobal(`$OJ_NAME = '${OJ_NAME}';`, async () => {
      // guest page uses the raw $OJ_NAME (space preserved) and works with md5 prefix
      const guest = await newCtx(playwright);
      let res = await guest.get('/index.php');
      let body = await res.text();
      assertNoPhpError(body, 'index with spaced OJ_NAME');
      expect(body).toContain(OJ_NAME);
      expect(body).not.toContain('E2E_OJ');
      await guest.dispose();

      // normal user login
      const user = await newCtx(playwright);
      await user.get('/loginpage.php');
      res = await user.post('/login.php', {
        form: { user_id: 'testuser', password: md5('root123'), submit: '1' },
        failOnStatusCode: false,
      });
      body = await res.text();
      assertNoPhpError(body, 'user login with spaced OJ_NAME');
      expect(body).toContain('setTimeout');

      res = await user.get('/template/syzoj/login_user_id.php');
      body = await res.text();
      assertNoPhpError(body, 'login_user_id with spaced OJ_NAME');
      expect(body).toContain('var user_id="testuser"');

      const userSess = await sessionFileOf(user);
      expect(userSess).toContain(`${prefix}_user_id|s:8:"testuser";`);
      expect(userSess).not.toContain(`${OJ_NAME}_user_id`);

      // Pages that require include/init.php directly must resolve the same $OJ_NAME/session prefix
      res = await user.get('/ai_tutor.php?spa&pid=1000');
      body = await res.text();
      assertNoPhpError(body, 'ai_tutor with spaced OJ_NAME');
      expect(body).not.toContain('请先登录后使用 AI 助教');
      expect(body).toContain('id="ai-tutor-input"');

      res = await user.get('/problem_solution.php?pid=1000');
      body = await res.text();
      assertNoPhpError(body, 'problem_solution with spaced OJ_NAME');
      expect(body).toContain(OJ_NAME);
      await user.dispose();

      // admin login + permission-gated admin page
      const admin = await newCtx(playwright, { Referer: `${BASE_URL}/admin/index.php` });
      await admin.get('/loginpage.php');
      res = await admin.post('/login.php', {
        form: { user_id: 'admin', password: md5('root123'), submit: '1' },
        failOnStatusCode: false,
      });
      body = await res.text();
      assertNoPhpError(body, 'admin login with spaced OJ_NAME');
      expect(body).toContain('admin/');

      res = await admin.get('/admin/menu.php', { headers: { Referer: `${BASE_URL}/admin/index.php` } });
      body = await res.text();
      assertNoPhpError(body, 'admin menu with spaced OJ_NAME');
      expect(res.status()).toBe(200);
      expect(body).toContain('problem_solution_list.php');

      const adminSess = await sessionFileOf(admin);
      expect(adminSess).toContain(`${prefix}_administrator|`);
      expect(adminSess).toContain(`${prefix}_user_id|s:5:"admin";`);
      expect(adminSess).not.toContain(`${OJ_NAME}_administrator`);
      await admin.dispose();
    });
  });
});
