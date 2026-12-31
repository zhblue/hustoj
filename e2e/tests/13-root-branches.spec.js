// Root page branch coverage: ranking/statistics/status/problemstatus template matrix,
// userinfo/ranklist/problemset/problem, source/ce/rein pages, printer/user_set_ip/suspect,
// discuss/thread/post flows and download.php.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { storageFor, assertNoPhpError, TEMPLATES } = require('../helpers/common');
const { resetDatabase, query, exec } = require('../helpers/db');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const SKPRE = require('crypto').createHash('md5').update(new URL(BASE_URL).host + 'HUSTOJ').digest('hex');
const DATA_ROOT = process.env.OJ_DATA_DIR || 'C:/home/judge/data';

async function newCtx(playwright, user) {
  return playwright.request.newContext({
    baseURL: BASE_URL,
    ignoreHTTPSErrors: true,
    extraHTTPHeaders: { Referer: `${BASE_URL}/` },
    ...(user ? { storageState: storageFor(user) } : {}),
  });
}
function checkNoPhp(body, label) {
  assertNoPhpError(body, label);
}
function withTpl(url, tpl) {
  return url + (url.includes('?') ? '&' : '?') + 'tp=' + tpl;
}
async function hitAll(ctx, url, opts = {}) {
  const tpls = opts.templates || TEMPLATES;
  for (const tpl of tpls) {
    const target = withTpl(url, tpl);
    const r = await ctx.get(target, { failOnStatusCode: false, ...(opts.headers ? { headers: opts.headers } : {}) });
    const b = await r.text();
    checkNoPhp(b, `${opts.label || ''} ${target}`);
    expect(r.status(), `status ${target}`).toBeLessThan(500);
  }
}
function sidOf(ctx) {
  return ctx.storageState().then((st) => (st.cookies || []).find((x) => x.name === 'PHPSESSID')).then((c) => (c ? c.value : null));
}
function readSession(sid) {
  return fs.readFileSync(path.join(os.tmpdir(), 'sess_' + sid), 'utf8');
}

let createdContests = [1095, 1096];
let maxTopic = 0;
let maxReply = 0;
let maxPrinter = 0;

