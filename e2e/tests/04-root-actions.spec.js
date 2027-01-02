// Root-level functional flows: auth, profile, submit, ajax, mail, discuss, downloads, printer/balloon/share.
const { test, expect } = require('@playwright/test');
const { storageFor, assertNoPhpError, TEMPLATES } = require('../helpers/common');
const { resetDatabase, query, exec } = require('../helpers/db');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const fs = require('fs');
const os = require('os');
const path = require('path');
const SKPRE = require('crypto').createHash('md5').update(new URL(BASE_URL).host + 'HUSTOJ').digest('hex');

// lostpassword.php 把随机 token 存进会话而不回显；测试端直接读 PHP 会话文件取出 token。
async function sessionLostKey(ctx) {
  const state = await ctx.storageState();
  const cookie = (state.cookies || []).find((c) => c.name === 'PHPSESSID');
  if (!cookie) throw new Error('PHPSESSID cookie not found');
  const file = path.join(os.tmpdir(), 'sess_' + cookie.value);
  const txt = fs.readFileSync(file, 'utf8');
  const m = txt.match(new RegExp(SKPRE + '_lost_key\\|s:\\d+:"([^"]+)"'));
  if (!m) throw new Error('lost_key not in session file: ' + txt.slice(0, 200));
  return m[1];
}

async function newCtx(playwright, user) {
  const opts = {
    baseURL: BASE_URL,
    ignoreHTTPSErrors: true,
    extraHTTPHeaders: { Referer: `${BASE_URL}/` },
  };
  if (user) opts.storageState = storageFor(user);
  return playwright.request.newContext(opts);
}

function checkNoPhp(body, label) {
  assertNoPhpError(body, label);
}

async function postKey(ctx, url) {
  const res = await ctx.get(url, { failOnStatusCode: false });
  const html = await res.text();
  const m = html.match(/name=["']?postkey["']?\s+value=["']?([A-Za-z0-9]+)/i);
  if (!m) throw new Error(`postkey not found on ${url} (status ${res.status()})`);
  return m[1];
}

