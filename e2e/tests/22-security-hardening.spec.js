// Security hardening regression suite:
//  - rdo_sql_is_readonly policy matrix (CLI unit test)
//  - aidba read-only SQL policy and password column filtering
//  - stored XSS escaping for contest titles in problem.php / template used_in_contests
//  - sharecodepage memcache branch parameterized query
//  - phpfm config language whitelist
//  - xiaoke.php parent/csv lookup phone handling and escaping
const { test, expect } = require('@playwright/test');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { storageFor, assertNoPhpError } = require('../helpers/common');
const { resetDatabase, query, exec } = require('../helpers/db');
const { withGlobal } = require('../helpers/config');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const WEB_ROOT = path.resolve(__dirname, '../../trunk/web');
const PHPFM_FILE = path.join(WEB_ROOT, 'admin', 'phpfm.php');
const PDO_FILE = path.join(WEB_ROOT, 'include', 'pdo.php');
const PHP_BIN = process.env.PHP_BIN || path.resolve(__dirname, '../../../phpbin/php.exe');
const PHP_INI = process.env.PHP_INI || path.resolve(__dirname, '../../../php-local.ini');
const ADMIN_HASH = 'UuBmHH15CttiaD5DQChCyPm2cxY0NTZi';
const OJ_DATA = process.env.OJ_DATA_DIR || 'C:/home/judge/data';
const EVIL_TITLE = '<img src=x onerror=alert(1)>';
const EVIL_ESCAPED = '&lt;img src=x onerror=alert(1)&gt;';

async function newCtx(playwright, user) {
  return playwright.request.newContext({
    baseURL: BASE_URL,
    ignoreHTTPSErrors: true,
    extraHTTPHeaders: { Referer: `${BASE_URL}/` },
    ...(user ? { storageState: storageFor(user) } : {}),
  });
}

function check(body, label) {
  assertNoPhpError(body, label);
  return body;
}

function sqlLiteral(s) {
  return "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "''") + "'";
}

function insertTask(id, content) {
  const resp = JSON.stringify({ choices: [{ message: { content } }] });
  exec(`DELETE FROM openai_task_queue WHERE id=${id}`);
  exec(
    'INSERT INTO openai_task_queue (id,user_id,task_type,solution_id,problem_id,request_body,status,response_body,error_message,create_date,update_date) VALUES ' +
      `(${id},'admin','query',0,0,'{}',2,${sqlLiteral(resp)},'',NOW(),NOW())`
  );
}

