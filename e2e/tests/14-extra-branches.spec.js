// Deep branch coverage for the remaining root/admin/template paths:
// news pagination, header integrations (online/redis/moodle/recent), SaaS MyOJ menus,
// rich contest ranking/statistics/status views, validation branches, misc admin pages.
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

async function newCtx(playwright, user, extra = {}) {
  const o = {
    baseURL: BASE_URL,
    ignoreHTTPSErrors: true,
    extraHTTPHeaders: { Referer: `${BASE_URL}/` },
    ...extra,
  };
  if (user) o.storageState = storageFor(user);
  return playwright.request.newContext(o);
}
function checkNoPhp(body, label) {
  assertNoPhpError(body, label);
}
function withTpl(url, tpl) {
  return url + (url.includes('?') ? '&' : '?') + 'tp=' + tpl;
}
function tplExists(tpl, file) {
  return fs.existsSync(path.join(WEB_ROOT, 'template', tpl, file));
}
async function getAllOk(ctx, url, label) {
  const r = await ctx.get(url, { failOnStatusCode: false });
  const b = await r.text();
  checkNoPhp(b, label || url);
  expect(r.status(), `status ${label || url}`).toBeLessThan(500);
  return b;
}

let maxSolution = 0;
let maxNews = 0;
let maxPrinter = 0;
let origTestPw = '';
const createdDirs = [];

