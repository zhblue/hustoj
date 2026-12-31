// Deep coverage for submit.php, submitpage config windows (vcode/encode/blockly/test-run/sim),
// status.php filters/lock/noip branches, login/register/modify validation and CSRF handling.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { storageFor, assertNoPhpError, TEMPLATES } = require('../helpers/common');
const { resetDatabase, query, exec } = require('../helpers/db');
const { withGlobal } = require('../helpers/config');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const DATA_ROOT = process.env.OJ_DATA_DIR || 'C:/home/judge/data';

const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');
const HOST = new URL(BASE_URL).host;
const SKPRE = md5(HOST + 'HUSTOJ');

const B64_KEY = '3WiPZ+xr/yKf5OdQ6UATHYItebL8B0njk192cJRNagGm7hoECvFVpqw4DsMlzuXS=';
function customEncode(str) {
  const bytes = Buffer.from(str, 'utf8');
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const has2 = i + 1 < bytes.length;
    const has3 = i + 2 < bytes.length;
    const b2 = has2 ? bytes[i + 1] : 0;
    const b3 = has3 ? bytes[i + 2] : 0;
    const e1 = b1 >> 2;
    const e2 = ((b1 & 3) << 4) | (b2 >> 4);
    const e3 = has2 ? ((b2 & 15) << 2) | (b3 >> 6) : 64;
    const e4 = has3 ? b3 & 63 : 64;
    out += B64_KEY[e1] + B64_KEY[e2] + B64_KEY[e3] + B64_KEY[e4];
  }
  return out;
}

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

function readVcode(ctx) {
  const sid = ctx._e2eSid;
  const txt = readSessionFile(sid);
  const m = txt.match(new RegExp(SKPRE + '_vcode\\|s:\\d+:"([^"]+)"'));
  if (!m) throw new Error('vcode not found in session file: ' + txt.slice(0, 300));
  return m[1];
}

async function clearRecent(user) {
  exec(`UPDATE solution SET in_date = DATE_SUB(in_date, INTERVAL 1 HOUR) WHERE user_id='${user}' AND in_date > DATE_SUB(NOW(), INTERVAL 1 MINUTE)`);
}

function lastSolutionOf(user) {
  const out = query(`SELECT CONCAT_WS('\\t',solution_id,problem_id,contest_id,num,result,language,judger,code_length,remote_oj) FROM solution WHERE user_id='${user}' ORDER BY solution_id DESC LIMIT 1`);
  const [solution_id, problem_id, contest_id, num, result, language, judger, code_length, remote_oj] = out.split(/\\t|\t/);
  return { solution_id, problem_id, contest_id, num, result, language, judger, code_length, remote_oj };
}

