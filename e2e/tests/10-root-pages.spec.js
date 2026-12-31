// Root-level page coverage: 404 debug page, init language/theme/IP branches,
// friendly levels, and submitpage.php (sid/referer/solution templates).
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { storageFor, assertNoPhpError, TEMPLATES } = require('../helpers/common');
const { resetDatabase, query, exec } = require('../helpers/db');
const { withGlobal } = require('../helpers/config');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const WEB_ROOT = path.resolve(__dirname, '../../trunk/web');
const DATA_ROOT = process.env.OJ_DATA_DIR || 'C:/home/judge/data';

const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');
const SKPRE = md5(new URL(BASE_URL).host + 'HUSTOJ');

async function newCtx(playwright, user, opts = {}) {
  const o = {
    baseURL: BASE_URL,
    ignoreHTTPSErrors: true,
    extraHTTPHeaders: { Referer: `${BASE_URL}/` },
    ...opts,
  };
  if (user) o.storageState = storageFor(user);
  return playwright.request.newContext(o);
}

function checkNoPhp(body, label) {
  assertNoPhpError(body, label);
}

async function sidOf(ctx) {
  const st = await ctx.storageState();
  const c = (st.cookies || []).find((x) => x.name === 'PHPSESSID');
  return c ? c.value : null;
}

function readSessionFile(sid) {
  return fs.readFileSync(path.join(os.tmpdir(), 'sess_' + sid), 'utf8');
}

function writeSessionFile(sid, content) {
  fs.writeFileSync(path.join(os.tmpdir(), 'sess_' + sid), content);
}

