// Template page coverage matrix: every HUSTOJ template, main pages, guest/user/admin roles.
const { test, expect } = require('@playwright/test');
const path = require('path');
const { TEMPLATES, storageFor, assertNoPhpError } = require('../helpers/common');
const { PUBLIC_PAGES, USER_PAGES, ADMIN_PAGES, templateHas } = require('../helpers/pages');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';

async function newCtx(playwright, user) {
  const opts = { baseURL: BASE_URL, ignoreHTTPSErrors: true, timeout: 30000 };
  if (user !== 'guest') opts.storageState = storageFor(user);
  return playwright.request.newContext(opts);
}

async function runMatrix(playwright, tpl, user, pages) {
  const ctx = await newCtx(playwright, user);
  const failures = [];
  try {
    for (const p of pages) {
      if (!templateHas(tpl, p.tplFile)) continue;
      const sep = p.url.includes('?') ? '&' : '?';
      const url = `${p.url}${sep}tp=${tpl}`;
      let res;
      try {
        res = await ctx.get(url, { failOnStatusCode: false, timeout: 30000 });
      } catch (e) {
        failures.push(`${p.name}: request error ${e.message}`);
        continue;
      }
      const status = res.status();
      const body = await res.text();
      const allowed = p.status || [200];
      if (!allowed.includes(status)) {
        failures.push(`${p.name}: unexpected HTTP ${status}`);
        continue;
      }
      try {
        assertNoPhpError(body, `${tpl}/${p.name}`);
      } catch (e) {
        failures.push(`${p.name}: ${e.message}`);
      }
    }
  } finally {
    await ctx.dispose();
  }
  expect(failures, `matrix failures for ${tpl}/${user}`).toEqual([]);
}

for (const tpl of TEMPLATES) {
  test.describe(`template matrix: ${tpl}`, () => {
    test('guest pages', async ({ playwright }) => {
      test.setTimeout(240000);
      await runMatrix(playwright, tpl, 'guest', PUBLIC_PAGES);
    });

    test('logged-in user pages', async ({ playwright }) => {
      test.setTimeout(360000);
      await runMatrix(playwright, tpl, 'testuser', USER_PAGES);
    });

    test('admin pages', async ({ playwright }) => {
      test.setTimeout(300000);
      await runMatrix(playwright, tpl, 'admin', ADMIN_PAGES);
    });
  });
}
