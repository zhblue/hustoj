// Browser-level template coverage: loads pages with real JS execution so dynamic script assets
// (login_user_id.php, profile.php, swProfile.php, recent-contest.php ...) are requested too.
const { test, expect } = require('@playwright/test');
const { TEMPLATES, storageFor, assertNoPhpError } = require('../helpers/common');
const { resetDatabase } = require('../helpers/db');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';

for (const tpl of TEMPLATES) {
  test.describe(`browser template ${tpl}`, () => {
    test.beforeAll(() => resetDatabase());

    test('logged-in pages load without JS/PHP/network errors', async ({ browser }) => {
      const context = await browser.newContext({
        baseURL: BASE_URL,
        storageState: storageFor('testuser'),
        viewport: { width: 1366, height: 900 },
        locale: 'zh-CN',
      });
      await context.route('**/*', (route) => {
        const u = route.request().url();
        if (u.startsWith(BASE_URL) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
        return route.abort();
      });
      const pages = [
        ['index', '/index.php'],
        ['problemset', '/problemset.php'],
        ['problem', '/problem.php?id=1000'],
        ['submitpage', '/submitpage.php?id=1000'],
        ['status', '/status.php'],
        ['contest', '/contest.php?cid=1000'],
        ['userinfo', '/userinfo.php?user=testuser'],
        ['ranklist', '/ranklist.php'],
      ];
      const issues = [];
      const seen = new Set();
      for (const [name, p] of pages) {
        const page = await context.newPage();
        page.on('dialog', (d) => d.dismiss().catch(() => {}));
        page.on('pageerror', (e) => issues.push(`${name}: pageerror ${e.message.slice(0, 200)}`));
        page.on('console', (m) => {
          if (m.type() === 'error') {
            const t = m.text();
            if (t.includes('ERR_FAILED') || t.includes('ERR_ABORTED') || t.includes('Failed to load resource')) return;
            issues.push(`${name}: console ${t.slice(0, 200)}`);
          }
        });
        page.on('response', (r) => {
          const u = r.url();
          if (!u.startsWith(BASE_URL)) return;
          if (r.status() >= 400 && !u.includes('favicon.ico')) issues.push(`${name}: HTTP ${r.status()} ${u}`);
          if (u.includes('/template/') && u.endsWith('.php')) seen.add(u.replace(BASE_URL, '').split('?')[0]);
        });
        const sep = p.includes('?') ? '&' : '?';
        await page.goto(p + sep + 'tp=' + tpl, { waitUntil: 'load', timeout: 25000 }).catch((e) => issues.push(`${name}: goto ${e.message.slice(0, 160)}`));
        await page.waitForTimeout(350);
        const html = await page.content().catch(() => '');
        try {
          assertNoPhpError(html, `${tpl}/${name}`);
        } catch (e) {
          issues.push(`${name}: ${e.message}`);
        }
        await page.close();
      }
      await context.close();
      const uniq = [...new Set(issues)];
      expect(uniq, `browser issues for ${tpl}`).toEqual([]);
    });
  });
}
