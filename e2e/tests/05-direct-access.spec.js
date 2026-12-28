// Direct HTTP access to template partials must be rejected by their guard (403).
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const WEB_ROOT = path.resolve(__dirname, '../../trunk/web');
const PHP_ERR = /(Warning|Fatal error|Deprecated|Parse error|Notice):/;

test('template partials reject direct HTTP access with 403', async ({ playwright }) => {
  const ctx = await playwright.request.newContext({
    baseURL: BASE_URL,
    extraHTTPHeaders: { Referer: BASE_URL + '/' },
  });

  const files = [];
  (function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (entry.name.endsWith('.php')) {
        const src = fs.readFileSync(p, 'utf8');
        if (src.includes('Direct access is not allowed')) {
          files.push(path.relative(WEB_ROOT, p).split(path.sep).join('/'));
        }
      }
    }
  })(path.join(WEB_ROOT, 'template'));

  expect(files.length).toBeGreaterThan(700);

  const failures = [];
  let next = 0;
  async function worker() {
    while (next < files.length) {
      const rel = files[next++];
      const res = await ctx.get('/' + rel, { failOnStatusCode: false, maxRedirects: 0 });
      const body = await res.text();
      if (res.status() !== 403) failures.push(`${rel}: status ${res.status()}`);
      else if (PHP_ERR.test(body)) failures.push(`${rel}: php error in body: ${body.slice(0, 160)}`);
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));

  expect(failures).toEqual([]);
  await ctx.dispose();
});