test.describe('deep branch coverage', () => {
  test.beforeAll(() => {
    resetDatabase();
    maxSolution = parseInt(query('SELECT COALESCE(MAX(solution_id),0) FROM solution'), 10);
    maxNews = parseInt(query('SELECT COALESCE(MAX(news_id),0) FROM news'), 10);
    maxPrinter = parseInt(query('SELECT COALESCE(MAX(printer_id),0) FROM printer'), 10);
    origTestPw = query("SELECT password FROM users WHERE user_id='testuser'");
  });

  test.afterAll(() => {
    exec('DELETE FROM contest WHERE contest_id IN (1098,1099)');
    exec('DELETE FROM contest_problem WHERE contest_id IN (1098,1099)');
    exec("DELETE FROM privilege WHERE rightstr IN ('c1098','m1098','c1099','m1099')");
    exec(`DELETE FROM solution WHERE solution_id > ${maxSolution}`);
    exec(`DELETE FROM source_code WHERE solution_id > ${maxSolution}`);
    exec(`DELETE FROM source_code_user WHERE solution_id > ${maxSolution}`);
    exec(`DELETE FROM news WHERE news_id > ${maxNews}`);
    exec(`DELETE FROM printer WHERE printer_id > ${maxPrinter}`);
    exec("UPDATE users SET starred=0 WHERE user_id IN ('admin','user2','testuser')");
    exec("UPDATE users SET email='user2@localhost' WHERE user_id='user2'");
    exec("UPDATE users SET password='" + origTestPw.replace(/'/g, "''") + "' WHERE user_id='testuser'");
    exec('DELETE FROM problem WHERE problem_id=9503');
    for (const d of createdDirs) {
      try {
        fs.rmSync(d, { recursive: true, force: true });
      } catch (e) {}
    }
    for (const d of ['SaaS', 'moodle']) {
      const p = path.join(WEB_ROOT, d);
      try {
        if (fs.existsSync(p) && fs.readdirSync(p).length === 0) fs.rmdirSync(p);
      } catch (e) {}
    }
  });

  test('index pagination, noip charts and header integration branches', async ({ playwright }) => {
    const guest = await newCtx(playwright);
    const admin = await newCtx(playwright, 'admin');
    try {
      // --- news pagination: insert enough rows so pages > 1 ---
      const newsVals = [];
      for (let i = 0; i < 12; i++) {
        newsVals.push(`('admin','E2E News ${i}','<p>news ${i}</p>',DATE_SUB(NOW(), INTERVAL ${i + 8} HOUR),0,0,'N')`);
      }
      exec('INSERT INTO news (user_id,title,content,time,importance,menu,defunct) VALUES ' + newsVals.join(','));
      const pages = parseInt(query("SELECT COUNT(*) FROM news WHERE defunct!='Y' AND title!='faqs.cn'"), 10);
      expect(pages).toBeGreaterThan(15);
      for (const tpl of TEMPLATES) {
        await getAllOk(guest, withTpl('/index.php?page=1', tpl), `index page1 ${tpl}`);
        await getAllOk(guest, withTpl('/index.php?page=2', tpl), `index page2 ${tpl}`);
      }
      await getAllOk(admin, '/index.php', 'index admin speed');
      exec(`DELETE FROM news WHERE news_id > ${maxNews}`);

      // --- non-AC-only day triggers chart_data_ac zero branch (line 108) ---
      exec("INSERT INTO solution (problem_id,user_id,nick,time,memory,in_date,result,language,ip,contest_id,valid,num,code_length,judgetime,pass_rate,first_time,lint_error,judger,remote_oj,remote_id) VALUES (1000,'testuser','测试用户',10,1024,'2030-01-01 00:10:00',5,1,'203.0.113.9',0,1,-1,10,NOW(),0.000,0,0,'LOCAL','','')");
      const b = await getAllOk(guest, '/index.php?tp=syzoj', 'index chart zero');
      expect(b).toContain('OJ_PAGE_INIT');
      exec("DELETE FROM solution WHERE ip='203.0.113.9'");

      // --- running noip contest covers index noip_contests loop ---
      exec("INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id) VALUES (1099,'E2E noip running',DATE_SUB(NOW(),INTERVAL 1 HOUR),DATE_ADD(NOW(),INTERVAL 1 HOUR),'N','d',0,0,'',0,'','admin')");
      await getAllOk(guest, '/index.php?tp=syzoj', 'index noip running');
      exec('DELETE FROM contest WHERE contest_id=1099');

      // --- header branches: online, redis (miss then hit), recent contest, moodle ---
      const moodleDir = path.join(WEB_ROOT, 'moodle');
      let madeMoodle = false;
      if (!fs.existsSync(moodleDir)) {
        fs.mkdirSync(moodleDir);
        madeMoodle = true;
      }
      try {
        const redisStubMiss = `
if (!class_exists('Redis')) {
  class Redis {
    function connect($h, $p) { return true; }
    function auth($p) { return true; }
    function exists($k) { return false; }
    function get($k) { return false; }
    function set($k, $v) { return true; }
    function expire($k, $t) { return true; }
    function close() {}
  }
}`;
        await withGlobal(
          '$OJ_ONLINE = true;\n$OJ_MENU_NEWS = true;\n$OJ_REDIS = true;\n$OJ_REDISAUTH = "e2e";\n$OJ_RECENT_CONTEST = "http://example.test/contests.json";\n' + redisStubMiss,
          async () => {
            for (const tpl of TEMPLATES) {
              await getAllOk(guest, withTpl('/index.php', tpl), `header online/redis miss ${tpl}`);
            }
          }
        );
        const redisStubHit = `
if (!class_exists('Redis')) {
  class Redis {
    function connect($h, $p) { return true; }
    function auth($p) { return true; }
    function exists($k) { return true; }
    function get($k) { return "<a class='item' href='/'>news</a>"; }
    function set($k, $v) { return true; }
    function expire($k, $t) { return true; }
    function close() {}
  }
}`;
        await withGlobal(
          '$OJ_MENU_NEWS = true;\n$OJ_REDIS = true;\n$OJ_RECENT_CONTEST = "http://example.test/contests.json";\n' + redisStubHit,
          async () => {
            for (const tpl of TEMPLATES) {
              await getAllOk(guest, withTpl('/index.php', tpl), `header redis hit ${tpl}`);
            }
          }
        );
      } finally {
        if (madeMoodle) {
          try {
            fs.rmdirSync(moodleDir);
          } catch (e) {}
        }
      }
    } finally {
      await guest.dispose();
      await admin.dispose();
    }
  });

  test('SaaS MyOJ forms, login_user_id menus and init SaaS branches', async ({ playwright }) => {
    const saasConf = path.join(WEB_ROOT, 'SaaS', 'my.hustoj.com.php');
    const saasDir = path.dirname(saasConf);
    const hostOpts = { extraHTTPHeaders: { Referer: `${BASE_URL}/`, Host: 'my.hustoj.com' } };
    await withGlobal('$OJ_SaaS_ENABLE = true;\n$DOMAIN = "my.hustoj.com";\n$domain = "my.hustoj.com";', async () => {
      const guest = await newCtx(playwright, null, hostOpts);
      const loginUnderHost = async (userId) => {
        const c = await newCtx(playwright, null, hostOpts);
        await c.get('/loginpage.php');
        const r = await c.post('/login.php', {
          form: { user_id: userId, password: md5('root123'), submit: '1' },
          failOnStatusCode: false,
        });
        checkNoPhp(await r.text(), `saas login ${userId}`);
        return c;
      };
      const user = await loginUnderHost('testuser');
      const admin = await loginUnderHost('admin');
      try {
        // missing SaaS conf file -> init else-branch echo
        if (fs.existsSync(saasConf)) fs.unlinkSync(saasConf);
        await getAllOk(guest, '/index.php', 'saas no conf index');
        // create conf file -> require branch
        if (!fs.existsSync(saasDir)) fs.mkdirSync(saasDir, { recursive: true });
        fs.writeFileSync(saasConf, '<?php\n');
        await getAllOk(guest, '/index.php', 'saas with conf index');

        for (const tpl of TEMPLATES) {
          const b = await getAllOk(user, withTpl('/modifypage.php', tpl), `saas modifypage ${tpl}`);
          if (tpl === 'syzoj') expect(b).toContain('My OJ');
        }
        const menuTpls = TEMPLATES.filter((t) => tplExists(t, 'login_user_id.php'));
        expect(menuTpls.length).toBeGreaterThanOrEqual(10);
        for (const tpl of menuTpls) {
          const url = `/template/${tpl}/login_user_id.php`;
          await getAllOk(guest, url, `login_user_id guest ${tpl}`);
          const ub = await getAllOk(user, url, `login_user_id user ${tpl}`);
          if (tpl === 'syzoj') expect(ub).toContain('MyOJ');
          await getAllOk(admin, url, `login_user_id admin ${tpl}`);
        }
      } finally {
        await guest.dispose();
        await user.dispose();
        await admin.dispose();
        try {
          if (fs.existsSync(saasConf)) fs.unlinkSync(saasConf);
          if (fs.existsSync(saasDir) && fs.readdirSync(saasDir).length === 0) fs.rmdirSync(saasDir);
        } catch (e) {}
      }
    });
  });

  test('rich contest ranking, statistics, status, user_set_ip and contestrank variants', async ({ playwright }) => {
    exec("INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id) VALUES (1098,'E2E Rich Contest',DATE_SUB(NOW(),INTERVAL 180 MINUTE),DATE_SUB(NOW(),INTERVAL 60 MINUTE),'N','rich contest',1,0,'e2e',0,'','admin')");
    exec("INSERT INTO contest_problem (problem_id,contest_id,title,num,c_accepted,c_submit) VALUES (1000,1098,'A',0,0,0),(1001,1098,'B',1,0,0),(1002,1098,'C',2,0,0)");
    exec("INSERT INTO privilege (user_id,rightstr,valuestr,defunct) VALUES ('testuser','m1098','true','N'),('testuser','c1098','true','N'),('admin','c1098','true','N'),('user2','c1098','true','N'),('teacher','c1098','true','N')");
    const solCols = '(problem_id,user_id,nick,time,memory,in_date,result,language,ip,contest_id,valid,num,code_length,judgetime,pass_rate,first_time,lint_error,judger,remote_oj,remote_id)';
    const solVals = [
      "(1000,'user2','用户二',300,1024,DATE_SUB(NOW(),INTERVAL 172 MINUTE),7,1,'127.0.0.1',1098,1,0,100,NOW(),0.500,0,0,'LOCAL','','')",
      "(1000,'user2','用户二',200,1024,DATE_SUB(NOW(),INTERVAL 170 MINUTE),4,1,'127.0.0.1',1098,1,0,100,NOW(),1.000,1,0,'LOCAL','','')",
      "(1001,'user2','用户二',200,1024,DATE_SUB(NOW(),INTERVAL 160 MINUTE),4,1,'127.0.0.1',1098,1,1,100,NOW(),1.000,1,0,'LOCAL','','')",
      "(1000,'admin','管理员',300,1024,DATE_SUB(NOW(),INTERVAL 176 MINUTE),7,1,'127.0.0.1',1098,1,0,100,NOW(),0.400,0,0,'LOCAL','','')",
      "(1000,'admin','管理员',300,1024,DATE_SUB(NOW(),INTERVAL 175 MINUTE),7,1,'127.0.0.1',1098,1,0,100,NOW(),0.800,0,0,'LOCAL','','')",
      "(1000,'admin','管理员',200,1024,DATE_SUB(NOW(),INTERVAL 165 MINUTE),4,1,'127.0.0.1',1098,1,0,100,NOW(),1.000,1,0,'LOCAL','','')",
      "(1002,'admin','管理员',300,1024,DATE_SUB(NOW(),INTERVAL 158 MINUTE),5,1,'127.0.0.1',1098,1,2,100,NOW(),0.970,0,0,'LOCAL','','')",
      "(1002,'admin','管理员',200,1024,DATE_SUB(NOW(),INTERVAL 155 MINUTE),4,1,'127.0.0.1',1098,1,2,100,NOW(),1.000,1,0,'LOCAL','','')",
      "(1001,'teacher','教练',300,1024,DATE_SUB(NOW(),INTERVAL 178 MINUTE),7,1,'127.0.0.1',1098,1,1,100,NOW(),0.500,0,0,'LOCAL','','')",
      "(1001,'teacher','教练',200,1024,DATE_SUB(NOW(),INTERVAL 150 MINUTE),4,1,'127.0.0.1',1098,1,1,100,NOW(),1.000,1,0,'LOCAL','','')",
      "(1000,'testuser','测试用户',200,1024,DATE_SUB(NOW(),INTERVAL 140 MINUTE),4,1,'127.0.0.1',1098,1,0,100,NOW(),1.000,1,0,'LOCAL','','')",
    ];
    exec(`INSERT INTO solution ${solCols} VALUES ${solVals.join(',')}`);
    // extra noip running contest for contestrank5/oi warning paths
    exec("INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id) VALUES (1099,'E2E noip rank',DATE_SUB(NOW(),INTERVAL 30 MINUTE),DATE_ADD(NOW(),INTERVAL 30 MINUTE),'N','d',0,0,'',0,'','admin')");
    exec("INSERT INTO contest_problem (problem_id,contest_id,title,num,c_accepted,c_submit) VALUES (2000,1099,'A',0,0,0)");

    const admin = await newCtx(playwright, 'admin');
    const guest = await newCtx(playwright);
    const teacher = await newCtx(playwright, 'teacher');
    try {
      await withGlobal('$OJ_RANK_LOCK_PERCENT = 0.2;', async () => {
        for (const tpl of TEMPLATES) {
          await getAllOk(admin, withTpl('/contestrank.php?cid=1098&user_id=user2', tpl), `rank ${tpl}`);
          await getAllOk(admin, withTpl('/contestrank-oi.php?cid=1098&user_id=user2', tpl), `rank-oi ${tpl}`);
          await getAllOk(admin, withTpl('/contestrank4.php?cid=1098&user_id=user2', tpl), `rank4 ${tpl}`);
          await getAllOk(admin, withTpl('/contestrank5.php?cid=1098&user_id=user2', tpl), `rank5 ${tpl}`);
          if (tplExists(tpl, 'conteststatistics.php')) {
            let r = await admin.post(withTpl('/conteststatistics.php?cid=1098', tpl), { form: { password: 'e2e' }, maxRedirects: 0, failOnStatusCode: false });
            checkNoPhp(await r.text(), `statistics post ${tpl}`);
            expect(r.status()).toBeLessThan(500);
            await getAllOk(guest, withTpl('/conteststatistics.php?cid=1098', tpl), `statistics guest ${tpl}`);
          }
          if (tplExists(tpl, 'user_set_ip.php')) {
            await getAllOk(admin, withTpl('/user_set_ip.php?cid=1098&uid=testuser', tpl), `user_set_ip ended ${tpl}`);
            await getAllOk(admin, withTpl('/user_set_ip.php?cid=1002', tpl), `user_set_ip future ${tpl}`);
          }
          if (tplExists(tpl, 'status.php')) {
            let r = await admin.post(withTpl('/status.php?cid=1098', tpl), { form: { password: 'e2e' }, maxRedirects: 0, failOnStatusCode: false });
            checkNoPhp(await r.text(), `status cid post ${tpl}`);
            expect(r.status()).toBeLessThan(500);
            await getAllOk(admin, withTpl('/status.php?cid=1098&showsim=60&prevtop=10', tpl), `status cid get ${tpl}`);
          }
        }
        // root contestrank2/3/xls and down headers
        for (const page of ['contestrank.xls.php', 'contestrank2.php', 'contestrank3.php']) {
          for (const tpl of TEMPLATES) {
            if (!tplExists(tpl, page)) continue;
            await getAllOk(admin, withTpl(`/${page}?cid=1098&lock_percent=0.5`, tpl), `${page} ${tpl}`);
          }
        }
        await getAllOk(admin, '/contestrank.php?cid=1098&down=1', 'rank down');
        await getAllOk(admin, '/contestrank-oi.php?cid=1098&down=1', 'rank-oi down');

        // error branches
        await getAllOk(admin, '/contestrank-oi.php?cid=99999', 'rank-oi missing');
        await getAllOk(admin, '/contestrank-oi.php?cid=1002', 'rank-oi pending');
        await getAllOk(admin, '/contestrank5.php?cid=99999', 'rank5 missing');
        await getAllOk(admin, '/contestrank5.php?cid=1002', 'rank5 pending');
        await getAllOk(guest, '/contestrank5.php?cid=1099', 'rank5 noip');
        await getAllOk(guest, '/contestrank-oi.php?cid=1099', 'rank-oi noip');
        await getAllOk(guest, '/conteststatistics.php?cid=99999', 'statistics missing');
      });

      // status root branches: starred user, source browser compare, sim display
      exec("UPDATE users SET starred=1 WHERE user_id='admin'");
      try {
        await getAllOk(guest, '/status.php?showsim=60', 'status guest sim');
        await getAllOk(admin, '/status.php?showsim=60', 'status admin sim');
        await getAllOk(teacher, '/status.php?showsim=60', 'status teacher sim');
        await getAllOk(teacher, '/status.php?user_id=testuser', 'status teacher filter');
      } finally {
        exec("UPDATE users SET starred=0 WHERE user_id='admin'");
      }
    } finally {
      await admin.dispose();
      await guest.dispose();
      await teacher.dispose();
      exec('DELETE FROM contest_problem WHERE contest_id IN (1098,1099)');
      exec('DELETE FROM privilege WHERE rightstr IN (\'c1098\',\'m1098\')');
      exec('DELETE FROM contest WHERE contest_id IN (1098,1099)');
      exec(`DELETE FROM solution WHERE solution_id > ${maxSolution}`);
    }
  });

  test('root validation branches: modify, submitpage, ranklist, sharecode, register/lostpassword', async ({ playwright }) => {
    const user = await newCtx(playwright, 'testuser');
    const teacher = await newCtx(playwright, 'teacher');
    const guest = await newCtx(playwright);
    const admin = await newCtx(playwright, 'admin');
    let r;
    try {
      // --- modify.php validation ---
      await withGlobal('$OJ_EXAM_CONTEST_ID = 9999;', async () => {
        r = await user.post('/modify.php', { form: { email: 'test@localhost', school: 'HUSTOJ', nick: '测试用户', opassword: 'root123', npassword: '', rptpassword: '' }, maxRedirects: 0 });
        checkNoPhp(await r.text(), 'modify exam');
      });
      const longStr = 'x'.repeat(110);
      const baseModify = { email: 'test@localhost', school: 'HUSTOJ', nick: '测试用户', opassword: 'root123', npassword: '', rptpassword: '' };
      const mods = [
        { ...baseModify, nick: longStr },
        { ...baseModify, npassword: 'abc', rptpassword: 'abc' },
        { ...baseModify, npassword: 'Abcd1234!', rptpassword: 'Other1234!' },
        { ...baseModify, school: longStr },
        { ...baseModify, email: longStr + '@x.com' },
        { ...baseModify, school: '学校傻逼' },
        { ...baseModify, nick: '傻逼' },
      ];
      for (const form of mods) {
        r = await user.post('/modify.php', { form, maxRedirects: 0 });
        checkNoPhp(await r.text(), 'modify validation');
      }
      // nick immutable branch (writes password hash back to the same plaintext)
      await withGlobal('$OJ_NICK_IMMUTABLE = true;', async () => {
        r = await user.post('/modify.php', { form: { ...baseModify, nick: 'ignored' }, maxRedirects: 0 });
        checkNoPhp(await r.text(), 'modify immutable');
      });
      exec("UPDATE users SET password='" + origTestPw.replace(/'/g, "''") + "' WHERE user_id='testuser'");

      // --- submitpage.php sid branches ---
      await getAllOk(guest, '/submitpage.php', 'submitpage guest');
      await getAllOk(user, '/submitpage.php?sid=1', 'submitpage sid using-contest error');
      await getAllOk(teacher, '/submitpage.php?sid=11', 'submitpage sid source_browser');
      await getAllOk(user, '/submitpage.php?sid=9', 'submitpage sid ended contest');
      await withGlobal('$OJ_EXAM_CONTEST_ID = 9999;', async () => {
        await getAllOk(user, '/submitpage.php?sid=9', 'submitpage sid exam error');
      });

      // --- ranklist params and noip warning ---
      for (const q of ['?scope=d&pre=1', '?scope=w&pre=1', '?scope=m&pre=1', '?pre=1', '?scope=bad&start=0']) {
        await getAllOk(guest, '/ranklist.php' + q, `ranklist ${q}`);
      }
      exec("INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id) VALUES (1099,'E2E noip ranklist',DATE_SUB(NOW(),INTERVAL 10 MINUTE),DATE_ADD(NOW(),INTERVAL 10 MINUTE),'N','d',0,0,'',0,'','admin')");
      let b = await getAllOk(guest, '/ranklist.php', 'ranklist noip');
      exec('DELETE FROM contest WHERE contest_id=1099');

      // --- sharecodepage branches ---
      await withGlobal('$OJ_SHARE_CODE = false;', async () => {
        b = await getAllOk(guest, '/sharecodepage.php', 'sharecode disabled');
      });
      b = await getAllOk(guest, '/sharecodepage.php?tp=syzoj', 'sharecode guest fallback');
      b = await getAllOk(guest, '/sharecodepage.php?sid=1', 'sharecode guest sid');
      const memStub =
        '$OJ_MEMCACHE = true;\n' +
        "if (!class_exists('Memcache')) { class Memcache { function connect($h, $p) { return true; } function get($k) { return false; } function set($k, $v, $f = 0, $t = 0) { return true; } } }\n" +
        "if (!defined('MEMCACHE_COMPRESSED')) define('MEMCACHE_COMPRESSED', 1);\n";
      await withGlobal(memStub, async () => {
        await getAllOk(guest, '/sharecodepage.php?sid=1', 'sharecode memcache sid');
      });

      // --- registerpage vcode branch ---
      await withGlobal('$OJ_VCODE = true;', async () => {
        for (const tpl of TEMPLATES) {
          await getAllOk(guest, withTpl('/registerpage.php', tpl), `registerpage vcode ${tpl}`);
        }
      });

      // --- lostpassword SMTP warning branches ---
      await withGlobal("$SMTP_USER = 'mailer@qq.com';", async () => {
        for (const tpl of TEMPLATES) {
          await getAllOk(admin, withTpl('/lostpassword.php', tpl), `lostpassword smtp ${tpl}`);
        }
      });

      // --- userinfo qq avatar + plist blocks ---
      exec("UPDATE users SET email='123456@qq.com' WHERE user_id='user2'");
      try {
        for (const tpl of TEMPLATES) {
          b = await getAllOk(user, withTpl('/userinfo.php?user=user2', tpl), `userinfo qq ${tpl}`);
          if (tpl === 'syzoj') expect(b).toContain('qlogo.cn');
        }
      } finally {
        exec("UPDATE users SET email='user2@localhost' WHERE user_id='user2'");
      }

      // --- printer list rows (match school prefix pattern) ---
      exec("INSERT INTO printer (user_id,in_date,status,content) VALUES ('HUSTOJ_e2e',NOW(),0,'E2E admin print')");
      const pid = parseInt(query("SELECT MAX(printer_id) FROM printer WHERE content='E2E admin print'"), 10);
      try {
        for (const tpl of TEMPLATES) {
          if (!tplExists(tpl, 'printer_list.php')) continue;
          b = await getAllOk(admin, withTpl(`/printer.php?id=${pid}`, tpl), `printer list row ${tpl}`);
          expect(b).toContain('HUSTOJ_e2e');
        }
      } finally {
        exec('DELETE FROM printer WHERE content=\'E2E admin print\'');
      }

      // --- problemset admin link and problem template branches ---
      for (const tpl of TEMPLATES) {
        b = await getAllOk(admin, withTpl('/problemset.php?page=1', tpl), `problemset admin ${tpl}`);
        if (tpl === 'syzoj') expect(b).toContain('problem_df_change.php');
      }
      exec("INSERT INTO problem (problem_id,title,description,input,output,sample_input,sample_output,spj,hint,source,in_date,time_limit,memory_limit,defunct,accepted,submit,solved,coin) VALUES (9503,'E2E File Problem','md auto_select <vector>','i','o','1','2',0,'','http://example.com/tag normal','2026-01-01 00:00:00',1,128,'N',0,0,0,0)");
      const pdir = path.join(DATA_ROOT, '9503');
      fs.mkdirSync(pdir, { recursive: true });
      createdDirs.push(pdir);
      fs.writeFileSync(path.join(pdir, 'output.name'), 'Main.cpp\n');
      try {
        await withGlobal('$OJ_AINO = true;', async () => {
          for (const tpl of TEMPLATES) {
            b = await getAllOk(user, withTpl('/problem.php?id=9503', tpl), `problem file/ain/cat ${tpl}`);
            if (tpl === 'syzoj') expect(b).toContain('文件名');
          }
        });
        for (const tpl of TEMPLATES) {
          b = await getAllOk(admin, withTpl('/problem.php?cid=1000&pid=0', tpl), `problem admin global record ${tpl}`);
        }
      } finally {
        exec('DELETE FROM problem WHERE problem_id=9503');
        try {
          fs.rmSync(pdir, { recursive: true, force: true });
        } catch (e) {}
      }
    } finally {
      await user.dispose();
      await teacher.dispose();
      await guest.dispose();
      await admin.dispose();
    }
  });

  test('admin ranklist_export, watch and misc admin branches', async ({ playwright }) => {
    const admin = await newCtx(playwright, 'admin');
    const guest = await newCtx(playwright);
    try {
      // ranklist_export variants
      for (const q of ['?scope=d&prefix=test&start=0', '?scope=w', '?scope=m', '?scope=bad', '?start=10', '?prefix=bad!name']) {
        await getAllOk(admin, '/admin/ranklist_export.php' + q, `ranklist_export ${q}`);
      }
      exec("INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id) VALUES (1099,'E2E noip export',DATE_SUB(NOW(),INTERVAL 10 MINUTE),DATE_ADD(NOW(),INTERVAL 10 MINUTE),'N','d',0,0,'',0,'','admin')");
      await getAllOk(admin, '/admin/ranklist_export.php', 'ranklist_export noip');
      exec('DELETE FROM contest WHERE contest_id=1099');

      // watch.php: json + html + note text with synthetic history
      const logfile = path.join(os.tmpdir(), 'watchlog');
      let savedLog = null;
      if (fs.existsSync(logfile)) savedLog = fs.readFileSync(logfile);
      try {
        const nowMs = Date.now();
        const hist = [];
        for (let i = 0; i < 12; i++) {
          hist.push([10 + i, 100, 0, 5, nowMs - 120000 + i * 1000, 1500, 8]);
        }
        fs.writeFileSync(logfile, JSON.stringify(hist));
        await getAllOk(admin, '/admin/watch.php?json=1', 'watch json');
        let b = await getAllOk(admin, '/admin/watch.php', 'watch html');
        expect(b).toContain('CPU');
        await getAllOk(admin, '/admin/watch.php?notext=1', 'watch notext');
        await getAllOk(guest, '/admin/watch.php', 'watch guest denied');
      } finally {
        try {
          if (savedLog !== null) fs.writeFileSync(logfile, savedLog);
          else if (fs.existsSync(logfile)) fs.unlinkSync(logfile);
        } catch (e) {}
      }
    } finally {
      await admin.dispose();
      await guest.dispose();
    }
  });
});