test.describe('security hardening', () => {
  test.beforeAll(() => {
    resetDatabase();
    exec('DELETE FROM contest_problem WHERE contest_id IN (1097,1098)');
    exec('DELETE FROM contest WHERE contest_id IN (1097,1098)');
    exec('DELETE FROM openai_task_queue WHERE id BETWEEN 9005 AND 9012');
  });

  test.afterAll(() => {
    exec('DELETE FROM contest_problem WHERE contest_id IN (1097,1098)');
    exec('DELETE FROM contest WHERE contest_id IN (1097,1098)');
    exec('DELETE FROM openai_task_queue WHERE id BETWEEN 9005 AND 9012');
    exec("UPDATE users SET parent_phone='' WHERE user_id='testuser'");
  });

  test('rdo_sql_is_readonly policy matrix', () => {
    const cases = [
      ['select * from problem limit 1', true],
      ['SELECT problem_id, title FROM problem WHERE problem_id=?', true],
      ['show columns from users', true],
      ['describe problem', true],
      ['with x as (select 1) select * from x', true],
      ['select 1;', true],
      ['select 1; drop table problem', false],
      ["update users set password='hacked' where user_id='admin'", false],
      ['delete from problem', false],
      ['insert into users values(1)', false],
      ['drop table users', false],
      ['select user_id,password from users', false],
      ["select * from users where authentication_string='x'", false],
      ['select problem_id from problem limit 1 /*!50000 union select 1*/', false],
      ['select 1 -- comment', false],
      ['select 1 # comment', false],
      ['select sleep(5)', false],
      ['select * from mysql.user', false],
      ["select load_file('/etc/passwd')", false],
      ['', false],
      ['   ', false],
    ];
    const phpBin = fs.existsSync(PHP_BIN) ? PHP_BIN : 'php';
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rdo-check-'));
    try {
      const runner = path.join(tmpDir, 'run.php');
      fs.writeFileSync(
        runner,
        [
          '<?php',
          '$cases = json_decode(file_get_contents($argv[2]), true);',
          'require $argv[1];',
          '$out = array();',
          'foreach ($cases as $sql) { $out[] = rdo_sql_is_readonly($sql); }',
          'echo json_encode($out);',
        ].join('\n')
      );
      const casesFile = path.join(tmpDir, 'cases.json');
      fs.writeFileSync(casesFile, JSON.stringify(cases.map((c) => c[0])));
      const phpArgs = fs.existsSync(PHP_INI) ? ['-c', PHP_INI] : [];
      const out = execFileSync(phpBin, [...phpArgs, runner, PDO_FILE, casesFile], { encoding: 'utf8' });
      const got = JSON.parse(out);
      cases.forEach(([sql, expected], i) => {
        expect(got[i], `policy for SQL: ${sql}`).toBe(expected);
      });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('aidba enforces read-only SQL and hides password columns', async ({ playwright }) => {
    const admin = await newCtx(playwright, 'admin');
    try {
      const blocked = [
        [9005, 'select user_id,password from users limit 1'],
        [9006, 'delete from problem'],
        [9007, 'select 1; drop table problem'],
        [9009, 'select problem_id from problem limit 1 /*!50000 union select 1*/'],
        [9010, "update users set password='hacked' where user_id='admin'"],
        [9011, 'select sleep(3)'],
      ];
      for (const [id, sql] of blocked) insertTask(id, sql);
      for (const [id, sql] of blocked) {
        const r = await admin.get(`/admin/aidba.php?id=${id}`);
        const b = check(await r.text(), `aidba blocked ${id}`);
        expect(b, `blocked SQL: ${sql}`).toContain('查询被安全策略拒绝');
        expect(b).not.toContain(ADMIN_HASH);
        expect(b).not.toContain('id="result"');
      }
      // the attempted UPDATE must not have changed the admin password
      expect(query("SELECT password FROM users WHERE user_id='admin'")).toBe(ADMIN_HASH);

      // select * from users is allowed, but the password column must be omitted
      insertTask(9008, 'select * from users');
      let r = await admin.get('/admin/aidba.php?id=9008');
      let b = check(await r.text(), 'aidba users table');
      expect(b).toContain('id="result"');
      expect(b).toContain('admin@localhost');
      expect(b).not.toContain(ADMIN_HASH);
      expect(b.toLowerCase()).not.toContain('<th>password</th>');

      // normal read-only query still renders
      insertTask(9012, 'select problem_id, title from problem order by problem_id limit 1');
      r = await admin.get('/admin/aidba.php?id=9012');
      b = check(await r.text(), 'aidba normal select');
      expect(b).toContain('id="result"');
      expect(b).toContain('problemt.php?id=');
    } finally {
      await admin.dispose();
    }
  });

  test('problem.php escapes contest titles in used_in_contests list', async ({ playwright }) => {
    exec(
      'INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id) VALUES ' +
        `(1097,${sqlLiteral(EVIL_TITLE)},DATE_SUB(NOW(),INTERVAL 10 MINUTE),DATE_ADD(NOW(),INTERVAL 10 MINUTE),'N','security',0,0,'',0,'','admin')`
    );
    exec(
      'INSERT INTO contest_problem (problem_id,contest_id,title,num,c_accepted,c_submit) VALUES ' +
        "(999998,1097,'X',0,0,0),(2000,1097,'A+B',1,0,0)"
    );
    const guest = await newCtx(playwright);
    const admin = await newCtx(playwright, 'admin');
    try {
      // guest: problem hidden because it is bound to an ongoing contest -> error page lists the contest
      let r = await guest.get('/problem.php?id=999998');
      let b = check(await r.text(), 'guest used_in_contests');
      expect(b).toContain(EVIL_ESCAPED);
      expect(b).not.toContain(EVIL_TITLE);

      // admin with bs3 template: problem page renders the used-in-contests label
      r = await admin.get('/problem.php?id=2000&tp=bs3');
      b = check(await r.text(), 'admin bs3 used_in_contests');
      expect(b).toContain(EVIL_ESCAPED);
      expect(b).not.toContain(EVIL_TITLE);
    } finally {
      await guest.dispose();
      await admin.dispose();
    }
  });

  test('sharecodepage memcache branch uses parameterized query', async ({ playwright }) => {
    const guest = await newCtx(playwright);
    const memStub =
      '$OJ_MEMCACHE = true;\n' +
      "if (!class_exists('Memcache')) { class Memcache { function connect($h, $p) { return true; } function get($k) { return false; } function set($k, $v, $f = 0, $t = 0) { return true; } } }\n" +
      "if (!defined('MEMCACHE_COMPRESSED')) define('MEMCACHE_COMPRESSED', 1);\n";
    try {
      await withGlobal(memStub, async () => {
        for (const sid of ['1', "1' or '1'='1"]) {
          const r = await guest.get(`/sharecodepage.php?sid=${encodeURIComponent(sid)}`);
          const b = check(await r.text(), `sharecode memcache sid=${sid}`);
          expect(r.status(), `status for sid=${sid}`).toBe(200);
          expect(b).not.toContain('error in your SQL syntax');
          expect(b).not.toContain('SQL:');
        }
      });
    } finally {
      await guest.dispose();
    }
  });

  test('phpfm config rejects unknown language values', async ({ playwright }) => {
    const pid = 9502;
    const fmDir = path.join(OJ_DATA, String(pid));
    fs.mkdirSync(fmDir, { recursive: true });
    exec(`DELETE FROM problem WHERE problem_id=${pid}`);
    exec(`INSERT INTO problem (problem_id,title) VALUES (${pid},'PHPFM E2E SEC');`);
    const admin = await newCtx(playwright, 'admin');
    const saved = fs.readFileSync(PHPFM_FILE);
    try {
      const st = JSON.parse(fs.readFileSync(storageFor('admin'), 'utf8'));
      const sess = st.cookies.find((c) => c.name === 'PHPSESSID');
      const csrf = crypto.createHmac('sha256', sess.value).update('hustoj-phpfm-csrf').digest('hex');

      const r = await admin.post(`/admin/phpfm.php?pid=${pid}&action=2`, {
        form: {
          csrf,
          action: '2',
          config_action: '2',
          newlang: '<script>alert(1)</script>',
          newerror: '1',
          newfm_root: '',
        },
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      expect(r.status(), 'phpfm config save status').toBe(200);
      const b = check(await r.text(), 'phpfm invalid lang');
      expect(b).toContain('name=newlang');
      expect(b).not.toContain('<script>alert(1)</script>');
      // persisted config (line 2 of phpfm.php) keeps a whitelisted language
      const cfgLine = fs.readFileSync(PHPFM_FILE, 'utf8').split(/\r?\n/)[1] || '';
      expect(cfgLine).not.toContain('alert(1)');
      expect(cfgLine).toMatch(/s:4:"lang";s:2:"(?:cn|en|fr1|fr2|fr3|de1|de2|de3|it1|it2|it3|it4|kr|pt|es|ru|tr|cat|nl)"/);
    } finally {
      fs.writeFileSync(PHPFM_FILE, saved);
      exec(`DELETE FROM problem WHERE problem_id=${pid}`);
      fs.rmSync(fmDir, { recursive: true, force: true });
      await admin.dispose();
    }
  });

  test('xiaoke parent/csv lookup accepts phone and escapes input', async ({ playwright }) => {
    const guest = await newCtx(playwright);
    try {
      // invalid phone is rejected
      let r = await guest.get('/xiaoke.php?mode=parent&phone=12345&student=x');
      let b = check(await r.text(), 'xiaoke invalid phone');
      expect(b).toContain('请输入 11 位有效手机号');

      // valid phone, unknown student: no match, and reflected student value is escaped
      r = await guest.get('/xiaoke.php?mode=parent&phone=13800138000&student=' + encodeURIComponent('<script>alert(1)</script>'));
      b = check(await r.text(), 'xiaoke no match');
      expect(b).toContain('未找到该手机号关联的学员');
      expect(b).not.toContain('请输入 11 位有效手机号');
      expect(b).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
      expect(b).not.toContain('<script>alert(1)</script>');

      // bind a parent phone to testuser and verify the parent page renders the student
      exec("UPDATE users SET parent_phone='13800138000' WHERE user_id='testuser'");
      r = await guest.get('/xiaoke.php?mode=parent&phone=13800138000&student=testuser');
      b = check(await r.text(), 'xiaoke parent matched');
      expect(b).toContain('测试用户');
      expect(b).not.toContain('未找到该手机号关联的学员');

      // csv export for the matched student
      r = await guest.get('/xiaoke.php?mode=csv&phone=13800138000&student=testuser');
      b = check(await r.text(), 'xiaoke csv matched');
      expect(r.status()).toBe(200);
      expect(String(r.headers()['content-type'] || '')).toContain('text/csv');
      expect(String(r.headers()['content-disposition'] || '')).toContain('xiaoke_testuser');
      expect(b).toContain('课次ID');

      // csv error path with unknown student
      r = await guest.get('/xiaoke.php?mode=csv&phone=13800138000&student=nobody');
      b = check(await r.text(), 'xiaoke csv no match');
      expect(b).toContain('未找到该手机号关联的学员');
    } finally {
      await guest.dispose();
    }
  });
});