function sourceOf(solutionId, table = 'source_code_user') {
  return query(`SELECT source FROM ${table} WHERE solution_id=${parseInt(solutionId, 10)}`, ['--raw']).replace(/\r\n/g, '\n');
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

let maxSolutionId = 0;
let maxMailId = 0;

test.describe('submit/status/login deep coverage', () => {
  test.beforeAll(() => {
    resetDatabase();
    maxSolutionId = parseInt(query('SELECT COALESCE(MAX(solution_id),0) FROM solution'), 10);
    maxMailId = (() => {
      try { return parseInt(query('SELECT COALESCE(MAX(mail_id),0) FROM mail') || '0', 10); } catch (e) { return 0; }
    })();

    // temp problems for upload/solution.name/prepend/append/spj variants
    exec(`INSERT INTO problem (problem_id,title,description,input,output,sample_input,sample_output,spj,hint,source,in_date,time_limit,memory_limit,defunct,accepted,submit,solved,coin,remote_oj,remote_id) VALUES
      (9501,'E2E SolutionName','d','i','o','1','1',0,'','e2e','2026-01-01 00:00:00',1,128,'N',0,0,0,1,'',''),
      (9500,'E2E SPJ2','d','i','o','1','1',2,'','e2e','2026-01-01 00:00:00',1,128,'N',0,0,0,1,'','')`);
    const files = {
      9501: {
        'solution.name': 'Main.cpp',
        'prepend.cc': '// prepend cc',
        'append.cc': '// append cc',
        'template.cc': '// template cc',
      },
      9500: { 'template.c': '// template c', 'test.in': '2' },
    };
    for (const [pid, map] of Object.entries(files)) {
      const dir = path.join(DATA_ROOT, pid);
      ensureDir(dir);
      for (const [name, content] of Object.entries(map)) fs.writeFileSync(path.join(dir, name), content);
    }
  });

  test.afterAll(() => {
    exec('DELETE FROM problem WHERE problem_id BETWEEN 9500 AND 9501');
    for (const pid of [9500, 9501]) {
      try { fs.rmSync(path.join(DATA_ROOT, String(pid)), { recursive: true, force: true }); } catch (e) {}
    }
    exec(`DELETE FROM solution WHERE solution_id > ${maxSolutionId}`);
    exec(`DELETE FROM source_code WHERE solution_id > ${maxSolutionId}`);
    exec(`DELETE FROM source_code_user WHERE solution_id > ${maxSolutionId}`);
    exec(`DELETE FROM custominput WHERE solution_id > ${maxSolutionId}`);
    exec("DELETE FROM solution WHERE user_id='Guest'");
    exec("DELETE FROM mail WHERE title LIKE '%恶意提交告警%'");
    exec('DELETE FROM contest WHERE contest_id BETWEEN 1091 AND 1099');
    exec('DELETE FROM contest_problem WHERE contest_id BETWEEN 1091 AND 1099');
    exec("DELETE FROM users WHERE user_id IN ('e2e_nosub','e2e_reg1','e2e_reg2','e2e_reg3')");
    exec('DELETE FROM privilege WHERE user_id IN (\'e2e_reg1\',\'e2e_reg2\')');
  });

  test('submit.php: uploads, encoding, solution.name, prepend/append, poison, guard, OI, test-run, cooldown', async ({ playwright }) => {
    await withGlobal('$OJ_TEST_RUN = true;\n$OJ_ENCODE_SUBMIT = true;\n$OJ_BLOCKLY = true;\n$OJ_SIM = true;\n$OJ_REMOTE_JUDGE = true;\n$OJ_FRIENDLY_LEVEL = 0;\n$OJ_OI_1_SOLUTION_ONLY = true;\n$OJ_MARK = "percent";', async () => {
      const user = await newCtx(playwright, 'testuser');
      const admin = await newCtx(playwright, 'admin');
      const user2 = await newCtx(playwright, 'user2');

      // --- submitpage templates with config flags (test_run/vcode absent/encode/blockly/admin AI) ---
      for (const tpl of TEMPLATES) {
        let r = await admin.get(`/submitpage.php?id=1000&tp=${tpl}`);
        expect(r.status(), `admin submitpage ${tpl}`).toBe(200);
        let b = await r.text();
        checkNoPhp(b, `admin submitpage ${tpl}`);
        r = await admin.get(`/submitpage.php?id=9500&tp=${tpl}`);
        expect(r.status(), `admin submitpage spj ${tpl}`).toBe(200);
        checkNoPhp(await r.text(), `spj submitpage ${tpl}`);
        r = await user.get(`/submitpage.php?id=9501&tp=${tpl}`);
        expect(r.status(), `user submitpage solname ${tpl}`).toBe(200);
        checkNoPhp(await r.text(), `solname submitpage ${tpl}`);
      }
      let r = await admin.get('/submitpage.php?id=1000');
      let b = await r.text();
      checkNoPhp(b, 'admin submitpage flags');
      expect(b).toContain('AI一下');
      expect(b).toContain('Encoded');
      expect(b).toContain('blockly_loader');
      expect(b).toContain('TestRun');
      expect(b).not.toContain('name="vcode"');

      // --- multipart uploads ---
      // wrong filename against solution.name
      let res = await user.post('/submit.php', {
        multipart: {
          id: '9501',
          language: '1',
          source: 'x',
          answer: { name: 'Wrong.cpp', mimeType: 'text/plain', buffer: Buffer.from('int main(){return 0;}') },
        },
        maxRedirects: 0,
      });
      checkNoPhp(await res.text(), 'upload wrong name');
      let rs = lastSolutionOf('testuser');
      expect(rs.problem_id).toBe('9501');
      expect(sourceOf(rs.solution_id, 'source_code_user')).toContain('uploaded file name [Wrong.cpp] is not [Main.cpp]');

      // correct filename, UTF-8 content
      await clearRecent('testuser');
      res = await user.post('/submit.php', {
        multipart: {
          id: '9501',
          language: '1',
          source: '',
          answer: { name: 'Main.cpp', mimeType: 'text/plain', buffer: Buffer.from('#include <cstdio>\nint main(){return 0;}\n') },
        },
        maxRedirects: 0,
      });
      checkNoPhp(await res.text(), 'upload correct name');
      rs = lastSolutionOf('testuser');
      expect(sourceOf(rs.solution_id, 'source_code_user')).toContain('#include <cstdio>');
      // prepend & append around source_code
      const sc = sourceOf(rs.solution_id, 'source_code');
      expect(sc.startsWith('// prepend cc\n')).toBe(true);
      expect(sc).toContain('// append cc');

      // GBK upload conversion
      await clearRecent('testuser');
      res = await user.post('/submit.php', {
        multipart: {
          id: '9501',
          language: '1',
          source: '',
          answer: { name: 'Main.cpp', mimeType: 'text/plain', buffer: Buffer.from([0xd6, 0xd0, 0xce, 0xc4, 0x0a, 0x2f, 0x2f, 0x0a]) },
        },
        maxRedirects: 0,
      });
      checkNoPhp(await res.text(), 'upload gbk');
      rs = lastSolutionOf('testuser');
      expect(sourceOf(rs.solution_id, 'source_code_user')).toContain('中文');

      // too large upload (> 65536)
      const before = parseInt(query('SELECT COUNT(*) FROM solution'), 10);
      await clearRecent('testuser');
      res = await user.post('/submit.php', {
        multipart: {
          id: '1000',
          language: '1',
          source: 'x',
          answer: { name: 'big.cpp', mimeType: 'text/plain', buffer: Buffer.alloc(70000, 0x61) },
        },
        maxRedirects: 0,
      });
      checkNoPhp(await res.text(), 'upload too large');
      expect(parseInt(query('SELECT COUNT(*) FROM solution'), 10)).toBe(before);

      // non-multipart submit to problem with solution.name => "not upload" mismatch
      await clearRecent('testuser');
      res = await user.post('/submit.php', {
        form: { id: '9501', language: '1', source: 'int main(){return 0;}' },
        maxRedirects: 0,
      });
      checkNoPhp(await res.text(), 'solname no upload');
      rs = lastSolutionOf('testuser');
      expect(sourceOf(rs.solution_id, 'source_code_user')).toContain('[not upload] is not [Main.cpp]');

      // encoded_submit (custom base64 alphabet)
      await clearRecent('testuser');
      const encSrc = '#include <cstdio>\nint main(){puts("e2e");return 0;}\n';
      res = await user.post('/submit.php', {
        form: { id: '1000', language: '1', encoded_submit: '1', source: customEncode(encSrc) },
        maxRedirects: 0,
      });
      checkNoPhp(await res.text(), 'encoded submit');
      rs = lastSolutionOf('testuser');
      expect(sourceOf(rs.solution_id, 'source_code_user').trim()).toBe(encSrc.trim());

      // python adds coding line unless spj == 2
      await clearRecent('testuser');
      res = await user.post('/submit.php', { form: { id: '1000', language: '6', source: 'print(1)\n' }, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'python submit');
      rs = lastSolutionOf('testuser');
      expect(sourceOf(rs.solution_id, 'source_code')).toContain('# coding=utf-8');
      await clearRecent('testuser');
      res = await user.post('/submit.php', { form: { id: '9500', language: '6', source: 'print(2)\n' }, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'python spj2 submit');
      rs = lastSolutionOf('testuser');
      expect(sourceOf(rs.solution_id, 'source_code').startsWith('# coding=utf-8')).toBe(false);

      // remote_oj problem -> result=16 and remote_oj copied
      await clearRecent('testuser');
      res = await user.post('/submit.php', { form: { id: '1004', language: '1', source: 'int main(){return 0;}' }, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'remote oj submit');
      rs = lastSolutionOf('testuser');
      expect(rs.result).toBe('16');
      expect(rs.remote_oj).toBe('HDU');

      // poison bot by user agent
      await clearRecent('user2');
      const poisonUA = await newCtx(playwright, 'user2', {
        extraHTTPHeaders: { Referer: `${BASE_URL}/`, 'User-Agent': 'Mozilla/5.0 91.0.4472.77' },
      });
      res = await poisonUA.post('/submit.php', { form: { id: '1001', language: '1', source: 'int main(){return 0;}' }, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'poison submit');
      rs = lastSolutionOf('user2');
      expect(rs.judger).toBe('poisoner');
      const pr = parseInt(rs.result, 10);
      expect(pr).toBeGreaterThanOrEqual(5);
      expect(pr).toBeLessThanOrEqual(11);
      await poisonUA.dispose();

      // malicious guard
      await clearRecent('testuser');
      res = await user.post('/submit.php', {
        form: { id: '1000', language: '1', source: '#include </etc/passwd>\nint main(){return 0;}' },
        maxRedirects: 0,
      });
      checkNoPhp(await res.text(), 'guard submit');
      rs = lastSolutionOf('testuser');
      expect(rs.result).toBe('10');
      const guardMail = parseInt(query("SELECT COUNT(*) FROM mail WHERE title LIKE '%恶意提交告警%'"), 10);
      expect(guardMail).toBeGreaterThan(0);

      // defunct problem: normal user blocked, editor gets ajax echo
      const teacher = await newCtx(playwright, 'teacher');
      await clearRecent('teacher');
      res = await user.post('/submit.php', { form: { id: '1002', language: '1', source: 'int main(){return 0;}' }, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'defunct normal');
      res = await teacher.post('/submit.php', { form: { id: '1002', language: '1', source: 'int main(){return 0;}', ajax: '1' }, maxRedirects: 0 });
      b = await res.text();
      checkNoPhp(b, 'defunct ajax');
      expect(b).toContain('问题已禁用');
      expect(b).toContain('Y');
      await teacher.dispose();
      // admin can submit defunct problem
      await clearRecent('admin');
      res = await admin.post('/submit.php', { form: { id: '1002', language: '1', source: 'int main(){return 0;} // admin defunct' }, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'admin defunct submit');

      // language out of range => C
      await clearRecent('testuser');
      res = await user.post('/submit.php', { form: { id: '1000', language: '999', source: 'int main(){return 0;} // lang999' }, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'language out of range');
      rs = lastSolutionOf('testuser');
      expect(rs.language).toBe('0');

      // contest cid/pid submissions
      await clearRecent('testuser');
      res = await user.post('/submit.php', { form: { cid: '1003', pid: '0', language: '1', source: 'int main(){return 0;} // private invited' }, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'private contest invited');
      rs = lastSolutionOf('testuser');
      expect(rs.contest_id).toBe('1003');

      // contest missing problem number
      await clearRecent('testuser');
      const cntBefore = parseInt(query('SELECT COUNT(*) FROM solution'), 10);
      res = await user.post('/submit.php', { form: { cid: '1000', pid: '99', language: '1', source: 'int main(){return 0;}' }, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'contest missing pid');
      expect(parseInt(query('SELECT COUNT(*) FROM solution'), 10)).toBe(cntBefore);

      // non-active / nonexistent contest
      await clearRecent('testuser');
      res = await user.post('/submit.php', { form: { cid: '1002', pid: '0', language: '1', source: 'int main(){return 0;}' }, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'future contest submit');
      res = await user.post('/submit.php', { form: { cid: '99999', pid: '0', language: '1', source: 'int main(){return 0;}' }, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'missing contest submit');

      // test-run via no id/cid, with input_text normalization
      await clearRecent('testuser');
      res = await user.post('/submit.php', {
        form: { language: '1', source: 'int main(){int a,b;return 0;}', input_text: '1\r\n2' },
        maxRedirects: 0,
      });
      checkNoPhp(await res.text(), 'test run floor');
      rs = lastSolutionOf('testuser');
      expect(rs.problem_id).toBe('0');
      const ci = query(`SELECT input_text FROM custominput WHERE solution_id=${parseInt(rs.solution_id, 10)}`, ['--raw']).replace(/\r\n/g, '\n');
      expect(ci).toBe('1\n2');

      // test-run via negative cid
      await clearRecent('testuser');
      res = await user.post('/submit.php', {
        form: { cid: '-1000', pid: '0', language: '1', source: 'int main(){return 0;} // negcid', input_text: '5' },
        maxRedirects: 0,
      });
      checkNoPhp(await res.text(), 'test run negative cid');
      rs = lastSolutionOf('testuser');
      expect(rs.contest_id).toBe('1000');
      expect(rs.problem_id).toBe('0');

      // OI one-solution-only replaces previous solution in NOIP contest
      exec(`INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id)
            VALUES (1091,'noip online',DATE_SUB(NOW(),INTERVAL 1 HOUR),DATE_ADD(NOW(),INTERVAL 1 HOUR),'N','d',0,0,'',16,'','admin')`);
      exec("INSERT INTO contest_problem (problem_id,contest_id,title,num,c_accepted,c_submit) VALUES (2000,1091,'p',0,0,0)");
      exec("INSERT INTO solution (solution_id,problem_id,user_id,nick,time,memory,in_date,result,language,ip,contest_id,valid,num,code_length,judgetime,pass_rate,first_time,lint_error,judger,remote_oj,remote_id) VALUES (9702,2000,'testuser','t',0,0,NOW(),4,1,'127.0.0.1',1091,1,0,10,NOW(),1,0,0,'','','')");
      exec("INSERT INTO source_code (solution_id,source) VALUES (9702,'old')");
      exec("INSERT INTO source_code_user (solution_id,source) VALUES (9702,'old')");
      await clearRecent('testuser');
      res = await user.post('/submit.php', { form: { cid: '1091', pid: '0', language: '1', source: 'int main(){return 0;} // oi' }, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'oi replace submit');
      expect(query('SELECT result FROM solution WHERE solution_id=9702')).toBe('13');

      // cooldown with cid + spa -> Location redirect, and test-run cooldown echoes id
      await clearRecent('user2');
      res = await user2.post('/submit.php', { form: { cid: '1000', pid: '0', language: '1', source: 'int main(){return 0;} // cd1' }, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'cooldown prep');
      res = await user2.post('/submit.php?spa=1', { form: { cid: '1000', pid: '0', language: '1', source: 'int main(){return 0;} // cd2' }, maxRedirects: 0 });
      expect(res.status()).toBe(302);
      expect(res.headers()['location'] || '').toContain('status.php?user_id=user2');
      const prevId = lastSolutionOf('user2').solution_id;
      res = await user2.post('/submit.php', { form: { cid: '-1000', pid: '0', language: '1', source: 'int main(){return 0;} // cd3' }, maxRedirects: 0 });
      expect((await res.text()).trim()).toBe(prevId);

      await admin.dispose();
      await user.dispose();
      await user2.dispose();
    });
  });

  test('status.php: noip, type 8, filters, sim, mark percent and lock board', async ({ playwright }) => {
    // noip ongoing contest -> warning page; admin bypasses
    exec(`INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id)
          VALUES (1093,'noip status',DATE_SUB(NOW(),INTERVAL 1 HOUR),DATE_ADD(NOW(),INTERVAL 1 HOUR),'N','d',0,0,'',16,'','admin'),
                 (1094,'type8 status',DATE_SUB(NOW(),INTERVAL 1 HOUR),DATE_ADD(NOW(),INTERVAL 1 HOUR),'N','d',0,0,'',8,'','admin')`);
    const guest = await newCtx(playwright);
    let res = await guest.get('/status.php?cid=1093&top=5', {
      headers: { Referer: `${BASE_URL}/submitpage.php` },
      failOnStatusCode: false,
    });
    let body = await res.text();
    checkNoPhp(body, 'status noip');
    expect(body).toContain('返回');

    const admin = await newCtx(playwright, 'admin');
    res = await admin.get('/status.php?cid=1093');
    checkNoPhp(await res.text(), 'status noip admin');

    // type8 restricts users
    res = await guest.get('/status.php?cid=1094');
    checkNoPhp(await res.text(), 'status type8 guest');
    const user = await newCtx(playwright, 'testuser');
    res = await user.get('/status.php?cid=1094');
    checkNoPhp(await res.text(), 'status type8 user');

    // filter combinations
    for (const url of [
      '/status.php?cid=1000&problem_id=A&user_id=testuser&language=1',
      '/status.php?problem_id=0',
      '/status.php?user_id=',
      '/status.php?language=999',
      '/status.php?user_id=testuser&school=HUSTOJ&group_name=A',
      '/status.php?problem_id=1000&jresult=4&language=1&user_id=testuser',
      '/status.php?cid=1000&problem_id=999',
      '/status.php?user_id=testuser',
    ]) {
      res = await user.get(url);
      expect(res.status(), url).toBe(200);
      checkNoPhp(await res.text(), `status ${url}`);
    }
    // own result 11 -> ceinfo link
    res = await user.get('/status.php?user_id=testuser');
    body = await res.text();
    checkNoPhp(body, 'status own ceinfo');

    // lock board + percent mark + sim join
    await withGlobal('$OJ_RANK_LOCK_PERCENT = 0.5;\n$OJ_SIM = true;\n$OJ_MARK = "percent";', async () => {
      exec("INSERT INTO solution (solution_id,problem_id,user_id,nick,time,memory,in_date,result,language,ip,contest_id,valid,num,code_length,judgetime,pass_rate,first_time,lint_error,judger,remote_oj,remote_id) VALUES (9703,2000,'user2','u2',1,1024,NOW(),6,1,'127.0.0.1',1000,1,0,10,NOW(),0.25,0,0,'','','')");
      exec("INSERT INTO source_code (solution_id,source) VALUES (9703,'src')");
      res = await guest.get('/status.php?cid=1000&jresult=4');
      body = await res.text();
      checkNoPhp(body, 'status locked guest');
      res = await admin.get('/status.php?showsim=1');
      body = await res.text();
      checkNoPhp(body, 'status showsim admin');
      res = await admin.get('/status.php?showsim=1&problem_id=1000');
      checkNoPhp(await res.text(), 'status showsim filter');
      res = await user.get('/status.php?showsim=1&user_id=testuser');
      checkNoPhp(await res.text(), 'status showsim own');
    });

    await user.dispose();
    await admin.dispose();
    await guest.dispose();
    exec('DELETE FROM solution WHERE solution_id=9703');
    exec('DELETE FROM source_code WHERE solution_id=9703');
    exec('DELETE FROM contest WHERE contest_id IN (1093,1094)');
    exec('DELETE FROM contest_problem WHERE contest_id IN (1093,1094)');
  });

  test('vcode window: submit/login/register/modify validation and template vcode fields', async ({ playwright }) => {
    await withGlobal('$OJ_VCODE = true;\n$OJ_FRIENDLY_LEVEL = 0;', async () => {
      const user = await newCtx(playwright, 'testuser');
      const preCount = parseInt(query('SELECT COUNT(*) FROM solution'), 10);
      // submit without vcode -> rejected
      let res = await user.post('/submit.php', { form: { id: '1000', language: '1', source: 'int main(){return 0;} // vcode0' }, maxRedirects: 0 });
      let body = await res.text();
      checkNoPhp(body, 'submit vcode missing');
      expect(parseInt(query('SELECT COUNT(*) FROM solution'), 10)).toBe(preCount);
      // fetch vcode image, read value from session file, submit with correct code
      const sid = await sidOf(user);
      user._e2eSid = sid;
      await user.get('/vcode.php');
      const code = readVcode(user);
      await clearRecent('testuser');
      res = await user.post('/submit.php', { form: { id: '1000', language: '1', source: 'int main(){return 0;} // vcode1', vcode: code }, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'submit vcode correct');
      expect(parseInt(query('SELECT COUNT(*) FROM solution'), 10)).toBe(preCount + 1);

      // submitpage template vcode field across all templates
      for (const tpl of TEMPLATES) {
        const r = await user.get(`/submitpage.php?id=1000&tp=${tpl}`);
        checkNoPhp(await r.text(), `vcode submitpage ${tpl}`);
      }
      // loginpage template vcode fields
      const fresh = await newCtx(playwright);
      let r = await fresh.get('/loginpage.php');
      body = await r.text();
      checkNoPhp(body, 'loginpage vcode');
      expect(body).toContain('vcode');
      for (const tpl of TEMPLATES) {
        const rr = await fresh.get(`/loginpage.php?tp=${tpl}`);
        checkNoPhp(await rr.text(), `loginpage vcode ${tpl}`);
      }
      // login with wrong vcode then correct vcode
      res = await fresh.post('/login.php', { form: { user_id: 'testuser', password: md5('root123'), vcode: 'xxxx', submit: '1' }, maxRedirects: 0 });
      body = await res.text();
      checkNoPhp(body, 'login wrong vcode');
      expect(body).toContain('Verify Code Wrong');
      await fresh.get('/vcode.php');
      fresh._e2eSid = await sidOf(fresh);
      const lcode = readVcode(fresh);
      res = await fresh.post('/login.php', { form: { user_id: 'testuser', password: md5('root123'), vcode: lcode, submit: '1' }, maxRedirects: 0 });
      body = await res.text();
      checkNoPhp(body, 'login correct vcode');
      expect(body).toContain('setTimeout');
      await fresh.dispose();

      // register wrong vcode + correct vcode
      const reg = await newCtx(playwright);
      const base = { user_id: 'e2e_reg1', email: 'e2e_reg1@example.com', school: 'HUSTOJ', nick: 'Reg1', password: 'root123', rptpassword: 'root123', submit: '1' };
      res = await reg.post('/register.php', { form: { ...base, vcode: '0000' }, maxRedirects: 0 });
      body = await res.text();
      checkNoPhp(body, 'register wrong vcode');
      expect(body).toContain('Verification Code Wrong');
      await reg.get('/vcode.php');
      reg._e2eSid = await sidOf(reg);
      const rcode = readVcode(reg);
      res = await reg.post('/register.php', { form: { ...base, vcode: rcode }, maxRedirects: 0 });
      body = await res.text();
      checkNoPhp(body, 'register correct vcode');
      expect(parseInt(query("SELECT COUNT(*) FROM users WHERE user_id='e2e_reg1'"), 10)).toBe(1);
      await reg.dispose();

      // modify page vcode field & wrong vcode branch
      for (const tpl of TEMPLATES) {
        const rr = await user.get(`/modifypage.php?tp=${tpl}`);
        checkNoPhp(await rr.text(), `modifypage vcode ${tpl}`);
      }
      res = await user.post('/modify.php', {
        form: { email: 'test@localhost', school: 'HUSTOJ', nick: '测试用户', opassword: 'root123', npassword: '', rptpassword: '', vcode: 'bad' },
        maxRedirects: 0,
      });
      checkNoPhp(await res.text(), 'modify wrong vcode');
      await user.dispose();
    });
  });

  test('csrf window: login and submit CSRF checks and csrf token endpoint', async ({ playwright }) => {
    await withGlobal('$OJ_CSRF = true;\n$OJ_FRIENDLY_LEVEL = 0;', async () => {
      // csrf.php only emits a token when the request looks cross-site (no/foreign referer)
      const ctx = await newCtx(playwright, null, { extraHTTPHeaders: { Referer: 'http://foreign.example/' } });
      let res = await ctx.get('/csrf.php?tp=bs3');
      let body = await res.text();
      checkNoPhp(body, 'csrf.php');
      const m = body.match(/name="csrf" value="([^"]+)"/);
      expect(m, 'csrf token').toBeTruthy();
      const token = m[1];

      // login without csrf -> 403 Invalid csrf token
      res = await ctx.post('/login.php?tp=bs3', { form: { user_id: 'testuser', password: md5('root123'), submit: '1' }, maxRedirects: 0 });
      body = await res.text();
      checkNoPhp(body, 'login no csrf');
      expect(res.status()).toBe(403);
      expect(body).toContain('Invalid csrf token');

      // login with token succeeds
      res = await ctx.post('/login.php?tp=bs3', { form: { user_id: 'testuser', password: md5('root123'), submit: '1', csrf: token }, maxRedirects: 0 });
      body = await res.text();
      checkNoPhp(body, 'login with csrf');
      expect(body).toContain('setTimeout');
      await ctx.dispose();

      // submit with template bs3 and CSRF enabled
      const user = await newCtx(playwright, 'testuser');
      res = await user.get('/csrf.php?tp=bs3', { headers: { Referer: 'http://foreign.example/' } });
      body = await res.text();
      checkNoPhp(body, 'csrf.php user');
      const t2 = (body.match(/name="csrf" value="([^"]+)"/) || [])[1];
      expect(t2, 'csrf token 2').toBeTruthy();
      res = await user.post('/submit.php?tp=bs3', { form: { id: '1000', language: '1', source: 'int main(){return 0;} // csrf0' }, maxRedirects: 0 });
      body = await res.text();
      expect(res.status()).toBe(403);
      expect(body).toContain('Invalid csrf token');
      await clearRecent('testuser');
      res = await user.post('/submit.php?tp=bs3', { form: { id: '1000', language: '1', source: 'int main(){return 0;} // csrf1', csrf: t2 }, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'submit with csrf');
      await user.dispose();
    });
  });

  test('login windows: long login cookies, fail limit, log enabled, need-login and role redirects', async ({ playwright }) => {
    // long login cookie set & reuse
    await withGlobal('$OJ_LONG_LOGIN = true;\n$OJ_KEEP_TIME = 7;\n$OJ_FRIENDLY_LEVEL = 0;', async () => {
      const c = await newCtx(playwright);
      let res = await c.post('/login.php', { form: { user_id: 'testuser', password: md5('root123'), submit: '1' }, maxRedirects: 0 });
      let body = await res.text();
      checkNoPhp(body, 'long login');
      const st = await c.storageState();
      const userCookie = st.cookies.find((x) => x.name === `${SKPRE}_user`);
      const checkCookie = st.cookies.find((x) => x.name === `${SKPRE}_check`);
      expect(userCookie, `${SKPRE}_user cookie`).toBeTruthy();
      expect(checkCookie, `${SKPRE}_check cookie`).toBeTruthy();
      // reuse valid cookie (no session)
      const c2 = await newCtx(playwright);
      await c2.addCookies([
        { name: `${SKPRE}_user`, value: userCookie.value, url: BASE_URL },
        { name: `${SKPRE}_check`, value: checkCookie.value, url: BASE_URL },
      ]);
      res = await c2.get('/login.php');
      const c2body = await res.text();
      checkNoPhp(c2body, 'long login cookie reuse');
      expect(c2body).toContain('setTimeout');
      await c2.dispose();
      // tampered cookie -> -1 alert
      const c3 = await newCtx(playwright);
      await c3.addCookies([
        { name: `${SKPRE}_user`, value: 'testuser', url: BASE_URL },
        { name: `${SKPRE}_check`, value: 'abc0', url: BASE_URL },
      ]);
      res = await c3.get('/login.php');
      body = await res.text();
      checkNoPhp(body, 'long login bad check');
      expect(body).toContain('(-1)');
      await c3.dispose();
      // bad hash -> -2 alert
      const c4 = await newCtx(playwright);
      const last = checkCookie.value.slice(-1);
      const num = ((checkCookie.value.length - 1) ** 2) % 7;
      await c4.addCookies([
        { name: `${SKPRE}_user`, value: 'testuser', url: BASE_URL },
        { name: `${SKPRE}_check`, value: '0'.repeat(Math.max(1, checkCookie.value.length - 1)) + num, url: BASE_URL },
      ]);
      res = await c4.get('/login.php');
      body = await res.text();
      checkNoPhp(body, 'long login bad hash');
      expect(body).toContain('(-2)');
      await c4.dispose();
      await c.dispose();
    });

    // login fail limit
    await withGlobal('$OJ_LOGIN_FAIL_LIMIT = 1;\n$OJ_FRIENDLY_LEVEL = 0;', async () => {
      const c = await newCtx(playwright);
      for (let i = 0; i < 2; i++) {
        let res = await c.post('/login.php', { form: { user_id: 'fail_limit_user', password: md5('wrong' + i), submit: '1' }, maxRedirects: 0 });
        checkNoPhp(await res.text(), 'fail limit wrong ' + i);
      }
      const res = await c.post('/login.php', { form: { user_id: 'fail_limit_user', password: md5('wrong2'), submit: '1' }, maxRedirects: 0 });
      const body = await res.text();
      checkNoPhp(body, 'fail limit hit');
      expect(body).toContain('Failed login too frequently');
      await c.dispose();
      exec("DELETE FROM loginlog WHERE user_id='fail_limit_user'");
    });

    // log enabled on failed login
    await withGlobal('$OJ_LOG_ENABLED = true;\n$OJ_FRIENDLY_LEVEL = 0;', async () => {
      const c = await newCtx(playwright);
      const res = await c.post('/login.php', { form: { user_id: 'testuser', password: md5('bad-fail'), submit: '1' }, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'log enabled failed login');
      await c.dispose();
      exec("DELETE FROM loginlog WHERE user_id='testuser' AND password='login fail'");
    });

    // role redirects & OJ_NEED_LOGIN
    const admin = await newCtx(playwright);
    let res = await admin.post('/login.php', { form: { user_id: 'admin', password: md5('root123'), submit: '1' }, maxRedirects: 0 });
    let body = await res.text();
    checkNoPhp(body, 'admin login redirect');
    expect(body).toContain("window.location.href='admin/'");
    await admin.dispose();

    const teacher = await newCtx(playwright);
    res = await teacher.post('/login.php', { form: { user_id: 'teacher', password: md5('root123'), submit: '1' }, maxRedirects: 0 });
    body = await res.text();
    checkNoPhp(body, 'teacher login redirect');
    expect(body).toContain('contest.php?my');
    await teacher.dispose();

    await withGlobal('$OJ_NEED_LOGIN = true;\n$OJ_FRIENDLY_LEVEL = 0;', async () => {
      const c = await newCtx(playwright);
      res = await c.post('/login.php', { form: { user_id: 'user2', password: md5('root123'), submit: '1' }, maxRedirects: 0 });
      body = await res.text();
      checkNoPhp(body, 'need login redirect');
      expect(body).toContain("window.location.href='index.php'");
      await c.dispose();
    });
  });

  test('register validation branches: bad words, lengths, login module and long fields', async ({ playwright }) => {
    const base = { user_id: 'e2e_reg2', email: 'e2e_reg2@example.com', school: 'HUSTOJ', nick: 'Reg2', password: 'root123', rptpassword: 'root123', submit: '1' };
    const ctx = await newCtx(playwright);
    const cases = [
      { ...base, user_id: 'a'.repeat(50) },
      { ...base, user_id: 'ab' },
      { ...base, user_id: 'bad user' },
      { ...base, nick: 'x'.repeat(25) },
      { ...base, user_id: '傻逼user' },
      { ...base, school: '傻逼学校' },
      { ...base, nick: '傻逼昵称' },
      { ...base, password: 'x', rptpassword: 'x' },
      { ...base, email: '' },
      { ...base, email: 'bad-email' },
      { ...base, email: 'x'.repeat(110) + '@example.com' },
      { ...base, school: 's'.repeat(25) },
      { ...base, user_id: 'admin' },
    ];
    for (const form of cases) {
      const res = await ctx.post('/register.php', { form, maxRedirects: 0 });
      checkNoPhp(await res.text(), 'register invalid ' + JSON.stringify(form).slice(0, 60));
    }
    await ctx.dispose();

    // non-hustoj login module rejects registration
    await withGlobal('$OJ_LOGIN_MOD = "ldap";\n$OJ_FRIENDLY_LEVEL = 0;', async () => {
      const c = await newCtx(playwright);
      const res = await c.post('/register.php', { form: { ...base, user_id: 'e2e_reg3' }, maxRedirects: 0 });
      const body = await res.text();
      checkNoPhp(body, 'register ldap module');
      await c.dispose();
    });
  });
});
