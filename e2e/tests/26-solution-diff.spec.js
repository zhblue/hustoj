// Solution output diff view (reinfo.php + include/solution-diff.js):
//  - structured side-by-side rendering for judge_client diff formats 1/2/3
//  - first differing row highlight, summary table, HTML escaping, raw-text toggle
//  - visibility: owner/admin only, hidden when OJ_SHOW_DIFF is off, non-diff errors unchanged
const { test, expect } = require('@playwright/test');
const { storageFor, assertNoPhpError, TEMPLATES } = require('../helpers/common');
const { resetDatabase, exec } = require('../helpers/db');
const { withGlobal } = require('../helpers/config');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const SID_TABLE = 9810;
const SID_FULL = 9811;
const SID_ADMIN = 9812;

function sqlLiteral(s) {
  return "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "''") + "'";
}

function insertWaSubmission(id, user) {
  exec(
    `DELETE FROM runtimeinfo WHERE solution_id=${id};
     DELETE FROM solution WHERE solution_id=${id};
     INSERT INTO solution (solution_id,problem_id,user_id,nick,time,memory,in_date,result,language,ip,contest_id,valid,num,code_length,judgetime,pass_rate,first_time,lint_error,judger,remote_oj,remote_id)
     VALUES (${id},1000,${sqlLiteral(user)},${sqlLiteral(user)},12,1000,NOW(),6,1,'127.0.0.1',0,1,-1,80,NOW(),0,0,0,'LOCAL','','');`
  );
}

function setRuntimeInfo(id, text) {
  exec(
    `DELETE FROM runtimeinfo WHERE solution_id=${id};
     INSERT INTO runtimeinfo (solution_id,error) VALUES (${id},${sqlLiteral(text)});`
  );
}

function cleanup() {
  exec(`DELETE FROM runtimeinfo WHERE solution_id IN (${SID_TABLE},${SID_FULL},${SID_ADMIN});
        DELETE FROM solution WHERE solution_id IN (${SID_TABLE},${SID_FULL},${SID_ADMIN});`);
}

const SIMPLE_DIFF = [
  '1.out',
  '--',
  '|Expected|Yours',
  '|--|--',
  '|...|...',
  '|1 2↩|`1 3↩`',
  '|3↩|`4↩`',
  '',
  '2.out',
  '--',
  '|Expected|Yours',
  '|--|--',
  '|...|...',
  '|hello↩|<img src=x onerror="window.__xss=1">↩',
  '',
  'filename|size|result|memory|time',
  '--|--|--|--|--',
  '1.out|16|Wrong Answer|0k|1ms',
  '2.out|12|Wrong Answer|0k|1ms',
].join('\n');

const MIXED_DIFF = [
  '4.out',
  '--',
  'Expected|Yours',
  '--|--',
  '1 | 2',
  '3   3',
  '',
  '========[5.out]=========',
  '',
  '------test in top 100 lines------',
  '1 2',
  '------test out top 100 lines-----',
  '3',
  '------user out top 100 lines-----',
  '4',
  '------diff out 200 lines-----',
  '3 | 4',
  '==============================',
  '',
  'filename|size|result|memory|time',
  '--|--|--|--|--',
  '4.out|10|Wrong Answer|0k|1ms',
  '5.out|10|Wrong Answer|0k|1ms',
].join('\n');

