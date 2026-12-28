// Basic sanity checks for the Playwright + coverage environment.
const { test, expect } = require('@playwright/test');
const { storageFor, expectPageOk } = require('../helpers/common');

test.describe('environment smoke', () => {
  test('guest can open index page', async ({ request }) => {
    const res = await request.get('/index.php?tp=syzoj');
    await expectPageOk(res, 'index.php');
  });

  test('admin storage state is authenticated', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({
      baseURL: test.info().project.use.baseURL,
      storageState: storageFor('admin'),
    });
    const res = await ctx.get('/admin/index.php');
    const body = await res.text();
    expect(res.status()).toBe(200);
    expect(body).toContain('HUSTOJ管理');
    await ctx.dispose();
  });
});
