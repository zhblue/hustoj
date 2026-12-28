// Admin backend POST/action flows: settings, news, contests, problems, privileges, users, teams, rejudge, ajax, msg, backup.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { storageFor, assertNoPhpError } = require('../helpers/common');
const { resetDatabase, query, exec } = require('../helpers/db');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const WEB_ROOT = path.resolve(__dirname, '../../trunk/web');

function checkNoPhp(body, label) {
  assertNoPhpError(body, label);
}

async function adminCtx(playwright, user = 'admin') {
  return playwright.request.newContext({
    baseURL: BASE_URL,
    storageState: storageFor(user),
    extraHTTPHeaders: { Referer: `${BASE_URL}/admin/` },
    ignoreHTTPSErrors: true,
  });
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

async function postKey(ctx, page = '/admin/rejudge.php') {
  const res = await ctx.get(page, { failOnStatusCode: false });
  const html = await res.text();
  const m = html.match(/name=["']?postkey["']?\s+value=["']?([A-Za-z0-9]+)/i);
  if (!m) throw new Error(`postkey not found on ${page} (status ${res.status()})`);
  return m[1];
}

async function getKey(ctx, page = '/admin/problem_list.php') {
  const res = await ctx.get(page, { failOnStatusCode: false });
  const html = await res.text();
  const m = html.match(/getkey=([A-Za-z0-9]+)/);
  if (!m) throw new Error(`getkey not found on ${page} (status ${res.status()})`);
  return m[1];
}

test.describe('admin actions', () => {
  test.beforeAll(() => resetDatabase());

  test('settings: validation branches and safe save/restore', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    const cfgFile = path.join(WEB_ROOT, 'include', 'db_info.inc.php');
    const original = fs.readFileSync(cfgFile);
    try {
      let res = await ctx.get('/admin/settings.php');
      checkNoPhp(await res.text(), 'settings GET');

      // missing postkey
      res = await postForm(ctx, '/admin/settings.php', { cfg_OJ_NAME: 'HUSTOJ' });
      checkNoPhp(await res.text(), 'settings no postkey');
      expect(await res.text()).toContain('post key fail');

      // rejected variable name (errors path, does not write file)
      let key = await postKey(ctx, '/admin/settings.php');
      res = await postForm(ctx, '/admin/settings.php', { postkey: key, cfg_EVIL_VAR: '1' });
      let body = await res.text();
      checkNoPhp(body, 'settings unknown var');
      expect(body).toContain('不在允许列表中');

      // rejected array value
      key = await postKey(ctx, '/admin/settings.php');
      res = await postForm(ctx, '/admin/settings.php', { postkey: key, 'cfg_OJ_NAME[]': 'x' });
      checkNoPhp(await res.text(), 'settings array value');

      // valid save: flip boolean vars off + set a scalar, then restore file
      key = await postKey(ctx, '/admin/settings.php');
      res = await postForm(ctx, '/admin/settings.php', { postkey: key, cfg_OJ_BEIAN: 'E2E-BEIAN' });
      body = await res.text();
      checkNoPhp(body, 'settings save');
      expect(body).toContain('保存成功');
      expect(fs.readFileSync(cfgFile, 'utf8')).toContain('E2E-BEIAN');

      // second save with identical values -> "no change"
      key = await postKey(ctx, '/admin/settings.php');
      res = await postForm(ctx, '/admin/settings.php', { postkey: key, cfg_OJ_NAME: 'HUSTOJ' });
      checkNoPhp(await res.text(), 'settings same values');
    } finally {
      fs.writeFileSync(cfgFile, original);
      const bak = cfgFile + '.bak.php';
      if (fs.existsSync(bak)) fs.unlinkSync(bak);
      await ctx.dispose();
    }
  });

  test('news add, edit, toggle and copy form', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    let res = await ctx.get('/admin/news_add_page.php?cid=1000');
    checkNoPhp(await res.text(), 'news_add_page copy');

    let key = await postKey(ctx, '/admin/news_add_page.php');
    res = await postForm(ctx, '/admin/news_add.php', {
      postkey: key,
      title: 'E2E新闻标题',
      content: '<p>正文内容 **bold**</p>',
      showInMenu: 'on',
    });
    let body = await res.text();
    checkNoPhp(body, 'news_add');
    expect(body).toContain('保存成功');
    const newsId = parseInt(query("SELECT news_id FROM news WHERE title='E2E新闻标题' ORDER BY news_id DESC LIMIT 1"), 10);
    expect(newsId).toBeGreaterThan(0);

    res = await ctx.get('/admin/news_edit.php?id=' + newsId);
    checkNoPhp(await res.text(), 'news_edit GET');
    key = await postKey(ctx, '/admin/news_edit.php?id=' + newsId);
    res = await postForm(ctx, '/admin/news_edit.php', {
      postkey: key,
      news_id: newsId,
      title: 'E2E新闻更新',
      content: '<p>updated</p>',
      showInMenu: 'on',
    });
    checkNoPhp(await res.text(), 'news_edit POST');
    expect(query(`SELECT title FROM news WHERE news_id=${newsId}`)).toBe('E2E新闻更新');

    // toggle defunct via getkey (N -> Y -> N)
    let gk = await getKey(ctx, '/admin/news_list.php');
    res = await ctx.get(`/admin/news_df_change.php?id=${newsId}&getkey=${gk}`);
    checkNoPhp(await res.text(), 'news toggle 1');
    expect(query(`SELECT defunct FROM news WHERE news_id=${newsId}`)).toBe('Y');
    gk = await getKey(ctx, '/admin/news_list.php');
    res = await ctx.get(`/admin/news_df_change.php?id=${newsId}&getkey=${gk}`);
    checkNoPhp(await res.text(), 'news toggle 2');
    expect(query(`SELECT defunct FROM news WHERE news_id=${newsId}`)).toBe('N');

    // news_edit GET with missing id
    res = await ctx.get('/admin/news_edit.php?id=999999');
    checkNoPhp(await res.text(), 'news_edit missing');

    exec(`DELETE FROM news WHERE news_id=${newsId}`);
    await ctx.dispose();
  });

  test('contest add, copy form, edit and toggles', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    let key = await postKey(ctx, '/admin/contest_add.php');
    let res = await postForm(ctx, '/admin/contest_add.php', {
      postkey: key,
      startdate: '2026-01-01',
      shour: '10',
      sminute: '0',
      enddate: '2026-01-02',
      ehour: '10',
      eminute: '0',
      title: 'E2E比赛',
      private: '0',
      password: '',
      description: '<p>E2E 描述</p>',
      'lang[]': ['0', '1'],
      subnet: '',
      'contest_type[]': ['0'],
      cproblem: '1000,1001,99999',
      ulist: 'testuser\nuser2',
    });
    let body = await res.text();
    checkNoPhp(body, 'contest_add');
    expect(body).toContain('Add Contest');
    const cid = parseInt(query("SELECT contest_id FROM contest WHERE title='E2E比赛' ORDER BY contest_id DESC LIMIT 1"), 10);
    expect(cid).toBeGreaterThan(1000);
    expect(query(`SELECT COUNT(*) FROM contest_problem WHERE contest_id=${cid}`)).toBe('2');
    expect(query(`SELECT COUNT(*) FROM privilege WHERE rightstr='c${cid}'`)).toBe('2');

    // copy form GET
    res = await ctx.get('/admin/contest_add.php?cid=' + cid);
    checkNoPhp(await res.text(), 'contest_add copy form');

    // edit contest
    res = await ctx.get('/admin/contest_edit.php?cid=' + cid);
    checkNoPhp(await res.text(), 'contest_edit GET');
    key = await postKey(ctx, '/admin/contest_edit.php?cid=' + cid);
    res = await postForm(ctx, '/admin/contest_edit.php', {
      postkey: key,
      cid,
      startdate: '2026-01-01',
      shour: '11',
      sminute: '30',
      enddate: '2026-01-02',
      ehour: '12',
      eminute: '0',
      title: 'E2E比赛改名',
      private: '1',
      password: 'pw',
      description: '<p>改</p>',
      'lang[]': ['0', '1'],
      subnet: '',
      'contest_type[]': ['0'],
      cproblem: '1000,1001',
      ulist: 'testuser',
    });
    checkNoPhp(await res.text(), 'contest_edit POST');
    expect(query(`SELECT title FROM contest WHERE contest_id=${cid}`)).toBe('E2E比赛改名');
    expect(query(`SELECT private FROM contest WHERE contest_id=${cid}`)).toBe('1');

    // missing contest edit GET
    res = await ctx.get('/admin/contest_edit.php?cid=999999');
    checkNoPhp(await res.text(), 'contest_edit missing');

    // toggle private 1 -> 3 -> 0
    let gk = await getKey(ctx, '/admin/contest_list.php');
    res = await ctx.get(`/admin/contest_pr_change.php?cid=${cid}&getkey=${gk}`);
    checkNoPhp(await res.text(), 'contest_pr_change 1');
    expect(query(`SELECT private FROM contest WHERE contest_id=${cid}`)).toBe('3');
    gk = await getKey(ctx, '/admin/contest_list.php');
    res = await ctx.get(`/admin/contest_pr_change.php?cid=${cid}&getkey=${gk}`);
    checkNoPhp(await res.text(), 'contest_pr_change 2');
    expect(query(`SELECT private FROM contest WHERE contest_id=${cid}`)).toBe('0');

    // toggle defunct via getkey
    gk = await getKey(ctx, '/admin/contest_list.php');
    res = await ctx.get(`/admin/contest_df_change.php?cid=${cid}&getkey=${gk}`);
    checkNoPhp(await res.text(), 'contest_df_change 1');
    expect(query(`SELECT defunct FROM contest WHERE contest_id=${cid}`)).toBe('Y');
    gk = await getKey(ctx, '/admin/contest_list.php');
    res = await ctx.get(`/admin/contest_df_change.php?cid=${cid}&getkey=${gk}`);
    checkNoPhp(await res.text(), 'contest_df_change 2');

    // toggles on missing contest
    gk = await getKey(ctx, '/admin/contest_list.php');
    res = await ctx.get(`/admin/contest_df_change.php?cid=999999&getkey=${gk}`);
    checkNoPhp(await res.text(), 'contest_df_change missing');
    gk = await getKey(ctx, '/admin/contest_list.php');
    res = await ctx.get(`/admin/contest_pr_change.php?cid=999999&getkey=${gk}`);
    checkNoPhp(await res.text(), 'contest_pr_change missing');

    exec(`DELETE FROM contest_problem WHERE contest_id=${cid}`);
    exec(`DELETE FROM privilege WHERE rightstr='c${cid}' OR rightstr='m${cid}'`);
    exec(`DELETE FROM contest WHERE contest_id=${cid}`);
    await ctx.dispose();
  });

  test('problem add, edit, df toggle, changeid, batch delete and single delete', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    const addProblem = async (title) => {
      const key = await postKey(ctx, '/admin/problem_edit.php?id=1000');
      const res = await postForm(ctx, '/admin/problem_add.php', {
        postkey: key,
        title,
        time_limit: '1',
        memory_limit: '128',
        description: '<p>E2E 题面</p>',
        input: '输入',
        output: '输出',
        sample_input: '1 2',
        sample_output: '3',
        test_input: '1 2',
        test_output: '3',
        hint: '提示',
        source: 'E2E',
        spj: '0',
        coin: '1',
      });
      const body = await res.text();
      checkNoPhp(body, `problem_add ${title}`);
      return parseInt(query(`SELECT problem_id FROM problem WHERE title='${title}' ORDER BY problem_id DESC LIMIT 1`), 10);
    };

    // add
    const pid = await addProblem('E2E题目');
    expect(pid).toBeGreaterThan(7000);
    const dataDir = path.join(process.env.OJ_DATA_DIR || 'C:/home/judge/data', String(pid));
    expect(fs.existsSync(dataDir)).toBe(true);

    // edit GET + POST
    let res = await ctx.get('/admin/problem_edit.php?id=' + pid);
    checkNoPhp(await res.text(), 'problem_edit GET');
    const key = await postKey(ctx, '/admin/problem_edit.php?id=' + pid);
    res = await postForm(ctx, '/admin/problem_edit.php', {
      postkey: key,
      problem_id: pid,
      title: 'E2E题目修改',
      time_limit: '2',
      memory_limit: '256',
      description: '<p>修改题面</p>',
      input: '输入2',
      output: '输出2',
      sample_input: '2 3',
      sample_output: '5',
      hint: '提示2',
      source: 'E2E2',
      spj: '0',
      remote_oj: '',
      remote_id: '',
      coin: '2',
    });
    let body = await res.text();
    checkNoPhp(body, 'problem_edit POST');
    expect(body).toContain('Edit OK');
    expect(query(`SELECT title FROM problem WHERE problem_id=${pid}`)).toBe('E2E题目修改');
    expect(fs.readFileSync(path.join(dataDir, 'sample.in'), 'utf8').trim()).toBe('2 3');

    // df_change: POST disable/enable with hlist
    res = await postForm(ctx, '/admin/problem_df_change.php', { hlist: String(pid), disable: '1' });
    checkNoPhp(await res.text(), 'problem_df POST disable');
    expect(query(`SELECT defunct FROM problem WHERE problem_id=${pid}`)).toBe('Y');
    res = await postForm(ctx, '/admin/problem_df_change.php', { hlist: String(pid), enable: '1' });
    checkNoPhp(await res.text(), 'problem_df POST enable');
    expect(query(`SELECT defunct FROM problem WHERE problem_id=${pid}`)).toBe('N');
    // df_change GET toggle uses getkey
    let gk = await getKey(ctx, '/admin/problem_list.php');
    res = await ctx.get(`/admin/problem_df_change.php?id=${pid}&getkey=${gk}`);
    checkNoPhp(await res.text(), 'problem_df GET toggle');
    expect(query(`SELECT defunct FROM problem WHERE problem_id=${pid}`)).toBe('Y');

    // changeid pid -> pid+300; moving onto an existing problem must be rejected
    let ckey = await postKey(ctx, '/admin/problem_changeid.php');
    res = await postForm(ctx, '/admin/problem_changeid.php', { postkey: ckey, do: 'do', from: pid, to: pid + 300 });
    body = await res.text();
    checkNoPhp(body, 'problem_changeid');
    expect(query(`SELECT COUNT(*) FROM problem WHERE problem_id=${pid + 300}`)).toBe('1');
    expect(fs.existsSync(path.join(process.env.OJ_DATA_DIR || 'C:/home/judge/data', String(pid + 300)))).toBe(true);
    ckey = await postKey(ctx, '/admin/problem_changeid.php');
    res = await postForm(ctx, '/admin/problem_changeid.php', { postkey: ckey, do: 'do', from: pid + 300, to: 7000 });
    body = await res.text();
    checkNoPhp(body, 'problem_changeid target exists');
    expect(body).toContain('fail...');
    expect(query(`SELECT COUNT(*) FROM problem WHERE problem_id=${pid + 300}`)).toBe('1');
    // clean moved problem via batch delete (array pid[])
    let bkey = await postKey(ctx, '/admin/problem_list.php');
    res = await postForm(ctx, '/admin/problem_batch_delete.php', { postkey: bkey, 'pid[]': [String(pid + 300)] });
    checkNoPhp(await res.text(), 'problem_batch_delete');
    expect(query(`SELECT COUNT(*) FROM problem WHERE problem_id=${pid + 300}`)).toBe('0');
    // batch delete with no ids -> redirect
    bkey = await postKey(ctx, '/admin/problem_list.php');
    res = await postForm(ctx, '/admin/problem_batch_delete.php', { postkey: bkey });
    checkNoPhp(await res.text(), 'problem_batch_delete empty');

    // single delete via problem_del requires getkey (and session p<pid> from add)
    const pid2 = await addProblem('E2E待删除');
    gk = await getKey(ctx, '/admin/problem_list.php');
    res = await ctx.get(`/admin/problem_del.php?id=${pid2}&getkey=${gk}`);
    checkNoPhp(await res.text(), 'problem_del');
    expect(query(`SELECT COUNT(*) FROM problem WHERE problem_id=${pid2}`)).toBe('0');

    await ctx.dispose();
  });

  test('privilege add (all forms), delete and guards', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    // plain privilege
    let key = await postKey(ctx, '/admin/privilege_add.php');
    let res = await postForm(ctx, '/admin/privilege_add.php', {
      postkey: key,
      do: 'do',
      user_id: 'user2',
      rightstr: 'vip',
      valuestr: 'true',
    });
    let body = await res.text();
    checkNoPhp(body, 'privilege_add plain');
    expect(body).toContain('Privilege Added');
    expect(query("SELECT COUNT(*) FROM privilege WHERE user_id='user2' AND rightstr='vip'")).toBe('1');

    // contest privilege form (contest=do)
    key = await postKey(ctx, '/admin/privilege_add.php');
    res = await postForm(ctx, '/admin/privilege_add.php', {
      postkey: key,
      do: 'do',
      user_id: 'user2',
      rightstr: '1000',
      contest: 'do',
    });
    checkNoPhp(await res.text(), 'privilege_add contest');
    expect(query("SELECT COUNT(*) FROM privilege WHERE user_id='user2' AND rightstr='c1000'")).toBe('1');

    // solution-view privilege form (psv=do) and valuestr custom
    key = await postKey(ctx, '/admin/privilege_add.php');
    res = await postForm(ctx, '/admin/privilege_add.php', {
      postkey: key,
      do: 'do',
      user_id: 'user2',
      rightstr: '1000',
      psv: 'do',
      valuestr: '1000',
    });
    checkNoPhp(await res.text(), 'privilege_add psv');
    expect(query("SELECT COUNT(*) FROM privilege WHERE user_id='user2' AND rightstr='s1000'")).toBe('1');

    // empty user_id path (no insert but still renders)
    key = await postKey(ctx, '/admin/privilege_add.php');
    res = await postForm(ctx, '/admin/privilege_add.php', { postkey: key, do: 'do', user_id: '', rightstr: 'vip' });
    checkNoPhp(await res.text(), 'privilege_add empty user');

    // delete privileges
    for (const rightstr of ['vip', 'c1000', 's1000']) {
      const dkey = await postKey(ctx, '/admin/privilege_list.php');
      res = await postForm(ctx, '/admin/privilege_delete.php', { postkey: dkey, uid: 'user2', rightstr });
      checkNoPhp(await res.text(), 'privilege_delete ' + rightstr);
    }
    expect(query("SELECT COUNT(*) FROM privilege WHERE user_id='user2' AND rightstr IN ('vip','c1000','s1000')")).toBe('0');

    // cannot remove own administrator right
    const dkey = await postKey(ctx, '/admin/privilege_list.php');
    res = await postForm(ctx, '/admin/privilege_delete.php', { postkey: dkey, uid: 'admin', rightstr: 'administrator' });
    body = await res.text();
    checkNoPhp(body, 'privilege_delete self admin');
    expect(body).toContain("Can't remove administrator for yourself");
    expect(query("SELECT COUNT(*) FROM privilege WHERE user_id='admin' AND rightstr='administrator'")).toBe('1');
    await ctx.dispose();
  });

  test('user add, changepass and user status toggles', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    // user_add: valid lines + malformed line + existing user line
    let key = await postKey(ctx, '/admin/user_add.php');
    let res = await postForm(ctx, '/admin/user_add.php', {
      postkey: key,
      do: 'do',
      ulist: 'e2eadd1 pass123\ne2eadd2 pass234\nbadline\nadmin adminpw\n',
    });
    let body = await res.text();
    checkNoPhp(body, 'user_add');
    expect(body).toContain('e2eadd1 is added');
    expect(body).toContain('Line format error');
    expect(body).toContain('User already exist');
    expect(query("SELECT COUNT(*) FROM users WHERE user_id IN ('e2eadd1','e2eadd2')")).toBe('2');

    // changepass success on non-admin, then restore
    const oldHash = query("SELECT password FROM users WHERE user_id='user2'");
    key = await postKey(ctx, '/admin/changepass.php');
    res = await postForm(ctx, '/admin/changepass.php', { postkey: key, do: 'do', user_id: 'user2', passwd: 'newpass123' });
    body = await res.text();
    checkNoPhp(body, 'changepass ok');
    expect(body).toContain('Password Changed');
    expect(query("SELECT password FROM users WHERE user_id='user2'")).not.toBe(oldHash);
    // admin cannot be changed
    key = await postKey(ctx, '/admin/changepass.php');
    res = await postForm(ctx, '/admin/changepass.php', { postkey: key, do: 'do', user_id: 'admin', passwd: 'hacked' });
    body = await res.text();
    checkNoPhp(body, 'changepass admin');
    expect(body).toContain('There is No such User');
    exec(`UPDATE users SET password='${oldHash}' WHERE user_id='user2'`);

    // user status toggle via getkey: defunct -> normal and missing -> guard
    let gk = await getKey(ctx, '/admin/user_list.php');
    res = await ctx.get(`/admin/user_df_change.php?cid=vipuser&getkey=${gk}`);
    checkNoPhp(await res.text(), 'user_df toggle 1');
    expect(query("SELECT defunct FROM users WHERE user_id='vipuser'")).toBe('Y');
    gk = await getKey(ctx, '/admin/user_list.php');
    res = await ctx.get(`/admin/user_df_change.php?cid=vipuser&getkey=${gk}`);
    checkNoPhp(await res.text(), 'user_df toggle 2');
    expect(query("SELECT defunct FROM users WHERE user_id='vipuser'")).toBe('N');
    gk = await getKey(ctx, '/admin/user_list.php');
    res = await ctx.get(`/admin/user_df_change.php?cid=admin&getkey=${gk}`);
    checkNoPhp(await res.text(), 'user_df self');
    expect(await res.text()).toContain("Can't defunct yourself");
    gk = await getKey(ctx, '/admin/user_list.php');
    res = await ctx.get(`/admin/user_df_change.php?cid=no_such_user&getkey=${gk}`);
    checkNoPhp(await res.text(), 'user_df missing');

    // admin/user_set_ip POST
    key = await postKey(ctx, '/admin/user_set_ip.php');
    res = await postForm(ctx, '/admin/user_set_ip.php', { postkey: key, do: 'do', user_id: 'user2', ip: '127.0.0.1' });
    body = await res.text();
    checkNoPhp(body, 'admin user_set_ip');
    expect(body).toContain('Login IP Changed');

    exec("DELETE FROM users WHERE user_id IN ('e2eadd1','e2eadd2')");
    await ctx.dispose();
  });

  test('team generators: success and validation branches', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    // team_generate success
    let key = await postKey(ctx, '/admin/team_generate.php');
    let res = await postForm(ctx, '/admin/team_generate.php', {
      postkey: key,
      prefix: 'e2eteam',
      teamnumber: '2',
      ulist: '一队\n二队',
    });
    let body = await res.text();
    checkNoPhp(body, 'team_generate ok');
    expect(body).toContain('e2eteam01');
    expect(query("SELECT COUNT(*) FROM users WHERE user_id IN ('e2eteam01','e2eteam02')")).toBe('2');
    // duplicate run -> on duplicate key update branch + admin skip
    key = await postKey(ctx, '/admin/team_generate.php');
    res = await postForm(ctx, '/admin/team_generate.php', {
      postkey: key,
      prefix: 'e2eteam',
      teamnumber: '2',
      ulist: '一队改名\n二队',
    });
    checkNoPhp(await res.text(), 'team_generate dup');
    // invalid prefix
    key = await postKey(ctx, '/admin/team_generate.php');
    res = await postForm(ctx, '/admin/team_generate.php', { postkey: key, prefix: 'bad name', teamnumber: '1' });
    body = await res.text();
    checkNoPhp(body, 'team_generate invalid prefix');
    expect(body).toContain('Prefix is not valid');

    // team_generate2 success
    key = await postKey(ctx, '/admin/team_generate2.php');
    res = await postForm(ctx, '/admin/team_generate2.php', {
      postkey: key,
      idlist: 'e2eg1\ne2eg2',
      pwdlist: 'pass1\npass2',
      nicklist: '队员一\n队员二',
    });
    body = await res.text();
    checkNoPhp(body, 'team_generate2 ok');
    expect(query("SELECT COUNT(*) FROM users WHERE user_id IN ('e2eg1','e2eg2')")).toBe('2');
    // mismatch counts
    key = await postKey(ctx, '/admin/team_generate2.php');
    res = await postForm(ctx, '/admin/team_generate2.php', {
      postkey: key,
      idlist: 'e2eg3\ne2eg4',
      pwdlist: 'onlyone',
      nicklist: 'a\nb',
    });
    body = await res.text();
    checkNoPhp(body, 'team_generate2 mismatch');
    expect(body).toContain('not equal');
    // empty line / invalid id
    key = await postKey(ctx, '/admin/team_generate2.php');
    res = await postForm(ctx, '/admin/team_generate2.php', {
      postkey: key,
      idlist: 'bad name\n',
      pwdlist: 'p1\np2',
      nicklist: 'n1\nn2',
    });
    checkNoPhp(await res.text(), 'team_generate2 invalid');

    exec("DELETE FROM users WHERE user_id IN ('e2eteam01','e2eteam02','e2eg1','e2eg2')");
    await ctx.dispose();
  });

  test('rejudge all branches and ajax actions', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    const snapshot = query("SELECT solution_id, result, pass_rate FROM solution ORDER BY solution_id");
    const snapProblem = query("SELECT problem_id, accepted FROM problem ORDER BY problem_id");
    const snapUser2 = query("SELECT nick, email, school, group_name, parent_phone, coin_bonus, coin_spent FROM users WHERE user_id='user2'");
    const snapSource1000 = query("SELECT source, time_limit, memory_limit, coin FROM problem WHERE problem_id=1000");
    try {
      // rjpid
      let key = await postKey(ctx, '/admin/rejudge.php');
      let res = await postForm(ctx, '/admin/rejudge.php', { postkey: key, do: 'do', rjpid: '1000' });
      let body = await res.text();
      checkNoPhp(body, 'rejudge rjpid');
      expect(body).toContain('Rejudged Problem');
      // rjpid=0 guard
      key = await postKey(ctx, '/admin/rejudge.php');
      res = await postForm(ctx, '/admin/rejudge.php', { postkey: key, do: 'do', rjpid: '0' });
      body = await res.text();
      checkNoPhp(body, 'rejudge rjpid 0');
      expect(body).toContain('should not equal to 0');
      // rjsid (contest solution to cover cid>0 branch, and non-contest cid=0 branch)
      key = await postKey(ctx, '/admin/rejudge.php');
      res = await postForm(ctx, '/admin/rejudge.php', { postkey: key, do: 'do', rjsid: '5' });
      checkNoPhp(await res.text(), 'rejudge rjsid contest');
      key = await postKey(ctx, '/admin/rejudge.php');
      res = await postForm(ctx, '/admin/rejudge.php', { postkey: key, do: 'do', rjsid: '1' });
      checkNoPhp(await res.text(), 'rejudge rjsid normal');
      // result -> to (identity update)
      key = await postKey(ctx, '/admin/rejudge.php');
      res = await postForm(ctx, '/admin/rejudge.php', { postkey: key, do: 'do', result: '11', to: '11' });
      checkNoPhp(await res.text(), 'rejudge result');
      // rjcid without pid, then with pid
      key = await postKey(ctx, '/admin/rejudge.php');
      res = await postForm(ctx, '/admin/rejudge.php', { postkey: key, do: 'do', rjcid: '1000' });
      checkNoPhp(await res.text(), 'rejudge rjcid');
      key = await postKey(ctx, '/admin/rejudge.php');
      res = await postForm(ctx, '/admin/rejudge.php', { postkey: key, do: 'do', rjcid: '1000', pid: '0' });
      checkNoPhp(await res.text(), 'rejudge rjcid pid');
      key = await postKey(ctx, '/admin/rejudge.php');
      res = await postForm(ctx, '/admin/rejudge.php', { postkey: key, do: 'do', rjcid: '0' });
      checkNoPhp(await res.text(), 'rejudge rjcid zero');

      // ---- ajax.php ----
      res = await postForm(ctx, '/admin/ajax.php', { m: 'problem_set_source', pid: '1000', ns: 'tag1 tag1 tag2' });
      checkNoPhp(await res.text(), 'ajax set_source');
      expect(query("SELECT source FROM problem WHERE problem_id=1000")).toBe('tag1 tag2');
      res = await postForm(ctx, '/admin/ajax.php', { m: 'problem_add_source', pid: '1000', ns: 'extra tag1' });
      checkNoPhp(await res.text(), 'ajax add_source');
      expect(query("SELECT source FROM problem WHERE problem_id=1000")).toBe('extra tag1 tag2');
      res = await postForm(ctx, '/admin/ajax.php', { m: 'problem_update_time', pid: '1000', t: '1' });
      checkNoPhp(await res.text(), 'ajax update_time');
      res = await postForm(ctx, '/admin/ajax.php', { m: 'problem_get_title', pid: '1000' });
      checkNoPhp(await res.text(), 'ajax get_title');
      res = await postForm(ctx, '/admin/ajax.php', { m: 'user_update_nick', user_id: 'user2', nick: '新昵称' });
      checkNoPhp(await res.text(), 'ajax update_nick');
      expect(query("SELECT nick FROM users WHERE user_id='user2'")).toBe('新昵称');

      res = await postForm(ctx, '/admin/ajax.php', { m: 'user_update_email', user_id: 'user2', email: 'user2@localhost' });
      checkNoPhp(await res.text(), 'ajax user email');
      res = await postForm(ctx, '/admin/ajax.php', { m: 'user_update_expiry_date', user_id: 'user2', expiry_date: '2099-01-01' });
      checkNoPhp(await res.text(), 'ajax user expiry');
      res = await postForm(ctx, '/admin/ajax.php', { m: 'user_update_school', user_id: 'user2', school: 'HUSTOJ' });
      checkNoPhp(await res.text(), 'ajax user school');
      res = await postForm(ctx, '/admin/ajax.php', { m: 'user_update_group_name', user_id: 'user2', group_name: 'B' });
      checkNoPhp(await res.text(), 'ajax user group');
      res = await postForm(ctx, '/admin/ajax.php', { m: 'user_update_parent_phone', user_id: 'user2', parent_phone: '' });
      checkNoPhp(await res.text(), 'ajax user phone');
      res = await postForm(ctx, '/admin/ajax.php', { m: 'user_update_coin_bonus', user_id: 'user2', coin_bonus: '0' });
      checkNoPhp(await res.text(), 'ajax user coin_bonus');
      res = await postForm(ctx, '/admin/ajax.php', { m: 'problem_update_coin', problem_id: '1000', coin: '1' });
      checkNoPhp(await res.text(), 'ajax problem coin');
      res = await postForm(ctx, '/admin/ajax.php', { m: 'user_update_coin_spent', user_id: 'user2', coin_spent: '0' });
      checkNoPhp(await res.text(), 'ajax user coin_spent');
      res = await postForm(ctx, '/admin/ajax.php', { m: 'news_update_importance', news_id: '1000', importance: '0' });
      checkNoPhp(await res.text(), 'ajax news importance');
      res = await postForm(ctx, '/admin/ajax.php', { m: 'problem_update_time_limit', problem_id: '1000', time_limit: '1' });
      checkNoPhp(await res.text(), 'ajax problem time_limit');
      res = await postForm(ctx, '/admin/ajax.php', { m: 'problem_update_memory_limit', problem_id: '1000', memory_limit: '128' });
      checkNoPhp(await res.text(), 'ajax problem memory_limit');
      res = await postForm(ctx, '/admin/ajax.php', { m: 'get_user_list_of_contest', contest_id: '1000' });
      checkNoPhp(await res.text(), 'ajax contest users');
      res = await postForm(ctx, '/admin/ajax.php', { m: 'unknown_mode' });
      checkNoPhp(await res.text(), 'ajax unknown');
      res = await ctx.post('/admin/ajax.php', { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, data: 'x=1' });
      checkNoPhp(await res.text(), 'ajax no m');

      // permission denied path (teacher lacks news write permission for user_update_nick? teacher has problem_editor)
      const tctx = await adminCtx(playwright, 'teacher');
      res = await postForm(tctx, '/admin/ajax.php', { m: 'user_update_nick', user_id: 'user2', nick: 'hacked' });
      checkNoPhp(await res.text(), 'ajax teacher denied');
      expect(await res.text()).toBe('');
      res = await postForm(tctx, '/admin/ajax.php', { m: 'problem_set_source', pid: '1000', ns: '教师标签' });
      checkNoPhp(await res.text(), 'ajax teacher source');
      await tctx.dispose();
    } finally {
      // restore mutated seed data
      exec("UPDATE problem SET source='入门' WHERE problem_id=1000");
      exec("UPDATE problem SET time_limit=1.000, memory_limit=128, coin=1 WHERE problem_id=1000");
      exec("UPDATE users SET nick='用户二' WHERE user_id='user2'");
      exec("DELETE FROM news WHERE news_id=1000 AND title<>'分组题目列表'");
      // restore solutions pass_rate/result via snapshot rows
      const rows = snapshot.split('\n');
      for (const line of rows) {
        const [sid, result, pr] = line.split('\t');
        if (sid) exec(`UPDATE solution SET result=${result}, pass_rate=${pr} WHERE solution_id=${sid}`);
      }
      const prows = snapProblem.split('\n');
      for (const line of prows) {
        const [pid, acc] = line.split('\t');
        if (pid) exec(`UPDATE problem SET accepted=${acc} WHERE problem_id=${pid}`);
      }
      exec("UPDATE users SET nick='用户二', email='user2@localhost', school='HUSTOJ', group_name='B', parent_phone='', coin_bonus=0, coin_spent=0 WHERE user_id='user2'");
      void snapUser2;
      void snapSource1000;
      await ctx.dispose();
    }
  });

  test('source_give, setmsg and backup actions', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    // source_give
    let key = await postKey(ctx, '/admin/source_give.php');
    let res = await postForm(ctx, '/admin/source_give.php', {
      postkey: key,
      do: 'do',
      from: 'nobody1',
      to: 'nobody2',
      start: '1000',
      end: '1000',
    });
    let body = await res.text();
    checkNoPhp(body, 'source_give');
    expect(body).toContain('source file given');

    // setmsg
    const msgFile = path.join(WEB_ROOT, 'admin', 'msg');
    const msgPath = path.join(msgFile, '127.0.0.1.txt');
    if (fs.existsSync(msgPath)) fs.unlinkSync(msgPath);
    key = await postKey(ctx, '/admin/setmsg.php');
    res = await postForm(ctx, '/admin/setmsg.php', { postkey: key, do: 'do', msg: '<p>E2E公告</p>' });
    body = await res.text();
    checkNoPhp(body, 'setmsg');
    expect(body).toContain('Message Updated');
    expect(res.status()).toBe(200);
    if (fs.existsSync(msgPath)) fs.unlinkSync(msgPath);

    // backup (no postkey required)
    res = await ctx.post('/admin/backup.php', {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      data: 'do=1',
      timeout: 120000,
      failOnStatusCode: false,
    });
    body = await res.text();
    checkNoPhp(body, 'backup');
    expect(res.status()).toBe(200);
    expect(body.length).toBeGreaterThan(0);
    await ctx.dispose();
  });
});