test.describe('solution output diff', () => {
  test.beforeAll(() => {
    resetDatabase();
    cleanup();
    insertWaSubmission(SID_TABLE, 'testuser');
    setRuntimeInfo(SID_TABLE, SIMPLE_DIFF);
    insertWaSubmission(SID_FULL, 'testuser');
    setRuntimeInfo(SID_FULL, MIXED_DIFF);
    insertWaSubmission(SID_ADMIN, 'admin');
    setRuntimeInfo(SID_ADMIN, SIMPLE_DIFF.replace('1 2', 'EXPECTED_SECRET_OUTPUT'));
  });

  test.afterAll(() => {
    cleanup();
  });

  test('renders side-by-side table diff, summary, escapes output and toggles raw text', async ({ playwright, browser }) => {
    const api = await playwright.request.newContext({ baseURL: BASE_URL, storageState: storageFor('testuser') });
    const res = await api.get(`/reinfo.php?sid=${SID_TABLE}&tp=syzoj`);
    expect(res.status()).toBe(200);
    const body = await res.text();
    assertNoPhpError(body, 'reinfo.php diff table');
    expect(body).toContain('window.OJ_SOLUTION_DIFF');
    expect(body).toContain('include/solution-diff.js');
    await api.dispose();

    // all templates inject the shared script and render without PHP errors
    const tmplCtx = await playwright.request.newContext({ baseURL: BASE_URL, storageState: storageFor('testuser') });
    for (const tpl of TEMPLATES) {
      const r = await tmplCtx.get(`/reinfo.php?sid=${SID_TABLE}&tp=${tpl}`);
      expect(r.status(), `status for template ${tpl}`).toBe(200);
      const html = await r.text();
      assertNoPhpError(html, `reinfo diff template ${tpl}`);
      expect(html, `script injected in template ${tpl}`).toContain('include/solution-diff.js');
    }
    await tmplCtx.dispose();

    const context = await browser.newContext({ storageState: storageFor('testuser'), baseURL: BASE_URL });
    const page = await context.newPage();
    await page.goto(`/reinfo.php?sid=${SID_TABLE}&tp=syzoj`);

    const root = page.locator('.oj-sdiff-root');
    await expect(root).toBeVisible({ timeout: 10000 });
    await expect(root.locator('.oj-sdiff-case[data-mode="table"]')).toHaveCount(2);
    await expect(page.locator('#errtxt')).toBeHidden();

    // summary table from time_space_table output
    const summary = root.locator('.oj-sdiff-summary-table');
    await expect(summary).toBeVisible();
    await expect(summary.locator('tbody tr')).toHaveCount(2);
    await expect(summary).toContainText('1.out');
    await expect(summary).toContainText('Wrong Answer');

    // first differing row highlighted once per case
    const firstCase = root.locator('.oj-sdiff-case').nth(0);
    await expect(firstCase.locator('.oj-sdiff-first-diff')).toHaveCount(1);
    await expect(firstCase.locator('.oj-sdiff-first-diff')).toContainText('1 2');
    await expect(firstCase.locator('.oj-sdiff-first-diff')).toContainText('1 3');
    // placeholder row |...|...| is not rendered
    await expect(firstCase).not.toContainText('|...|...|');

    // standard output is rendered as text, never as HTML/script
    const secondCase = root.locator('.oj-sdiff-case').nth(1);
    await expect(secondCase).toContainText('<img src=x onerror=');
    expect(await root.locator('img').count()).toBe(0);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();

    // toggle to raw text and back
    await page.locator('.oj-sdiff-tab[data-view="raw"]').click();
    await expect(page.locator('#errtxt')).toBeVisible();
    await expect(root.locator('.oj-sdiff-panel')).toBeHidden();
    await page.locator('.oj-sdiff-tab[data-view="diff"]').click();
    await expect(page.locator('#errtxt')).toBeHidden();
    await expect(root.locator('.oj-sdiff-panel')).toBeVisible();

    await context.close();
  });

  test('parses side-by-side and full diff formats', async ({ browser }) => {
    const context = await browser.newContext({ storageState: storageFor('testuser'), baseURL: BASE_URL });
    const page = await context.newPage();
    await page.goto(`/reinfo.php?sid=${SID_FULL}&tp=syzoj`);

    const root = page.locator('.oj-sdiff-root');
    await expect(root).toBeVisible({ timeout: 10000 });
    await expect(root.locator('.oj-sdiff-case')).toHaveCount(2);

    const side = root.locator('.oj-sdiff-case[data-mode="side"]');
    await expect(side).toHaveCount(1);
    await expect(side.locator('.oj-sdiff-first-diff')).toContainText('1');
    await expect(side.locator('.oj-sdiff-first-diff')).toContainText('2');
    await expect(side.locator('.oj-sdiff-context')).toContainText('3   3');

    const full = root.locator('.oj-sdiff-case[data-mode="full"]');
    await expect(full).toHaveCount(1);
    await expect(full.locator('.oj-sdiff-case-name')).toContainText('5.out');
    await expect(full.locator('.oj-sdiff-details')).toHaveCount(2);
    await expect(full.locator('.oj-sdiff-details').nth(0)).toContainText('测试输入');
    await expect(full.locator('.oj-sdiff-details').nth(1)).toContainText('diff -y');
    await expect(full.locator('.oj-sdiff-first-diff')).toContainText('3');
    await expect(full.locator('.oj-sdiff-first-diff')).toContainText('4');

    await context.close();
  });

  test('respects visibility rules and leaves non-diff errors untouched', async ({ playwright, browser }) => {
    const user = await playwright.request.newContext({ baseURL: BASE_URL, storageState: storageFor('testuser') });

    // other user's submission: raw diff and payload must not leak
    let res = await user.get(`/reinfo.php?sid=${SID_ADMIN}&tp=syzoj`);
    expect(res.status()).toBeLessThan(500);
    let body = await res.text();
    expect(body).not.toContain('OJ_SOLUTION_DIFF');
    expect(body).not.toContain('EXPECTED_SECRET_OUTPUT');

    // OJ_SHOW_DIFF=false hides both raw text and diff payload
    await withGlobal('$OJ_SHOW_DIFF = false;', async () => {
      const r = await user.get(`/reinfo.php?sid=${SID_TABLE}&tp=syzoj`);
      expect(r.status()).toBeLessThan(500);
      const b = await r.text();
      expect(b).not.toContain('OJ_SOLUTION_DIFF');
    });

    // seeded RE submission with plain runtime error: remaining raw view, no diff UI
    const context = await browser.newContext({ storageState: storageFor('testuser'), baseURL: BASE_URL });
    const page = await context.newPage();
    await page.goto('/reinfo.php?sid=4&tp=syzoj');
    await expect(page.locator('#errtxt')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#errtxt')).toContainText('Segmentation fault');
    await expect(page.locator('.oj-sdiff-root')).toHaveCount(0);
    await context.close();

    await user.dispose();
  });
});
