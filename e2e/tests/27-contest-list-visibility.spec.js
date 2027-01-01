// Contest list visibility rules on contest.php:
//  - guest / normal user without ?my: only public (private=0) and registerable (private=3)
//  - logged-in user with ?my: public/registerable + contests they have permission for
//  - administrator / contest_creator without ?my: all non-defunct contests
const { test, expect } = require('@playwright/test');
const crypto = require('crypto');
const { assertNoPhpError } = require('../helpers/common');
const { resetDatabase } = require('../helpers/db');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');

async function guestCtx(playwright) {
  return playwright.request.newContext({
    baseURL: BASE_URL,
    ignoreHTTPSErrors: true,
    extraHTTPHeaders: { Referer: `${BASE_URL}/` },
  });
}

async function loginFresh(playwright, user) {
  const ctx = await guestCtx(playwright);
  await ctx.get('/loginpage.php');
  const r = await ctx.post('/login.php', {
    form: { user_id: user, password: md5('root123'), submit: '1' },
    failOnStatusCode: false,
  });
  const body = await r.text();
  assertNoPhpError(body, `login ${user}`);
  return ctx;
}

async function getList(ctx, url) {
  const r = await ctx.get(url, { failOnStatusCode: false });
  const body = await r.text();
  assertNoPhpError(body, `GET ${url}`);
  expect(r.status(), `status ${url}`).toBe(200);
  return body;
}

async function postKeyword(ctx, keyword) {
  const r = await ctx.post('/contest.php', {
    form: { keyword },
    failOnStatusCode: false,
    maxRedirects: 0,
  });
  const body = await r.text();
  assertNoPhpError(body, `POST keyword ${keyword}`);
  expect(r.status(), `status POST keyword ${keyword}`).toBeLessThan(500);
  return body;
}

const PUBLIC_TITLE = '测试比赛';        // contest 1000, private=0
const REGISTERABLE_TITLE = '可报名比赛'; // contest 1006, private=3
const PRIVATE_TITLE = '私密比赛';        // contest 1003, private=1 (testuser has c1003)
const VIP_TITLE = 'VIP专享赛';           // contest 1004, private=1 [VIP] (testuser has vip)
const DEFUNCT_TITLE = '已关闭的比赛';    // contest 1008, defunct=Y

function expectPublicOnly(body, label) {
  expect(body, label).toContain(PUBLIC_TITLE);
  expect(body, label).toContain(REGISTERABLE_TITLE);
  expect(body, label).not.toContain(PRIVATE_TITLE);
  expect(body, label).not.toContain(VIP_TITLE);
  expect(body, label).not.toContain(DEFUNCT_TITLE);
}

test.describe('contest list visibility', () => {
  test.beforeAll(() => {
    resetDatabase();
  });

  test('guest and normal user see only public/registerable contests without my', async ({ playwright }) => {
    const guest = await guestCtx(playwright);
    const user2 = await loginFresh(playwright, 'user2');
    try {
      for (const [label, ctx] of [['guest', guest], ['user2', user2]]) {
        expectPublicOnly(await getList(ctx, '/contest.php'), `${label} no-my`);
        expectPublicOnly(await getList(ctx, '/contest.php?my=1'), `${label} my`);
        // keyword search also respects visibility
        const searched = await postKeyword(ctx, '私密');
        expect(searched).not.toContain(PRIVATE_TITLE);
      }
    } finally {
      await guest.dispose();
      await user2.dispose();
    }
  });

  test('logged-in user sees own authorized contests only with my', async ({ playwright }) => {
    const ctx = await loginFresh(playwright, 'testuser');
    try {
      // without my, even a user with c1003/vip only sees public/registerable
      expectPublicOnly(await getList(ctx, '/contest.php'), 'testuser no-my');

      const myBody = await getList(ctx, '/contest.php?my=1');
      expect(myBody).toContain(PUBLIC_TITLE);
      expect(myBody).toContain(REGISTERABLE_TITLE);
      expect(myBody).toContain(PRIVATE_TITLE);
      expect(myBody).toContain(VIP_TITLE);
      expect(myBody).not.toContain(DEFUNCT_TITLE);

      // keyword search in my mode also only returns accessible contests
      const searched = await postKeyword(ctx, '私密');
      expect(searched).not.toContain(VIP_TITLE);
    } finally {
      await ctx.dispose();
    }
  });

  test('admin and contest_creator see all contests without my', async ({ playwright }) => {
    for (const user of ['admin', 'teacher']) {
      const ctx = await loginFresh(playwright, user);
      try {
        const body = await getList(ctx, '/contest.php');
        expect(body, user).toContain(PUBLIC_TITLE);
        expect(body, user).toContain(REGISTERABLE_TITLE);
        expect(body, user).toContain(PRIVATE_TITLE);
        expect(body, user).toContain(VIP_TITLE);
        expect(body, user).not.toContain(DEFUNCT_TITLE);

        const searched = await postKeyword(ctx, '私密');
        expect(searched, `${user} keyword`).toContain(PRIVATE_TITLE);
      } finally {
        await ctx.dispose();
      }
    }
  });
});
