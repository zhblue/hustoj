// Admin backend GET coverage: every admin/*.php page reachable with an administrator session.
const { test, expect } = require('@playwright/test');
const { storageFor, assertNoPhpError } = require('../helpers/common');
const { resetDatabase } = require('../helpers/db');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';

const ADMIN_GET = [
  'admin/index.php',
  'admin/help.php',
  'admin/menu.php',
  'admin/menu2.php',
  'admin/admin-bar.php',
  'admin/admin-header.php',
  'admin/check.php',
  'admin/ai_queue.php',
  'admin/ai_queue.php?status=3',
  'admin/kindeditor.php',
  'admin/problem_list.php',
  'admin/problem_list.php?keyword=A&page=1',
  'admin/problem_list.php?page=2',
  'admin/problem_add_page.php',
  'admin/problem_add_page_bas.php',
  'admin/problem_add_page_hdu.php',
  'admin/problem_add_page_hustoj.php',
  'admin/problem_add_page_loj.php',
  'admin/problem_add_page_luogu.php',
  'admin/problem_add_page_pku.php',
  'admin/problem_add_page_uoj.php',
  'admin/problem_add_page_waterloo.php',
  'admin/problem_add_page_zju.php',
  'admin/problem_add.php',
  'admin/problem_add_loj.php',
  'admin/problem_add_uoj.php',
  'admin/problem_edit.php?id=1000',
  'admin/problem_copy.php',
  'admin/problem_export.php',
  'admin/problem_export_xml.php?cid=1000',
  'admin/problem_import.php',
  'admin/problem_import_domjudge.php',
  'admin/problem_import_hoj.php',
  'admin/problem_import_hydro.php',
  'admin/problem_import_kattis.php',
  'admin/problem_import_md.php',
  'admin/problem_import_qduoj.php',
  'admin/problem_import_syzoj.php',
  'admin/problem_import_tyvj.php',
  'admin/problem_import_unkownoj.php',
  'admin/problem_import_xml.php',
  'admin/problem_batch_delete.php',
  'admin/problem_changeid.php',
  'admin/problem_df_change.php?id=1000',
  'admin/problem_del.php?id=1005',
  'admin/problem_judge.php',
  'admin/news_list.php',
  'admin/news_list.php?keyword=test&page=1',
  'admin/news_add_page.php',
  'admin/news_add.php',
  'admin/news_edit.php?id=1000',
  'admin/news_df_change.php?id=1001',
  'admin/contest_list.php',
  'admin/contest_list.php?keyword=test&page=1',
  'admin/contest_add.php',
  'admin/contest_edit.php?cid=1000',
  'admin/contest_df_change.php?cid=1000',
  'admin/contest_pr_change.php?cid=1000',
  'admin/user_list.php',
  'admin/user_list.php?trash=1',
  'admin/user_list.php?keyword=test&page=1',
  'admin/user_add.php',
  'admin/user_import.php',
  'admin/user_df_change.php?cid=user2',
  'admin/user_set_ip.php?uid=testuser',
  'admin/changepass.php?uid=testuser',
  'admin/privilege_list.php',
  'admin/privilege_list.php?keyword=test&page=1',
  'admin/privilege_add.php?uid=testuser',
  'admin/privilege_delete.php',
  'admin/rejudge.php',
  'admin/source_give.php',
  'admin/suspect_list.php?cid=1000',
  'admin/setmsg.php',
  'admin/settings.php',
  'admin/update_db.php',
  'admin/backup.php',
  'admin/ranklist_export.php',
  'admin/solution_statistics.php',
  'admin/team_generate.php',
  'admin/team_generate2.php',
  'admin/watch.php?json=1',
  'admin/aidba.php?id=1',
  'admin/offline_import.php',
  'admin/phpfm.php?pid=1000',
  'admin/ajax.php',
];

test.describe('admin backend pages (GET)', () => {
  test.beforeAll(() => resetDatabase());

  test('all admin pages load without PHP errors for administrator', async ({ playwright }) => {
    test.setTimeout(240000);
    const ctx = await playwright.request.newContext({
      baseURL: BASE_URL,
      storageState: storageFor('admin'),
      extraHTTPHeaders: { Referer: `${BASE_URL}/admin/` },
      ignoreHTTPSErrors: true,
    });
    const failures = [];
    // 这些脚本只接受 POST，GET 时有意返回 405。
    const POST_ONLY = new Set(['admin/problem_batch_delete.php', 'admin/privilege_delete.php']);
    for (const u of ADMIN_GET) {
      const res = await ctx.get('/' + u, { failOnStatusCode: false, timeout: 30000 });
      const status = res.status();
      const body = await res.text();
      const allowed = POST_ONLY.has(u) ? [405] : [200, 204];
      if (!allowed.includes(status)) {
        // some pages intentionally end with exit(1) / empty body, but status should remain 200
        failures.push(`${u}: HTTP ${status} body=${body.slice(0, 120).replace(/\s+/g, ' ')}`);
        continue;
      }
      try {
        assertNoPhpError(body, u);
      } catch (e) {
        failures.push(`${u}: ${e.message}`);
      }
    }
    await ctx.dispose();
    expect(failures, 'admin GET failures').toEqual([]);
  });

  test('guest cannot access admin pages', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({
      baseURL: BASE_URL,
      extraHTTPHeaders: { Referer: `${BASE_URL}/admin/` },
      ignoreHTTPSErrors: true,
    });
    for (const u of ['/admin/problem_list.php', '/admin/user_list.php', '/admin/contest_list.php', '/admin/settings.php']) {
      const res = await ctx.get(u, { failOnStatusCode: false });
      expect(res.status(), u).toBe(200);
      const body = await res.text();
      assertNoPhpError(body, u);
      expect(body, u).toMatch(/Please Login First|请登录后继续操作/);
    }
    await ctx.dispose();
  });
});