test.describe('root functional flows', () => {
  test.beforeAll(() => resetDatabase());

  test('guest utility endpoints respond without PHP errors', async ({ playwright }) => {
    const ctx = await newCtx(playwright);
    const urls = [
      '/fancy.php',
      '/lip.php',
      '/404.php',
      '/setlang.php?lang=en',
      '/setlang.php?lang=bad',
      '/setlang.php',
      '/active.php?code=abc',
      '/bbs.php',
      '/bbs.php?pid=1000',
      '/contest-header.php',
      '/remote.php',
      '/vcode.php',
      '/export_ac_code.php',
      '/export_contest_code.php?cid=1000',
      '/download.php?id=1000',
      '/download.php?id=99999',
      '/download.php?sid=1&name=1',
      '/sharecodepage.php?sid=1',
      '/sharecodelist.php',
    ];
    for (const u of urls) {
      const res = await ctx.get(u, { failOnStatusCode: false, maxRedirects: 0 });
      const body = await res.text();
      checkNoPhp(body, `guest ${u}`);
    }
    await ctx.dispose();
  });

  test('login, session, logout and admin login branches', async ({ playwright }) => {
    const ctx = await newCtx(playwright);
    // 登录失败限流按 IP 统计；失败请求使用独立 IP，避免触发当前 IP 的验证码升级而影响后续正确登录
    const failIp = '10.77.77.88';
    const failHeaders = { 'X-Forwarded-For': failIp };
    exec(`DELETE FROM loginlog WHERE ip='${failIp}';`);
    // failed login
    let res = await ctx.post('/login.php', {
      headers: failHeaders,
      form: { user_id: 'testuser', password: require('crypto').createHash('md5').update('wrong-pass').digest('hex'), submit: '1' },
    });
    let body = await res.text();
    checkNoPhp(body, 'login wrong');
    // repeated failures hit the fail limit (user2 is disposable)
    for (let i = 0; i < 6; i++) {
      res = await ctx.post('/login.php', {
        headers: failHeaders,
        form: { user_id: 'user2', password: require('crypto').createHash('md5').update('bad' + i).digest('hex'), submit: '1' },
      });
      body = await res.text();
      checkNoPhp(body, `login fail ${i}`);
    }
    // correct login in same context
    res = await ctx.post('/login.php', {
      form: { user_id: 'testuser', password: require('crypto').createHash('md5').update('root123').digest('hex'), submit: '1' },
      maxRedirects: 0,
    });
    body = await res.text();
    checkNoPhp(body, 'login ok');
    res = await ctx.get('/session.php');
    checkNoPhp(await res.text(), 'session.php');
    res = await ctx.get('/refresh-privilege.php');
    checkNoPhp(await res.text(), 'refresh-privilege');
    res = await ctx.get('/logout.php');
    checkNoPhp(await res.text(), 'logout.php');
    res = await ctx.get('/session.php');
    checkNoPhp(await res.text(), 'session guest');
    exec(`DELETE FROM loginlog WHERE ip='${failIp}';`);
    await ctx.dispose();
  });

  test('registration validation, success and activation', async ({ playwright }) => {
    const ctx = await newCtx(playwright);
    const md5 = (s) => require('crypto').createHash('md5').update(s).digest('hex');
    const base = { user_id: 'e2euser', email: 'e2e@example.com', school: 'HUSTOJ', nick: 'E2E', password: 'root123', rptpassword: 'root123', submit: '1' };
    // validation failures
    const cases = [
      { ...base, password: 'root123', rptpassword: 'diff', user_id: 'e2euser1' },
      { ...base, password: '123', rptpassword: '123', user_id: 'e2euser2' },
      { ...base, email: '', user_id: 'e2euser3' },
      { ...base, email: 'bad-email', user_id: 'e2euser4' },
      { ...base, user_id: 'ab' },
      { ...base, user_id: 'bad user name' },
      { ...base, user_id: 'admin' },
      { ...base, nick: 'x'.repeat(25), user_id: 'e2euser5' },
      { ...base, school: 'x'.repeat(30), user_id: 'e2euser6' },
    ];
    for (const form of cases) {
      const res = await ctx.post('/register.php', { form, maxRedirects: 0 });
      checkNoPhp(await res.text(), `register ${form.user_id}`);
    }
    // success
    let res = await ctx.post('/register.php', { form: base, maxRedirects: 0 });
    let body = await res.text();
    checkNoPhp(body, 'register success');
    expect(res.status(), 'register status').toBe(302);
    const n = query("SELECT COUNT(*) FROM users WHERE user_id='e2euser'");
    expect(parseInt(n, 10)).toBe(1);
    // activation endpoint for legacy codes
    res = await ctx.get('/active.php?code=' + 'x'.repeat(18));
    checkNoPhp(await res.text(), 'active.php');
    // cleanup the created user
    exec("DELETE FROM users WHERE user_id='e2euser'");
    await ctx.dispose();
  });

  test('modify profile: wrong password, success and restore', async ({ playwright }) => {
    const ctx = await newCtx(playwright, 'testuser');
    const md5 = (s) => require('crypto').createHash('md5').update(s).digest('hex');
    // wrong old password
    let res = await ctx.post('/modify.php', {
      form: { email: 'test@localhost', school: 'HUSTOJ', nick: '测试用户', opassword: 'wrong', npassword: '', rptpassword: '' },
      maxRedirects: 0,
    });
    checkNoPhp(await res.text(), 'modify wrong old password');
    // success
    res = await ctx.post('/modify.php', {
      form: { email: 'test2@localhost', school: 'HUSTOJ2', nick: '测试用户改', opassword: 'root123', npassword: '', rptpassword: '' },
      maxRedirects: 0,
    });
    expect(res.status(), 'modify ok').toBe(302);
    checkNoPhp(await res.text(), 'modify ok');
    // restore original values and password hash
    exec("UPDATE users SET email='test@localhost', school='HUSTOJ', nick='测试用户', password='UuBmHH15CttiaD5DQChCyPm2cxY0NTZi' WHERE user_id='testuser'");
    exec("UPDATE solution SET nick='测试用户' WHERE user_id='testuser'");
    await ctx.dispose();
  });

  test('password recovery flow and lostpassword2 templates', async ({ playwright }) => {
    const ctx = await newCtx(playwright);
    // wrong password recovery validations
    let res = await ctx.post('/lostpassword.php', { form: { user_id: 'testuser', email: 'wrong@localhost' } });
    checkNoPhp(await res.text(), 'lostpassword mismatch');
    res = await ctx.post('/lostpassword.php', { form: { user_id: 'testuser', email: 'test@localhost' } });
    let html = await res.text();
    checkNoPhp(html, 'lostpassword success');
    const lostKey = await sessionLostKey(ctx);
    // render lostpassword2 for each template using same flow (token is reset each time)
    for (const tpl of TEMPLATES) {
      const r = await ctx.post('/lostpassword.php?tp=' + tpl, { form: { user_id: 'testuser', email: 'test@localhost' } });
      const b = await r.text();
      checkNoPhp(b, `lostpassword template ${tpl}`);
    }
    // wrong key -> error page
    res = await ctx.post('/lostpassword2.php', { form: { user_id: 'testuser', lost_key: 'wrong-key' } });
    checkNoPhp(await res.text(), 'lostpassword2 wrong key');
    // correct key: trigger flow again then read the fresh token from the session file
    res = await ctx.post('/lostpassword.php', { form: { user_id: 'testuser', email: 'test@localhost' } });
    html = await res.text();
    checkNoPhp(html, 'lostpassword reissue');
    const m2key = await sessionLostKey(ctx);
    res = await ctx.post('/lostpassword2.php', { form: { user_id: 'testuser', lost_key: m2key } });
    checkNoPhp(await res.text(), 'lostpassword2 ok');
    expect(lostKey.length).toBeGreaterThan(0);
    // restore password
    exec("UPDATE users SET password='UuBmHH15CttiaD5DQChCyPm2cxY0NTZi' WHERE user_id='testuser'");
    await ctx.dispose();
  });

  test('code submission flows (normal, contest, test-run, errors, cooldown)', async ({ playwright }) => {
    const userCtx = await newCtx(playwright, 'testuser');
    const user2 = await newCtx(playwright, 'user2');
    const adminCtx = await newCtx(playwright, 'admin');
    // normal submit
    let res = await userCtx.post('/submit.php', {
      form: { id: '1000', language: '1', source: '#include <stdio.h>\nint main(){return 0;}\n' },
      maxRedirects: 0,
    });
    checkNoPhp(await res.text(), 'submit normal');
    expect([200, 302]).toContain(res.status());
    // immediate second submit -> cooldown branch (ajax returns -1)
    res = await userCtx.post('/submit.php?ajax=1', {
      form: { id: '1000', language: '1', source: '#include <stdio.h>\nint main(){return 1;}\n' },
      maxRedirects: 0,
    });
    checkNoPhp(await res.text(), 'submit cooldown ajax');
    // contest submit (valid)
    res = await adminCtx.post('/submit.php', {
      form: { cid: '1000', pid: '0', language: '1', source: 'int main(){return 0;}' },
      maxRedirects: 0,
    });
    checkNoPhp(await res.text(), 'submit contest');
    // test run with custom input
    res = await user2.post('/submit.php', {
      form: { id: '-1000', language: '1', source: 'int main(){int a,b;scanf("%d%d",&a,&b);printf("%d",a+b);}', input_text: '1 2' },
      maxRedirects: 0,
    });
    checkNoPhp(await res.text(), 'submit test-run');
    // too short source
    res = await user2.post('/submit.php', { form: { id: '1000', language: '1', source: 'x' }, maxRedirects: 0 });
    checkNoPhp(await res.text(), 'submit too short');
    // missing problem
    res = await user2.post('/submit.php', { form: { id: '99999', language: '1', source: 'int main(){}' }, maxRedirects: 0 });
    checkNoPhp(await res.text(), 'submit missing problem');
    // private contest without invite
    res = await user2.post('/submit.php', { form: { cid: '1003', pid: '0', language: '1', source: 'int main(){}' }, maxRedirects: 0 });
    checkNoPhp(await res.text(), 'submit private contest denied');
    // language blocked in contest 1010
    res = await user2.post('/submit.php', { form: { cid: '1010', pid: '0', language: '0', source: 'int main(){}' }, maxRedirects: 0 });
    checkNoPhp(await res.text(), 'submit lang blocked');
    // successful contest submit for user2 (language 1 allowed)
    res = await user2.post('/submit.php', { form: { cid: '1010', pid: '0', language: '1', source: 'int main(){}' }, maxRedirects: 0 });
    checkNoPhp(await res.text(), 'submit contest 1010 allowed');
    // guest submit
    const guest = await newCtx(playwright);
    res = await guest.post('/submit.php', { form: { id: '1000', language: '1', source: 'int main(){}' }, maxRedirects: 0 });
    checkNoPhp(await res.text(), 'submit guest');
    await guest.dispose();
    await userCtx.dispose();
    await user2.dispose();
    await adminCtx.dispose();
  });

  test('ajax endpoints: status/problem/vcode', async ({ playwright }) => {
    const guest = await newCtx(playwright);
    const userCtx = await newCtx(playwright, 'testuser');
    const adminCtx = await newCtx(playwright, 'admin');
    for (const u of [
      '/status-ajax.php?solution_id=1',
      '/status-ajax.php?solution_id=1&t=json',
      '/status-ajax.php?solution_id=1&q=user_id',
      '/status-ajax.php?solution_id=99999',
      '/status-ajax.php',
      '/problem-ajax.php?pid=1000',
      '/problem-ajax.php?pid=1001',
      '/problem-ajax.php',
    ]) {
      const res = await guest.get(u);
      checkNoPhp(await res.text(), `guest ${u}`);
    }
    for (const u of [
      '/status-ajax.php?solution_id=4&t=json',
      '/status-ajax.php?solution_id=5',
      '/status-ajax.php?solution_id=5&tr=1',
      '/status-ajax.php?solution_id=7&tr=1',
      '/problem-ajax.php?pid=1000',
    ]) {
      const res = await userCtx.get(u);
      checkNoPhp(await res.text(), `user ${u}`);
    }
    const res = await adminCtx.get('/status-ajax.php?solution_id=2&t=json');
    checkNoPhp(await res.text(), 'admin status-ajax');
    const vres = await guest.get('/vcode.php');
    expect(vres.status()).toBe(200);
    await guest.dispose();
    await userCtx.dispose();
    await adminCtx.dispose();
  });

  test('downloads: sample zip and submission testdata', async ({ playwright }) => {
    const userCtx = await newCtx(playwright, 'testuser');
    const adminCtx = await newCtx(playwright, 'admin');
    let res = await userCtx.get('/download.php?id=1000');
    expect(res.status(), 'sample.zip').toBe(200);
    expect(res.headers()['content-type'] || '').toContain('zip');
    res = await userCtx.head('/download.php?id=1000');
    expect([200, 405]).toContain(res.status());
    res = await userCtx.get('/download.php?id=1002');
    checkNoPhp(await res.text(), 'download hidden/missing sample');
    res = await userCtx.get('/download.php?id=99999');
    checkNoPhp(await res.text(), 'download unknown sample');
    // testdata for own submission (solution 1 belongs to testuser, problem 1000)
    res = await userCtx.get('/download.php?sid=1&name=1');
    expect(res.status(), 'download testdata').toBe(200);
    res = await userCtx.get('/download.php?sid=1&name=../1');
    checkNoPhp(await res.text(), 'download bad name');
    res = await userCtx.get('/download.php?sid=2&name=1');
    checkNoPhp(await res.text(), 'download other user submission');
    res = await userCtx.get('/download.php?sid=99999&name=1');
    checkNoPhp(await res.text(), 'download unknown submission');
    res = await adminCtx.get('/download.php?sid=2&name=1');
    expect([200, 302]).toContain(res.status());
    checkNoPhp(await res.text(), 'admin download other submission');
    await userCtx.dispose();
    await adminCtx.dispose();
  });

  test('mail: send and view', async ({ playwright }) => {
    const adminCtx = await newCtx(playwright, 'admin');
    const userCtx = await newCtx(playwright, 'testuser');
    let res = await adminCtx.post('/mail.php', { form: { to_user: 'testuser', title: 'e2e mail', content: 'hello from admin' } });
    checkNoPhp(await res.text(), 'mail send admin->user');
    res = await userCtx.post('/mail.php', { form: { to_user: 'admin', title: 'e2e reply', content: 'reply from user' } });
    checkNoPhp(await res.text(), 'mail send user->admin');
    res = await userCtx.post('/mail.php', { form: { to_user: 'user2', title: 'blocked', content: 'should fail gracefully' } });
    checkNoPhp(await res.text(), 'mail send to non-reviewer');
    res = await userCtx.get('/mail.php?vid=1');
    checkNoPhp(await res.text(), 'mail view 1');
    res = await adminCtx.get('/mail.php?vid=2');
    checkNoPhp(await res.text(), 'mail view 2');
    res = await userCtx.get('/mail.php?vid=99999');
    checkNoPhp(await res.text(), 'mail view missing');
    await adminCtx.dispose();
    await userCtx.dispose();
  });

  test('discussion: new thread, reply, admin moderation', async ({ playwright }) => {
    const userCtx = await newCtx(playwright, 'testuser');
    const adminCtx = await newCtx(playwright, 'admin');
    // create new topic
    let res = await userCtx.post('/post.php?action=new', {
      form: { title: 'E2E讨论', content: '自动化测试发帖', cid: '0', pid: '0' },
      maxRedirects: 0,
    });
    checkNoPhp(await res.text(), 'post new topic');
    // reply to topic 1
    res = await userCtx.post('/post.php?action=reply', {
      form: { tid: '1', content: '自动化测试回复' },
      maxRedirects: 0,
    });
    checkNoPhp(await res.text(), 'post reply');
    expect([200, 302]).toContain(res.status());
    // validation failures
    for (const form of [
      { action: 'reply', tid: '1', content: 'x'.repeat(5001) },
      { action: 'reply', tid: '1', content: '太长了'.repeat(1), title: 'y'.repeat(61) },
      { action: 'reply', tid: '99999', content: 'missing topic' },
      { action: 'reply', tid: '1', content: '' },
    ]) {
      res = await userCtx.post('/post.php', { form, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'post validation');
    }
    // guest post denied
    const guest = await newCtx(playwright);
    res = await guest.post('/post.php?action=new', { form: { title: 't', content: 'c' } });
    checkNoPhp(await res.text(), 'post guest');
    await guest.dispose();
    // thread page + superthread + threadadmin operations as admin
    res = await adminCtx.get('/thread.php?tid=1');
    checkNoPhp(await res.text(), 'thread 1');
    res = await adminCtx.get('/superthread.php?tid=1');
    checkNoPhp(await res.text(), 'superthread 1');
    for (const u of [
      '/threadadmin.php?target=thread&tid=1&action=sticky&level=2',
      '/threadadmin.php?target=thread&tid=1&action=sticky&level=0',
      '/threadadmin.php?target=thread&tid=1&action=lock',
      '/threadadmin.php?target=thread&tid=1&action=resume',
      '/threadadmin.php?target=reply&tid=1&rid=1&action=disable',
      '/threadadmin.php?target=reply&tid=1&rid=1&action=resume',
    ]) {
      res = await adminCtx.get(u, { maxRedirects: 0 });
      checkNoPhp(await res.text(), `admin ${u}`);
    }
    // user deletes own reply
    res = await userCtx.get('/threadadmin.php?target=reply&tid=1&rid=2&action=delete', { maxRedirects: 0 });
    checkNoPhp(await res.text(), 'user delete own reply');
    await userCtx.dispose();
    await adminCtx.dispose();
  });

  test('contest registration with postkey', async ({ playwright }) => {
    const ctx = await newCtx(playwright, 'user2');
    const page = await ctx.get('/contest_register.php?cid=1006');
    const html = await page.text();
    checkNoPhp(html, 'contest_register page');
    const m = html.match(/name=["']?postkey["']?\s+value=["']?([A-Za-z0-9]+)/i);
    expect(m, 'contest_register postkey').toBeTruthy();
    let res = await ctx.post('/contest_register.php?cid=1006', {
      form: { cid: '1006', postkey: m[1] },
      maxRedirects: 0,
    });
    checkNoPhp(await res.text(), 'contest_register post');
    expect([200, 302]).toContain(res.status());
    res = await ctx.get('/contest_register.php?cid=1006&registered=1');
    checkNoPhp(await res.text(), 'contest_register registered');
    // guest registration page
    const guest = await newCtx(playwright);
    res = await guest.get('/contest_register.php?cid=1006');
    checkNoPhp(await res.text(), 'contest_register guest');
    await guest.dispose();
    await ctx.dispose();
  });

  test('share code: create, edit, delete and permission errors', async ({ playwright }) => {
    const userCtx = await newCtx(playwright, 'testuser');
    const guest = await newCtx(playwright);
    const adminCtx = await newCtx(playwright, 'admin');
    // guest create -> error branch
    let res = await guest.post('/sharecodepage.php', { form: { code: 'int main(){}', title: 'g', language: '1' } });
    checkNoPhp(await res.text(), 'share guest create');
    // create
    res = await userCtx.post('/sharecodepage.php', { form: { code: 'int main(){return 0;}', title: 'E2E分享', language: '1' } });
    let text = await res.text();
    checkNoPhp(text, 'share create');
    let json = JSON.parse(text);
    expect(json.status, 'share create status').toBe('success');
    const newSid = json.data.sid;
    // update own
    res = await userCtx.post('/sharecodepage.php', { form: { sid: String(newSid), code: 'int main(){return 1;}', title: 'E2E分享改', language: '1' } });
    checkNoPhp(await res.text(), 'share update');
    // view
    res = await userCtx.get('/sharecodepage.php?sid=' + newSid);
    checkNoPhp(await res.text(), 'share view own');
    // delete other's -> denied
    res = await userCtx.post('/sharecodepage.php', { form: { delete: '2' } });
    checkNoPhp(await res.text(), 'share delete other');
    // delete guest
    res = await guest.post('/sharecodepage.php', { form: { delete: String(newSid) } });
    checkNoPhp(await res.text(), 'share delete guest');
    // delete own
    res = await userCtx.post('/sharecodepage.php', { form: { delete: String(newSid) } });
    json = JSON.parse(await res.text());
    expect(json.status).toBe('success');
    // admin toggling page
    res = await adminCtx.get('/sharecodelist.php');
    checkNoPhp(await res.text(), 'share list admin');
    await userCtx.dispose();
    await guest.dispose();
    await adminCtx.dispose();
  });

  test('printer and balloon flows with postkey', async ({ playwright }) => {
    const userCtx = await newCtx(playwright, 'testuser');
    const adminCtx = await newCtx(playwright, 'admin');
    // testuser has no printer privilege -> can submit print request
    let key = await postKey(userCtx, '/printer.php');
    let res = await userCtx.post('/printer.php', { form: { postkey: key, content: 'E2E print content' } });
    checkNoPhp(await res.text(), 'printer request post');
    // admin list + mark done + view
    res = await adminCtx.get('/printer.php');
    checkNoPhp(await res.text(), 'printer admin list');
    res = await adminCtx.get('/printer.php?id=1');
    checkNoPhp(await res.text(), 'printer admin mark done');
    res = await adminCtx.get('/printer_view.php?id=1');
    checkNoPhp(await res.text(), 'printer view 1');
    key = await postKey(adminCtx, '/printer.php');
    res = await adminCtx.post('/printer.php', { form: { postkey: key, clean: '1' } });
    checkNoPhp(await res.text(), 'printer clean');
    // balloon list + mark done + clean
    res = await adminCtx.get('/balloon.php?cid=1000&id=1');
    checkNoPhp(await res.text(), 'balloon mark');
    key = await postKey(adminCtx, '/balloon.php?cid=1000');
    res = await adminCtx.post('/balloon.php?cid=1000', { form: { postkey: key, clean: '1' } });
    checkNoPhp(await res.text(), 'balloon clean');
    res = await adminCtx.get('/balloon_view.php?id=2');
    checkNoPhp(await res.text(), 'balloon view');
    await userCtx.dispose();
    await adminCtx.dispose();
  });

  test('user_set_ip, contest password and misc exports', async ({ playwright }) => {
    const adminCtx = await newCtx(playwright, 'admin');
    const teacherCtx = await newCtx(playwright, 'teacher');
    const userCtx = await newCtx(playwright, 'testuser');
    const user2 = await newCtx(playwright, 'user2');
    let res = await adminCtx.post('/user_set_ip.php', { form: { do: '1', user_id: 'user2', ip: '127.0.0.1' } });
    checkNoPhp(await res.text(), 'user_set_ip post');
    res = await adminCtx.get('/user_set_ip.php?cid=1000');
    checkNoPhp(await res.text(), 'user_set_ip cid');
    res = await user2.post('/user_set_ip.php?cid=1003', { form: { password: 'secret' } });
    checkNoPhp(await res.text(), 'private contest password');
    res = await user2.post('/user_set_ip.php?cid=1003', { form: { password: 'wrong' } });
    checkNoPhp(await res.text(), 'private contest wrong password');
    // exports
    res = await userCtx.get('/export_ac_code.php');
    checkNoPhp(await res.text(), 'export ac code');
    for (const cid of ['1000', '1001']) {
      res = await adminCtx.get('/export_contest_code.php?cid=' + cid);
      checkNoPhp(await res.text(), 'export contest code ' + cid);
    }
    res = await userCtx.get('/export_contest_code.php?cid=1000');
    checkNoPhp(await res.text(), 'export contest code forbidden');
    // source viewing
    res = await teacherCtx.get('/getsource.php?id=1');
    checkNoPhp(await res.text(), 'getsource 1');
    res = await userCtx.get('/getsource.php?id=1');
    checkNoPhp(await res.text(), 'getsource own');
    res = await userCtx.get('/getsource.php?id=2');
    checkNoPhp(await res.text(), 'getsource other');
    res = await teacherCtx.get('/getsource.php?id=99999');
    checkNoPhp(await res.text(), 'getsource missing');
    res = await teacherCtx.get('/getsource.php');
    checkNoPhp(await res.text(), 'getsource no id');
    // contest rank excel export
    res = await adminCtx.get('/contestrank.xls.php?cid=1000');
    checkNoPhp(await res.text(), 'contestrank xls');
    res = await adminCtx.get('/contestrank.xls.php?cid=1001');
    checkNoPhp(await res.text(), 'contestrank xls 1001');
    await adminCtx.dispose();
    await teacherCtx.dispose();
    await userCtx.dispose();
    await user2.dispose();
  });
});