test.describe('root page branches', () => {
  test.beforeAll(() => {
    resetDatabase();
    maxTopic = parseInt(query('SELECT COALESCE(MAX(tid),0) FROM topic'), 10);
    maxReply = parseInt(query('SELECT COALESCE(MAX(rid),0) FROM reply'), 10);
    maxPrinter = parseInt(query('SELECT COALESCE(MAX(printer_id),0) FROM printer'), 10);
    // (noip / locked contests are created per-test so other pages are unaffected)
  });

  test.afterAll(() => {
    for (const cid of createdContests) {
      exec(`DELETE FROM contest WHERE contest_id=${cid}`);
      exec(`DELETE FROM contest_problem WHERE contest_id=${cid}`);
    }
    exec(`DELETE FROM topic WHERE tid > ${maxTopic}`);
    exec(`DELETE FROM reply WHERE rid > ${maxReply} OR topic_id > ${maxTopic}`);
    exec(`DELETE FROM printer WHERE printer_id > ${maxPrinter}`);
    exec("DELETE FROM loginlog WHERE password LIKE 'set ip by %'");
    exec("DELETE FROM solution WHERE solution_id > (SELECT * FROM (SELECT MAX(solution_id) FROM solution) x)");
  });

  test('contest ranking, statistics, status and problemstatus template matrix', async ({ playwright }) => {
    const guest = await newCtx(playwright);
    const user = await newCtx(playwright, 'testuser');
    const admin = await newCtx(playwright, 'admin');

    // noip-title contest and contest_type=20 locked contest for warning branches
    exec(`INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id) VALUES
      (1095,'noip e2e rank',DATE_SUB(NOW(),INTERVAL 1 HOUR),DATE_ADD(NOW(),INTERVAL 1 HOUR),'N','d',0,0,'',0,'','admin'),
      (1096,'type20 rank',DATE_SUB(NOW(),INTERVAL 1 HOUR),DATE_ADD(NOW(),INTERVAL 1 HOUR),'N','d',0,0,'',20,'','admin')`);
    exec("INSERT INTO contest_problem (problem_id,contest_id,title,num,c_accepted,c_submit) VALUES (2000,1095,'p',0,0,0),(2000,1096,'p',0,0,0)");

    // ---- guest ----
    for (const u of [
      '/contestrank.php?cid=1000',
      '/contestrank.php?cid=1001',
      '/contestrank.php?cid=1002',
      '/contestrank.php?cid=99999',
      '/contestrank.php?cid=1000&down=1',
      '/contestrank.php?cid=1000&user_id=testuser',
      '/contestrank.php?cid=1095',
      '/contestrank.php?cid=1096',
      '/contestrank-oi.php?cid=1000',
      '/contestrank-oi.php?cid=1001',
      '/contestrank-oi.php?cid=1002',
      '/contestrank-oi.php?cid=99999',
      '/conteststatistics.php?cid=1000',
      '/conteststatistics.php?cid=1001',
      '/conteststatistics.php?cid=1002',
      '/conteststatistics.php?cid=99999',
      '/conteststatistics.php?cid=1095',
      '/conteststatistics.php?cid=1096',
      '/status.php?cid=1000',
      '/status.php?cid=1001',
      '/status.php?user_id=testuser',
      '/problemstatus.php?id=1000',
      '/problemstatus.php?id=1001&page=1',
    ]) {
      await hitAll(guest, u, { label: 'guest' });
    }

    // ---- logged-in user ----
    for (const u of [
      '/contestrank.php?cid=1000&user_id=testuser',
      '/contestrank.php?cid=1003',
      '/contestrank-oi.php?cid=1003',
      '/conteststatistics.php?cid=1003',
      '/status.php?cid=1000&user_id=testuser',
      '/status.php?cid=1001&user_id=testuser',
      '/problemstatus.php?id=1000',
    ]) {
      await hitAll(user, u, { label: 'user' });
    }

    // ---- admin sees noip / locked contests ----
    for (const u of ['/contestrank.php?cid=1095', '/contestrank.php?cid=1096', '/conteststatistics.php?cid=1095']) {
      await hitAll(admin, u, { label: 'admin' });
    }

    // no cid fatal-ish messages (single template)
    let r = await guest.get('/contestrank.php');
    checkNoPhp(await r.text(), 'contestrank no cid');
    r = await guest.get('/conteststatistics.php');
    checkNoPhp(await r.text(), 'conteststatistics no cid');
    r = await guest.get('/contestrank-oi.php');
    checkNoPhp(await r.text(), 'contestrank-oi no cid');

    exec('DELETE FROM contest WHERE contest_id IN (1095,1096)');
    exec('DELETE FROM contest_problem WHERE contest_id IN (1095,1096)');

    await guest.dispose();
    await user.dispose();
    await admin.dispose();
  });

  test('userinfo, ranklist, problemset, problem and modifypage template matrix', async ({ playwright }) => {
    const guest = await newCtx(playwright);
    const user = await newCtx(playwright, 'testuser');

    for (const u of [
      '/userinfo.php?user=testuser',
      '/userinfo.php?user=admin',
      '/userinfo.php?user=teacher',
      '/userinfo.php?user=nosuchuser',
      '/userinfo.php?user=bad!name',
      '/ranklist.php',
      '/ranklist.php?scope=d',
      '/ranklist.php?scope=w&prefix=test',
      '/ranklist.php?scope=m&group_name=B',
      '/ranklist.php?scope=bad&start=0',
      '/ranklist.php?pre=1',
      '/problemset.php',
      '/problemset.php?page=1',
      '/problemset.php?search=Problem',
      '/problemset.php?list=1000,1001',
      '/problemset.php?cid=1000',
      '/problem.php?id=1000',
      '/problem.php?id=1000&cid=1000',
      '/problem.php?cid=1000&pid=0',
      '/problem.php?cid=1000&pid=99',
      '/problem.php?id=1002',
      '/problem.php?id=99999',
      '/problem.php?id=1003',
      '/problem.php?id=1004',
      '/problem.php?cid=1003&pid=0',
      '/problem.php?cid=1005&pid=0',
    ]) {
      await hitAll(guest, u, { label: 'guest' });
    }
    for (const u of [
      '/problem.php?cid=1003&pid=0',
      '/problem.php?id=1000',
      '/problemset.php?page=1',
      '/modifypage.php',
      '/problemset.php?search=test',
    ]) {
      await hitAll(user, u, { label: 'user' });
    }
    // guest modifypage
    let r = await guest.get('/modifypage.php');
    checkNoPhp(await r.text(), 'modifypage guest');

    await guest.dispose();
    await user.dispose();
  });

  test('showsource, ceinfo and reinfo templates and permission branches', async ({ playwright }) => {
    const guest = await newCtx(playwright);
    const user = await newCtx(playwright, 'testuser');
    const admin = await newCtx(playwright, 'admin');
    const teacher = await newCtx(playwright, 'teacher');

    // user's own + others
    for (const u of ['/showsource.php?id=1', '/showsource.php?id=5', '/showsource.php?id=10', '/showsource.php?id=2', '/showsource.php', '/showsource.php?id=99999']) {
      await hitAll(user, u, { label: 'user showsource' });
    }
    for (const u of ['/showsource2.php?id=1', '/showsource2.php?id=10', '/showsource2.php?id=2', '/showsource2.php']) {
      await hitAll(user, u, { label: 'user showsource2', templates: TEMPLATES.filter((t) => t !== 'bshark') });
    }
    // ceinfo/reinfo
    for (const u of ['/ceinfo.php?sid=1', '/ceinfo.php?sid=4', '/ceinfo.php?sid=12', '/ceinfo.php?sid=2', '/ceinfo.php', '/ceinfo.php?sid=99999']) {
      const r = await user.get(withTpl(u, 'syzoj'), { failOnStatusCode: false });
      checkNoPhp(await r.text(), `user ceinfo ${u}`);
      expect(r.status()).toBeLessThan(500);
    }
    for (const u of ['/reinfo.php?sid=4', '/reinfo.php?sid=11', '/reinfo.php?sid=2', '/reinfo.php', '/reinfo.php?sid=99999']) {
      const r = await user.get(withTpl(u, 'syzoj'), { failOnStatusCode: false });
      checkNoPhp(await r.text(), `user reinfo ${u}`);
      expect(r.status()).toBeLessThan(500);
    }
    // guest
    for (const u of ['/showsource.php?id=1', '/showsource2.php?id=1', '/ceinfo.php?sid=1', '/reinfo.php?sid=1']) {
      const r = await guest.get(u, { failOnStatusCode: false });
      checkNoPhp(await r.text(), `guest ${u}`);
      expect(r.status()).toBeLessThan(500);
    }
    // admin / source_browser across templates
    for (const u of ['/showsource.php?id=3', '/showsource.php?id=1', '/reinfo.php?sid=3', '/reinfo.php?sid=2', '/ceinfo.php?sid=3']) {
      await hitAll(admin, u, { label: 'admin' });
    }
    for (const u of ['/showsource.php?id=1', '/showsource.php?id=3', '/ceinfo.php?sid=3', '/reinfo.php?sid=2', '/reinfo.php?sid=4', '/status.php?user_id=testuser']) {
      await hitAll(teacher, u, { label: 'teacher', templates: u.startsWith('/reinfo') || u.startsWith('/ceinfo') ? ['syzoj', 'bs3'] : TEMPLATES });
    }

    await guest.dispose();
    await user.dispose();
    await admin.dispose();
    await teacher.dispose();
  });

  test('printer, user_set_ip and suspect_list flows', async ({ playwright }) => {
    const guest = await newCtx(playwright);
    const user = await newCtx(playwright, 'testuser');
    const admin = await newCtx(playwright, 'admin');
    const teacher = await newCtx(playwright, 'teacher');
    const user2 = await newCtx(playwright, 'user2');

    // printer: guest denied; ordinary user gets add form; admin gets list
    let r = await guest.get('/printer.php');
    checkNoPhp(await r.text(), 'printer guest');
    r = await user.get('/printer.php');
    let b = await r.text();
    checkNoPhp(b, 'printer add form');
    for (const tpl of TEMPLATES.filter((t) => t !== 'bshark')) {
      r = await user.get(withTpl('/printer.php', tpl));
      checkNoPhp(await r.text(), `printer add ${tpl}`);
    }
    // submit print request with postkey
    r = await user.get('/printer.php');
    b = await r.text();
    let key = (b.match(/name="postkey" value="([^"]+)"/) || [])[1];
    if (!key) {
      // fetch postkey from session file
      const sid = await sidOf(user);
      key = (readSession(sid).match(new RegExp(SKPRE + '_postkey\\|s:10:"([^"]+)"')) || [])[1];
    }
    r = await user.post('/printer.php', { form: { content: 'print me', postkey: key }, maxRedirects: 0 });
    b = await r.text();
    checkNoPhp(b, 'printer submit');
    expect(parseInt(query("SELECT COUNT(*) FROM printer WHERE content='print me'"), 10)).toBe(1);

    // admin printer list + mark done + clean
    for (const tpl of TEMPLATES.filter((t) => t !== 'bshark')) {
      r = await admin.get(withTpl('/printer.php?id=1', tpl));
      checkNoPhp(await r.text(), `printer list ${tpl}`);
    }
    r = await admin.get('/printer.php?id=2');
    checkNoPhp(await r.text(), 'printer done');
    r = await admin.get('/printer.php');
    b = await r.text();
    key = (b.match(/name="postkey" value="([^"]+)"/) || [])[1];
    r = await admin.post('/printer.php', { form: { clean: '1', postkey: key }, maxRedirects: 0 });
    checkNoPhp(await r.text(), 'printer clean');

    // user_set_ip: guest/private/future/valid
    for (const tpl of TEMPLATES.filter((t) => t !== 'sweet')) {
      r = await guest.get(withTpl('/user_set_ip.php?cid=1002', tpl));
      checkNoPhp(await r.text(), `user_set_ip future ${tpl}`);
    }
    r = await guest.get('/user_set_ip.php?cid=1003');
    checkNoPhp(await r.text(), 'user_set_ip private guest');
    r = await guest.get('/user_set_ip.php?cid=1000');
    checkNoPhp(await r.text(), 'user_set_ip guest');
    r = await admin.get('/user_set_ip.php?cid=1000');
    checkNoPhp(await r.text(), 'user_set_ip admin');
    r = await admin.post('/user_set_ip.php?cid=1000', { form: { do: '1', user_id: 'testuser', ip: '10.1.2.3' }, maxRedirects: 0 });
    b = await r.text();
    checkNoPhp(b, 'user_set_ip post');
    expect(b).toContain('Login IP Changed to 10.1.2.3');
    expect(parseInt(query("SELECT COUNT(*) FROM loginlog WHERE password='set ip by admin' AND ip='10.1.2.3'"), 10)).toBe(1);
    r = await teacher.post('/user_set_ip.php?cid=1000', { form: { do: '1', user_id: 'testuser', ip: '10.1.2.4' }, maxRedirects: 0 });
    checkNoPhp(await r.text(), 'user_set_ip teacher');
    r = await user2.post('/user_set_ip.php?cid=1000', { form: { do: '1', user_id: 'testuser', ip: '10.1.2.5' }, maxRedirects: 0 });
    checkNoPhp(await r.text(), 'user_set_ip user denied');
    r = await admin.get('/user_set_ip.php?cid=99999');
    checkNoPhp(await r.text(), 'user_set_ip missing contest');

    // suspect_list: admin allowed, others errored
    for (const tpl of TEMPLATES.filter((t) => t !== 'sweet')) {
      r = await admin.get(withTpl('/suspect_list.php?cid=1000', tpl));
      checkNoPhp(await r.text(), `suspect ${tpl}`);
    }
    r = await guest.get('/suspect_list.php?cid=1000');
    checkNoPhp(await r.text(), 'suspect guest');
    r = await teacher.get('/suspect_list.php?cid=1000');
    checkNoPhp(await r.text(), 'suspect teacher');
    r = await admin.get('/suspect_list.php?cid=1003');
    checkNoPhp(await r.text(), 'suspect private');
    r = await admin.get('/suspect_list.php');
    checkNoPhp(await r.text(), 'suspect no cid');

    // restore last login IP so the 1-IP limit does not auto-logout testuser in later tests
    exec("DELETE FROM loginlog WHERE password LIKE 'set ip by %'");

    await guest.dispose();
    await user.dispose();
    await admin.dispose();
    await teacher.dispose();
    await user2.dispose();
  });

  test('discuss, thread, post and download flows', async ({ playwright }) => {
    const guest = await newCtx(playwright);
    const user = await newCtx(playwright, 'testuser');
    const admin = await newCtx(playwright, 'admin');

    // discuss pages
    for (const u of ['/discuss.php', '/discuss.php?cid=1000', '/discuss.php?pid=1000', '/discuss.php?cid=1000&pid=2000', '/discuss.php?pid=99999']) {
      let r = await guest.get(u);
      checkNoPhp(await r.text(), `discuss guest ${u}`);
      r = await user.get(u);
      checkNoPhp(await r.text(), `discuss user ${u}`);
    }
    // thread pages
    for (const u of ['/thread.php?tid=1', '/thread.php?tid=2&cid=1000', '/thread.php?tid=4&pid=1000', '/thread.php?tid=3', '/thread.php?tid=99999']) {
      let r = await admin.get(u, { failOnStatusCode: false });
      checkNoPhp(await r.text(), `thread admin ${u}`);
      expect(r.status()).toBeLessThan(500);
    }

    // post: guest denied, logged in new topic + reply + error branches
    let r = await guest.post('/post.php', { form: { action: 'new', title: 'guest topic', content: 'x' }, maxRedirects: 0 });
    checkNoPhp(await r.text(), 'post guest');
    r = await user.get('/post.php');
    checkNoPhp(await r.text(), 'post get');
    r = await user.post('/post.php', { form: { action: 'new', title: '', content: '' }, maxRedirects: 0 });
    checkNoPhp(await r.text(), 'post empty');
    r = await user.post('/post.php', { form: { action: 'new', title: 'E2E topic', content: 'topic body', pid: '1000' }, maxRedirects: 0 });
    let b = await r.text();
    checkNoPhp(b, 'post new topic');
    const newTid = parseInt(query("SELECT tid FROM topic WHERE title='E2E topic' ORDER BY tid DESC LIMIT 1"), 10);
    expect(newTid).toBeGreaterThan(maxTopic);
    // reply to it
    r = await user.post('/post.php', { form: { action: 'reply', tid: String(newTid), content: 'first reply' }, maxRedirects: 0 });
    checkNoPhp(await r.text(), 'post reply');
    // creating a topic also inserts its first reply (post.php falls through to the reply branch)
    expect(parseInt(query(`SELECT COUNT(*) FROM reply WHERE topic_id=${newTid}`), 10)).toBe(2);
    // reply errors: missing content, missing topic
    r = await user.post('/post.php', { form: { action: 'reply', tid: String(newTid), content: '' }, maxRedirects: 0 });
    b = await r.text();
    checkNoPhp(b, 'post reply empty');
    r = await user.post('/post.php', { form: { action: 'reply', tid: '999999', content: 'x' }, maxRedirects: 0 });
    b = await r.text();
    checkNoPhp(b, 'post reply missing topic');
    // new topic in contest with numeric string pid mapping
    r = await user.post('/post.php?cid=1000', { form: { action: 'new', title: 'E2E contest topic', content: 'c', pid: '0' }, maxRedirects: 0 });
    checkNoPhp(await r.text(), 'post contest topic');
    r = await user.post('/post.php', { form: { action: 'new', title: 'E2E reply-tid', content: 'c' }, maxRedirects: 0 });
    checkNoPhp(await r.text(), 'post no action');
    // too long title/content
    r = await user.post('/post.php', { form: { action: 'new', title: 'x'.repeat(61), content: 'y' }, maxRedirects: 0 });
    checkNoPhp(await r.text(), 'post long title');
    r = await user.post('/post.php', { form: { action: 'new', title: 'ok title', content: 'y'.repeat(5001) }, maxRedirects: 0 });
    checkNoPhp(await r.text(), 'post long content');

    // download: sample.zip for temp problem and solution data zip
    const dir2000 = path.join(DATA_ROOT, '2000');
    const had2000 = fs.existsSync(dir2000);
    fs.mkdirSync(dir2000, { recursive: true });
    const pIn = path.join(dir2000, '1.in');
    const pOut = path.join(dir2000, '1.out');
    const hadIn = fs.existsSync(pIn);
    const hadOut = fs.existsSync(pOut);
    if (!hadIn) fs.writeFileSync(pIn, '1 2\n');
    if (!hadOut) fs.writeFileSync(pOut, '3\n');
    const pid = 9502;
    exec(`INSERT INTO problem (problem_id,title,description,input,output,sample_input,sample_output,spj,hint,source,in_date,time_limit,memory_limit,defunct,accepted,submit,solved,coin) VALUES (${pid},'E2E Download','d','i','o','1','1',0,'','e2e','2026-01-01 00:00:00',1,128,'N',0,0,0,1)`);
    const dir = path.join(DATA_ROOT, String(pid));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'sample.zip'), Buffer.from([0x50, 0x4b, 0x05, 0x06, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]));
    fs.writeFileSync(path.join(dir, '1.in'), '1 2\n');
    fs.writeFileSync(path.join(dir, '1.out'), '3\n');

    r = await user.get(`/download.php?id=${pid}`, { failOnStatusCode: false });
    expect(r.status(), 'download sample zip').toBe(200);
    expect(r.headers()['content-type'] || '').toContain('zip');
    r = await user.get('/download.php?id=99999');
    b = await r.text();
    checkNoPhp(b, 'download no problem');
    expect(b).toContain('No such problem');
    // solution test data download
    r = await user.get(`/download.php?sid=5&name=1`, { failOnStatusCode: false });
    expect(r.status(), 'download solution data').toBe(200);
    expect(r.headers()['content-type'] || '').toContain('zip');
    r = await user.get('/download.php?sid=5&name=bad/name');
    b = await r.text();
    checkNoPhp(b, 'download bad name');
    r = await user.get('/download.php?sid=2&name=1');
    b = await r.text();
    checkNoPhp(b, 'download other user');
    r = await admin.get('/download.php?sid=2&name=1', { failOnStatusCode: false });
    expect(r.status(), 'download admin other').toBe(200);
    r = await user.get('/download.php');
    b = await r.text();
    checkNoPhp(b, 'download invalid');
    // guest denied
    r = await guest.get('/download.php?sid=5&name=1');
    b = await r.text();
    checkNoPhp(b, 'download guest');
    r = await guest.get('/download.php?id=1000');
    b = await r.text();
    checkNoPhp(b, 'download sample guest');

    fs.rmSync(dir, { recursive: true, force: true });
    exec(`DELETE FROM problem WHERE problem_id=${pid}`);
    if (!hadIn) try { fs.rmSync(pIn, { force: true }); } catch (e) {}
    if (!hadOut) try { fs.rmSync(pOut, { force: true }); } catch (e) {}
    if (!had2000) try { fs.rmSync(dir2000, { recursive: true, force: true }); } catch (e) {}

    await guest.dispose();
    await user.dispose();
    await admin.dispose();
  });
});