function cleanupSessionFile(sid) {
  try { fs.unlinkSync(path.join(os.tmpdir(), 'sess_' + sid)); } catch (e) {}
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

let maxSolutionId = 0;

test.describe('root pages deep coverage', () => {
  test.beforeAll(() => {
    resetDatabase();
    maxSolutionId = parseInt(query('SELECT COALESCE(MAX(solution_id),0) FROM solution'), 10);

    // Temp problems & data dirs for submitpage template/source variants.
    exec(`INSERT INTO problem (problem_id,title,description,input,output,sample_input,sample_output,spj,hint,source,in_date,time_limit,memory_limit,defunct,accepted,submit,solved,coin,remote_oj,remote_id) VALUES
      (9500,'E2E SPJ2 A','d','i','o','1','1',2,'','e2e','2026-01-01 00:00:00',1,128,'N',0,0,0,1,'',''),
      (9501,'E2E SolutionName','d','i','o','1','1',0,'','e2e','2026-01-01 00:00:00',1,128,'N',0,0,0,1,'',''),
      (9502,'E2E SPJ2 B','d','i','o','1','1',2,'','e2e','2026-01-01 00:00:00',1,128,'N',0,0,0,1,'',''),
      (9503,'E2E MainC','d','i','o','1','1',0,'','e2e','2026-01-01 00:00:00',1,128,'N',0,0,0,1,'',''),
      (9504,'E2E MainCC','d','i','o','1','1',0,'','e2e','2026-01-01 00:00:00',1,128,'N',0,0,0,1,'','')`);

    const dirs = {
      9500: { 'template.c': '// spj template c', 'test.in': '2' },
      9501: {
        'solution.name': 'Main.cpp',
        'template.cc': '// template cc',
        'template.c': '// template c',
        'prepend.cc': '// prepend cc',
        'append.cc': '// append cc',
        'append.sql': '-- append sql',
      },
      9502: { 'test.in': '3' },
      9503: { 'Main.c': 'int main(){return 0;} // mainc' },
      9504: { 'Main.cc': 'int main(){return 0;} // maincc' },
    };
    for (const [pid, files] of Object.entries(dirs)) {
      const dir = path.join(DATA_ROOT, pid);
      ensureDir(dir);
      for (const [name, content] of Object.entries(files)) {
        fs.writeFileSync(path.join(dir, name), content);
      }
    }
  });

  test.afterAll(() => {
    exec('DELETE FROM problem WHERE problem_id BETWEEN 9500 AND 9504');
    for (const pid of [9500, 9501, 9502, 9503, 9504]) {
      try { fs.rmSync(path.join(DATA_ROOT, String(pid)), { recursive: true, force: true }); } catch (e) {}
    }
    exec(`DELETE FROM solution WHERE solution_id > ${maxSolutionId}`);
    exec(`DELETE FROM source_code WHERE solution_id > ${maxSolutionId}`);
    exec(`DELETE FROM source_code_user WHERE solution_id > ${maxSolutionId}`);
    exec(`DELETE FROM custominput WHERE solution_id > ${maxSolutionId}`);
    exec("DELETE FROM solution WHERE user_id='Guest'");
    exec('DELETE FROM contest WHERE contest_id BETWEEN 1090 AND 1099');
    exec('DELETE FROM contest_problem WHERE contest_id BETWEEN 1090 AND 1099');
  });

  test('404.php guest, admin detail dump, session masking and fallbacks', async ({ playwright }) => {
    // guest simple 404
    const guest = await newCtx(playwright);
    let res = await guest.get('/404.php?x=1&list[]=a&list[]=b');
    expect(res.status()).toBe(404);
    let body = await res.text();
    checkNoPhp(body, '404 guest');
    expect(body).toContain('404');
    expect(body).not.toContain('管理员模式');
    await guest.dispose();

    // admin detail dump with GET arrays, POST and cookies
    const admin = await newCtx(playwright, 'admin');
    res = await admin.get('/404.php?x=1&arr[]=one&arr[]=two', { failOnStatusCode: false });
    expect(res.status()).toBe(404);
    body = await res.text();
    checkNoPhp(body, '404 admin GET');
    expect(body).toContain('管理员模式');
    expect(body).toContain('REQUEST_METHOD');
    expect(body).toContain('登录会话');
    expect(body).toContain('GET 参数');
    expect(body).toContain('Cookie');
    expect(body).toContain('完整 $_SERVER');
    expect(body).toContain('PHP 环境');
    // no GET params / with POST
    res = await admin.post('/404.php', { form: { p: '1' }, failOnStatusCode: false });
    expect(res.status()).toBe(404);
    body = await res.text();
    checkNoPhp(body, '404 admin POST');
    expect(body).toContain('POST 参数');
    expect(body).toContain('无 GET 参数');
    await admin.dispose();

    // custom crafted sessions: sensitive key masking, user_id===1 fallback, key-scan fallback
    const cases = [
      ['e2e404a', `${SKPRE}_administrator|b:1;${SKPRE}_password|s:6:"secret";${SKPRE}_user_id|s:5:"admin";`, ['管理员模式', '*** masked ***']],
      ['e2e404b', 'user_id|i:1;', ['管理员模式']],
      ['e2e404c', 'OTHER_administrator|b:1;', ['管理员模式']],
    ];
    for (const [sid, content, musts] of cases) {
      writeSessionFile(sid, content);
      const ctx = await playwright.request.newContext({
        baseURL: BASE_URL,
        extraHTTPHeaders: { Referer: `${BASE_URL}/`, Cookie: `PHPSESSID=${sid}` },
      });
      try {
        const r = await ctx.get('/404.php?q=1', { failOnStatusCode: false });
        expect(r.status()).toBe(404);
        const b = await r.text();
        checkNoPhp(b, `404 ${sid}`);
        for (const m of musts) expect(b, `${sid} contains ${m}`).toContain(m);
        if (sid === 'e2e404a') {
          expect(b).toContain(`${SKPRE}_password`);
          expect(b).not.toContain('"secret"');
        }
      } finally {
        await ctx.dispose();
        cleanupSessionFile(sid);
      }
    }
  });

  test('init language, theme switching, UA, IP headers and CDN', async ({ playwright }) => {
    // ?lang= and ?tp=
    const guest = await newCtx(playwright);
    let res = await guest.get('/index.php?lang=en');
    checkNoPhp(await res.text(), 'init lang query');
    res = await guest.get('/index.php?tp=bs3');
    checkNoPhp(await res.text(), 'init tp=bs3');
    res = await guest.get('/index.php?tp=../evil');
    checkNoPhp(await res.text(), 'init tp invalid');
    res = await guest.get('/index.php?tp=nosuchtemplate');
    checkNoPhp(await res.text(), 'init tp missing dir');
    // cookie tp
    await guest.addCookies([{ name: 'tp', value: 'bilibili', url: BASE_URL }]);
    res = await guest.get('/index.php');
    checkNoPhp(await res.text(), 'init tp cookie');
    // cookie lang
    const langCtx = await newCtx(playwright);
    await langCtx.addCookies([{ name: 'lang', value: 'ko', url: BASE_URL }]);
    res = await langCtx.get('/index.php');
    checkNoPhp(await res.text(), 'init cookie lang');
    await langCtx.dispose();
    // session lang via setlang.php
    res = await guest.get('/setlang.php?lang=en');
    checkNoPhp(await res.text(), 'setlang');
    res = await guest.get('/index.php');
    checkNoPhp(await res.text(), 'init session lang');
    await guest.dispose();

    // User-Agent w3m forces bs3 template
    const w3m = await newCtx(playwright, null, { extraHTTPHeaders: { Referer: `${BASE_URL}/`, 'User-Agent': 'w3m/0.5.3' } });
    res = await w3m.get('/index.php');
    checkNoPhp(await res.text(), 'init w3m UA');
    await w3m.dispose();

    // IP headers on guest requests cover init IP parsing without session IP enforcement
    const ipHeaders = [
      { 'Client-IP': '10.1.2.3' },
      { 'X-Forwarded-For': '10.1.2.3, 10.0.0.1' },
      { 'X-Real-IP': '10.1.2.4' },
      { 'X-Forwarded-For': 'not-an-ip' },
    ];
    for (const headers of ipHeaders) {
      const c = await newCtx(playwright, null, { extraHTTPHeaders: { Referer: `${BASE_URL}/`, ...headers } });
      try {
        const r = await c.get('/index.php');
        checkNoPhp(await r.text(), `init ip ${JSON.stringify(headers)}`);
      } finally {
        await c.dispose();
      }
    }

    // Accept-Language branch: db_info has OJ_LANG='cn' normally, so override to 'en' first.
    await withGlobal('$OJ_LANG = "en";\n$OJ_CDN_URL = "http://cdn.example.test";', async () => {
      for (const al of ['zh-CN,zh;q=0.9', 'de-DE,de;q=0.9', 'en-US,en;q=0.9']) {
        const c = await newCtx(playwright, null, { extraHTTPHeaders: { Referer: `${BASE_URL}/`, 'Accept-Language': al } });
        try {
          const r = await c.get('/index.php');
          checkNoPhp(await r.text(), `init accept-language ${al}`);
          expect(r.headers()['access-control-allow-origin']).toBe('http://cdn.example.test');
        } finally {
          await c.dispose();
        }
      }
    });

    // OJ_LIP_URL + lip cookie
    await withGlobal('$OJ_LIP_URL = "http://lip.example.test";', async () => {
      const c = await newCtx(playwright);
      await c.addCookies([{ name: 'lip', value: '167772161', url: BASE_URL }]);
      const r = await c.get('/index.php');
      checkNoPhp(await r.text(), 'init lip cookie');
      await c.dispose();
    });

    // IP binding mismatch: destroy the session and print the logout message.
    // Use a fresh login session (not the shared storage state) so the destroyed
    // session does not break later test files that reuse testuser storage.
    const mismatch = await newCtx(playwright);
    res = await mismatch.post('/login.php', { form: { user_id: 'testuser', password: md5('root123'), submit: '1' }, maxRedirects: 0 });
    checkNoPhp(await res.text(), 'mismatch login');
    res = await mismatch.get('/index.php', { failOnStatusCode: false, headers: { 'X-Forwarded-For': '10.9.9.9' } });
    const body = await res.text();
    expect(body).toContain('Logged in another ip address');
    await mismatch.dispose();
  });

  test('friendly level 9: guest session, test-run submitpage and guest submission', async ({ playwright }) => {
    await withGlobal('$OJ_FRIENDLY_LEVEL = 9;', async () => {
      const guest = await newCtx(playwright);
      let res = await guest.get('/submitpage.php?id=1000');
      expect(res.status()).toBe(200);
      let body = await res.text();
      checkNoPhp(body, 'friendly9 submitpage');
      expect(body).toContain('TestRun');
      expect(body).toContain('input_text');

      // every template gets the test-run UI branch
      for (const tpl of TEMPLATES) {
        const r = await guest.get(`/submitpage.php?id=1000&tp=${tpl}`);
        expect(r.status(), `submitpage ${tpl}`).toBe(200);
        const b = await r.text();
        checkNoPhp(b, `friendly9 submitpage ${tpl}`);
      }

      // Guest can submit (session user_id = Guest, nick fallback Guest)
      res = await guest.post('/submit.php', {
        form: { id: '1000', language: '1', source: 'int main(){return 0;} // guest submit' },
        maxRedirects: 0,
      });
      checkNoPhp(await res.text(), 'friendly9 guest submit');
      const rows = query("SELECT COUNT(*) FROM solution WHERE user_id='Guest'");
      expect(parseInt(rows, 10)).toBeGreaterThan(0);
      await guest.dispose();
    });
  });

  test('friendly level -1: private rank guard, public status off and login required', async ({ playwright }) => {
    // owner of temp private contest = teacher
    exec(`INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id)
          VALUES (1090,'E2E private rank','2020-01-01 00:00:00','2030-01-01 00:00:00','N','d',1,0,'',0,'','teacher')`);
    exec("INSERT INTO contest_problem (problem_id,contest_id,title,num,c_accepted,c_submit) VALUES (2000,1090,'p',0,0,0)");

    await withGlobal('$OJ_FRIENDLY_LEVEL = -1;', async () => {
      const guest = await newCtx(playwright);
      let res = await guest.get('/index.php');
      expect([200, 302]).toContain(res.status());
      checkNoPhp(await res.text(), 'friendly-1 index');

      // public contest rank allowed
      res = await guest.get('/contestrank.php?cid=1000', { failOnStatusCode: false });
      expect(res.status()).toBe(200);
      checkNoPhp(await res.text(), 'friendly-1 public rank');

      // private contest rank blocked with redirect
      res = await guest.get('/contestrank.php?cid=1003', { failOnStatusCode: false, maxRedirects: 0 });
      expect(res.status()).toBe(302);
      expect(res.headers()['location'] || '').toContain('contest.php?cid=1003');
      res = await guest.get('/conteststatistics.php?cid=1003', { failOnStatusCode: false, maxRedirects: 0 });
      expect(res.status()).toBe(302);

      // owner allowed
      const teacher = await newCtx(playwright, 'teacher');
      res = await teacher.get('/contestrank.php?cid=1090', { failOnStatusCode: false });
      expect(res.status()).toBe(200);
      checkNoPhp(await res.text(), 'friendly-1 owner rank');
      res = await teacher.get('/conteststatistics.php?cid=1090', { failOnStatusCode: false });
      expect(res.status()).toBe(200);
      checkNoPhp(await res.text(), 'friendly-1 owner statistics');
      // non-owner teacher on admin's private contest blocked
      res = await teacher.get('/contestrank.php?cid=1003', { failOnStatusCode: false, maxRedirects: 0 });
      expect(res.status()).toBe(302);

      // admin bypass
      const admin = await newCtx(playwright, 'admin');
      res = await admin.get('/contestrank.php?cid=1003', { failOnStatusCode: false });
      expect(res.status()).toBe(200);
      checkNoPhp(await res.text(), 'friendly-1 admin rank');
      res = await guest.get('/contestrank.php?cid=1090', { failOnStatusCode: false, maxRedirects: 0 });
      expect(res.status()).toBe(302);

      // OJ_PUBLIC_STATUS=false limits status page to the viewer's own submissions
      res = await guest.get('/status.php');
      expect(res.status()).toBe(200);
      checkNoPhp(await res.text(), 'friendly-1 guest status');
      const user = await newCtx(playwright, 'testuser');
      res = await user.get('/status.php');
      expect(res.status()).toBe(200);
      checkNoPhp(await res.text(), 'friendly-1 user status');
      // register disabled page still responds
      res = await guest.get('/registerpage.php');
      checkNoPhp(await res.text(), 'friendly-1 registerpage');

      await user.dispose();
      await admin.dispose();
      await teacher.dispose();
      await guest.dispose();
    });

    exec('DELETE FROM contest WHERE contest_id=1090');
    exec('DELETE FROM contest_problem WHERE contest_id=1090');
  });

  test('friendly level 0 hits the switch base case', async ({ playwright }) => {
    await withGlobal('$OJ_FRIENDLY_LEVEL = 0;', async () => {
      const c = await newCtx(playwright);
      const r = await c.get('/index.php');
      checkNoPhp(await r.text(), 'friendly0 index');
      await c.dispose();
    });
  });

  test('submitpage.php sid, referer contest type, missing problem and source templates', async ({ playwright }) => {
    // referer cid with contest_type 64 and ended contest => forbidden upsolving
    exec("INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id) VALUES (1091,'E2E upsolving','2020-01-01 00:00:00','2020-01-02 00:00:00','N','d',0,0,'',64,'','admin')");
    const user = await newCtx(playwright, 'testuser');
    let res = await user.get('/submitpage.php?id=1000', {
      headers: { Referer: `${BASE_URL}/contest.php?cid=1091` },
      failOnStatusCode: false,
    });
    checkNoPhp(await res.text(), 'submitpage referer upsolving');

    // referer with cid but valid contest should render
    res = await user.get('/submitpage.php?id=1000', {
      headers: { Referer: `${BASE_URL}/contest.php?cid=1000` },
    });
    checkNoPhp(await res.text(), 'submitpage referer cid1000');

    // no id/cid/pid
    res = await user.get('/submitpage.php');
    checkNoPhp(await res.text(), 'submitpage no params');

    // missing problem id
    res = await user.get('/submitpage.php?id=99999');
    checkNoPhp(await res.text(), 'submitpage missing problem');

    // sid of own non-contest solution
    res = await user.get('/submitpage.php?sid=1');
    checkNoPhp(await res.text(), 'submitpage sid own');
    // sid with status.php referer selects solution language
    res = await user.get('/submitpage.php?sid=1', { headers: { Referer: `${BASE_URL}/status.php?user_id=testuser` } });
    checkNoPhp(await res.text(), 'submitpage sid referer status');
    // sid with lastlang cookie
    await user.addCookies([{ name: 'lastlang', value: '6', url: BASE_URL }]);
    res = await user.get('/submitpage.php?sid=1');
    checkNoPhp(await res.text(), 'submitpage sid lastlang cookie');
    await user.addCookies([{ name: 'lastlang', value: 'undefined', url: BASE_URL }]);
    res = await user.get('/submitpage.php?id=1000');
    checkNoPhp(await res.text(), 'submitpage lastlang undefined');
    // sid inside ongoing contest
    res = await user.get('/submitpage.php?sid=5');
    checkNoPhp(await res.text(), 'submitpage sid contest ongoing');
    // sid inside ended contest
    res = await user.get('/submitpage.php?sid=9');
    checkNoPhp(await res.text(), 'submitpage sid contest ended');
    // sid of another user (not visible source)
    res = await user.get('/submitpage.php?sid=2');
    checkNoPhp(await res.text(), 'submitpage sid other user');

    // sid whose problem is being used by an ongoing contest but not source_browser
    exec("INSERT INTO solution (solution_id,problem_id,user_id,nick,time,memory,in_date,result,language,ip,contest_id,valid,num,code_length,judgetime,pass_rate,first_time,lint_error,judger,remote_oj,remote_id) VALUES (9701,2000,'testuser','t',0,0,NOW(),0,1,'127.0.0.1',0,1,0,10,NOW(),0,0,0,'','','')");
    exec("INSERT INTO source_code (solution_id,source) VALUES (9701,'int main(){return 0;}')");
    exec("INSERT INTO source_code_user (solution_id,source) VALUES (9701,'int main(){return 0;}')");
    res = await user.get('/submitpage.php?sid=9701');
    checkNoPhp(await res.text(), 'submitpage sid in-use contest');
    const teacher = await newCtx(playwright, 'teacher');
    res = await teacher.get('/submitpage.php?sid=9701');
    checkNoPhp(await res.text(), 'submitpage sid source_browser');
    // source_browser viewing other user's sid
    res = await teacher.get('/submitpage.php?sid=2');
    checkNoPhp(await res.text(), 'submitpage teacher sid=2');

    // template.source/prepend etc.
    res = await user.get('/submitpage.php?id=9501');
    checkNoPhp(await res.text(), 'submitpage 9501 solution.name');
    res = await user.get('/submitpage.php?id=9503');
    checkNoPhp(await res.text(), 'submitpage 9503 user main.c hidden');
    await user.dispose();

    const admin = await newCtx(playwright, 'admin');
    res = await admin.get('/submitpage.php?id=9503');
    checkNoPhp(await res.text(), 'submitpage admin Main.c');
    expect(await res.text()).toContain('mainc');
    res = await admin.get('/submitpage.php?id=9504');
    checkNoPhp(await res.text(), 'submitpage admin Main.cc');
    expect(await res.text()).toContain('maincc');
    res = await admin.get('/submitpage.php?id=9500');
    checkNoPhp(await res.text(), 'submitpage admin spj template.c');
    res = await admin.get('/submitpage.php?id=9502');
    checkNoPhp(await res.text(), 'submitpage admin spj test.in');
    res = await admin.get('/submitpage.php?id=9501');
    checkNoPhp(await res.text(), 'submitpage admin solution.name');
    // admin with no lastlang cookie for template.cc branch
    res = await admin.get('/submitpage.php?id=1004');
    checkNoPhp(await res.text(), 'submitpage admin remote_oj');
    await admin.dispose();

    // user without any submissions => default language 1
    const vip = await newCtx(playwright);
    res = await vip.post('/login.php', { form: { user_id: 'vipuser', password: md5('root123'), submit: '1' }, maxRedirects: 0 });
    checkNoPhp(await res.text(), 'login vipuser');
    res = await vip.get('/submitpage.php?id=1000');
    checkNoPhp(await res.text(), 'submitpage vipuser no solutions');
    await vip.dispose();

    // OJ_EXAM_CONTEST_ID blocks historical source viewing
    await withGlobal('$OJ_EXAM_CONTEST_ID = 1005;', async () => {
      const u = await newCtx(playwright, 'testuser');
      const r = await u.get('/submitpage.php?sid=1');
      checkNoPhp(await r.text(), 'submitpage exam contest');
      await u.dispose();
    });

    exec('DELETE FROM solution WHERE solution_id=9701');
    exec('DELETE FROM source_code WHERE solution_id=9701');
    exec('DELETE FROM source_code_user WHERE solution_id=9701');
    exec('DELETE FROM contest WHERE contest_id=1091');
  });
});
