// Additional deep branch coverage: contest access/personal limit/registration,
// submitpage/download/showsource/suspect, forum/mail/thread, ranking/status templates,
// and remaining root/admin/cache/register branches.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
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
async function loginFresh(playwright, user, pass = 'root123', extra = {}) {
  const ctx = await newCtx(playwright, null, extra);
  await ctx.get('/loginpage.php');
  const r = await ctx.post('/login.php', {
    form: { user_id: user, password: md5(pass), submit: '1' },
    failOnStatusCode: false,
  });
  const b = await r.text();
  assertNoPhpError(b, `loginFresh ${user}`);
  return ctx;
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
async function getAllOk(ctx, url, label, opts = {}) {
  const r = await ctx.get(url, { failOnStatusCode: false, ...opts });
  const b = await r.text();
  checkNoPhp(b, label || url);
  expect(r.status(), `status ${label || url}`).toBeLessThan(500);
  return b;
}
async function postNoPhp(ctx, url, form, label, opts = {}) {
  const r = await ctx.post(url, { form, failOnStatusCode: false, maxRedirects: 0, ...opts });
  const b = await r.text();
  checkNoPhp(b, label || url);
  expect(r.status(), `status ${label || url}`).toBeLessThan(500);
  return { r, b };
}

let maxSolution = 0;
let maxTopic = 0;
let maxReply = 0;
let maxMail = 0;
let maxShare = 0;
let maxLoginLog = 0;
let origTestPw = '';
const createdDirs = [];

function insertSolution(fields) {
  const cols = '(problem_id,user_id,nick,time,memory,in_date,result,language,ip,contest_id,valid,num,code_length,judgetime,pass_rate,first_time,lint_error,judger,remote_oj,remote_id)';
  exec(`INSERT INTO solution ${cols} VALUES ${fields}`);
  return parseInt(query('SELECT MAX(solution_id) FROM solution'), 10);
}

test.describe('deep branch coverage round 2', () => {
  test.beforeAll(() => {
    resetDatabase();
    maxSolution = parseInt(query('SELECT COALESCE(MAX(solution_id),0) FROM solution'), 10);
    maxTopic = parseInt(query('SELECT COALESCE(MAX(tid),0) FROM topic'), 10);
    maxReply = parseInt(query('SELECT COALESCE(MAX(rid),0) FROM reply'), 10);
    maxMail = parseInt(query('SELECT COALESCE(MAX(mail_id),0) FROM mail'), 10);
    maxShare = parseInt(query('SELECT COALESCE(MAX(share_id),0) FROM share_code'), 10);
    maxLoginLog = parseInt(query('SELECT COALESCE(MAX(log_id),0) FROM loginlog'), 10);
    origTestPw = query("SELECT password FROM users WHERE user_id='testuser'");
    exec("DELETE FROM loginlog WHERE password IN ('c1005')");
  });

  test.afterAll(() => {
    exec('DELETE FROM contest WHERE contest_id BETWEEN 1090 AND 1099');
    exec('DELETE FROM contest_problem WHERE contest_id BETWEEN 1090 AND 1099');
    exec("DELETE FROM privilege WHERE rightstr IN ('c1006','c1094','m1094') OR user_id LIKE 'e2e_reg%'");
    exec(`DELETE FROM solution WHERE solution_id > ${maxSolution}`);
    exec(`DELETE FROM source_code WHERE solution_id > ${maxSolution}`);
    exec(`DELETE FROM source_code_user WHERE solution_id > ${maxSolution}`);
    exec(`DELETE FROM topic WHERE tid > ${maxTopic}`);
    exec(`DELETE FROM reply WHERE rid > ${maxReply}`);
    exec(`DELETE FROM mail WHERE mail_id > ${maxMail}`);
    exec(`DELETE FROM share_code WHERE share_id > ${maxShare}`);
    exec(`DELETE FROM loginlog WHERE log_id > ${maxLoginLog} OR password='c1005'`);
    exec("DELETE FROM users WHERE user_id LIKE 'e2e_reg%'");
    exec("UPDATE users SET password='" + origTestPw.replace(/'/g, "''") + "' WHERE user_id='testuser'");
    exec("DELETE FROM problem WHERE problem_id BETWEEN 9500 AND 9599");
    exec("DELETE FROM sim WHERE s_id > " + maxSolution);
    for (const d of createdDirs) {
      try {
        fs.rmSync(d, { recursive: true, force: true });
      } catch (e) {}
    }
  });

  test('contest access, personal limit, registration and suspect list', async ({ playwright }) => {
    const guest = await newCtx(playwright);
    const admin = await newCtx(playwright, 'admin');
    const user = await newCtx(playwright, 'testuser');
    const user2 = await newCtx(playwright, 'user2');
    try {
      // --- contest password POST on private contest ---
      let r = await guest.post('/contest.php?cid=1003', { form: { password: 'secret' }, failOnStatusCode: false, maxRedirects: 0 });
      checkNoPhp(await r.text(), 'contest 1003 password');
      await getAllOk(guest, '/contest.php?cid=1003', 'contest 1003 with session');

      // --- closed contest (admin vs guest) ---
      await getAllOk(guest, '/contest.php?cid=1008', 'contest 1008 guest');
      await getAllOk(admin, '/contest.php?cid=1008', 'contest 1008 admin');

      // --- noip running contest with problem 2000 (hide ? for normal users) ---
      exec("INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id) VALUES (1099,'E2E noip hide',DATE_SUB(NOW(),INTERVAL 1 HOUR),DATE_ADD(NOW(),INTERVAL 1 HOUR),'N','d',0,0,'',0,'','admin')");
      exec("INSERT INTO contest_problem (problem_id,contest_id,title,num,c_accepted,c_submit) VALUES (2000,1099,'A',0,0,0)");
      let b = await getAllOk(guest, '/contest.php?cid=1099', 'contest 1099 guest');
      expect(b).toContain('?');
      await getAllOk(user, '/contest.php?cid=1099', 'contest 1099 user');

      // --- ended contest problem reused by future contest -> hidden title ---
      exec("INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id) VALUES (1096,'E2E future reuse',DATE_ADD(NOW(),INTERVAL 1 DAY),DATE_ADD(NOW(),INTERVAL 2 DAY),'N','d',0,0,'',0,'','admin')");
      exec("INSERT INTO contest_problem (problem_id,contest_id,title,num,c_accepted,c_submit) VALUES (2100,1096,'A',0,0,0)");
      b = await getAllOk(guest, '/contest.php?cid=1001', 'contest 1001 reused future');
      expect(b).toContain('--using in another private contest--');
      await getAllOk(admin, '/contest.php?cid=1001', 'contest 1001 admin');
      exec('DELETE FROM contest_problem WHERE contest_id=1096');
      exec('DELETE FROM contest WHERE contest_id=1096');

      // --- personal limited contest page (current code resets view_description, so just render) ---
      await getAllOk(user, '/contest.php?cid=1005', 'contest 1005 user');

      // --- contest list branches: keyword, my, empty title, valuestr null, register status ---
      exec("INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id) VALUES (1095,'',DATE_SUB(NOW(),INTERVAL 1 HOUR),DATE_ADD(NOW(),INTERVAL 1 HOUR),'N','d',3,0,'',0,'','admin')");
      exec("INSERT INTO privilege (user_id,rightstr,valuestr,defunct) VALUES ('testuser','p1000','',  'N')");
      try {
        await getAllOk(guest, '/contest.php', 'contest list');
        await getAllOk(guest, '/contest.php?page=2', 'contest list page2');
        await getAllOk(user, '/contest.php?my=1', 'contest list my');
        b = await getAllOk(guest, '/contest.php', 'contest list register required');
        expect(b).toContain('1095');
        r = await guest.post('/contest.php', { form: { keyword: 'E2E' }, failOnStatusCode: false, maxRedirects: 0 });
        checkNoPhp(await r.text(), 'contest list keyword');
        await getAllOk(guest, '/contest.php?keyword=x', 'contest list keyword get');
      } finally {
        exec("DELETE FROM privilege WHERE user_id='testuser' AND rightstr='p1000'");
      }

      // --- register private=3 contest with postkey ---
      let page = await getAllOk(user2, '/contest_register.php?cid=1006', 'register page 1006');
      let m = /name=["']?postkey["']?\s+value=["']([^"']+)["']/.exec(page) || /value=["']([^"']+)["']\s+name=["']?postkey["']?/.exec(page);
      if (!m) {
        page = await getAllOk(user2, '/contest_register.php?cid=1006&tp=bs3', 'register page 1006 bs3');
        m = /name=["']?postkey["']?\s+value=["']([^"']+)["']/.exec(page);
      }
      expect(m, 'postkey hidden field').toBeTruthy();
      const postkey = m[1];
      r = await user2.post('/contest_register.php?cid=1006', {
        form: { cid: '1006', postkey },
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      checkNoPhp(await r.text(), 'register post 1006');
      expect(r.status()).toBeLessThan(500);
      await getAllOk(user2, '/contest_register.php?cid=1006&registered=1', 'register done page');
      b = await getAllOk(user2, '/contest.php?my=1', 'contest list registered');
      expect(b).toContain('1006');
      await getAllOk(user2, '/contest_register.php?cid=1003', 'register non-registerable');
      await getAllOk(guest, '/contest_register.php?cid=1006', 'register guest');
      await getAllOk(guest, '/contest_register.php?cid=99999', 'register missing');
      await getAllOk(guest, '/contest_register.php?cid=0', 'register invalid');

      // --- suspect_list branches ---
      await getAllOk(admin, '/suspect_list.php?cid=1003', 'suspect 1003 form');
      r = await admin.post('/suspect_list.php?cid=1003', { form: { password: 'secret' }, failOnStatusCode: false, maxRedirects: 0 });
      checkNoPhp(await r.text(), 'suspect 1003 post');
      await getAllOk(admin, '/suspect_list.php?cid=1008', 'suspect closed admin');
      exec("INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id) VALUES (1094,'E2E private owner',DATE_SUB(NOW(),INTERVAL 1 HOUR),DATE_ADD(NOW(),INTERVAL 1 HOUR),'N','d',1,0,'pw',0,'','testuser')");
      await getAllOk(user, '/suspect_list.php?cid=1094', 'suspect private owner');
      exec('DELETE FROM contest WHERE contest_id=1094');
    } finally {
      exec('DELETE FROM contest_problem WHERE contest_id BETWEEN 1090 AND 1099');
      exec('DELETE FROM contest WHERE contest_id BETWEEN 1090 AND 1099');
      await guest.dispose();
      await admin.dispose();
      await user.dispose();
      await user2.dispose();
    }
  });

  test('submitpage sid, download, showsource and showsource2 branches', async ({ playwright }) => {
    const guest = await newCtx(playwright);
    const user = await newCtx(playwright, 'testuser');
    const teacher = await newCtx(playwright, 'teacher');
    const user2 = await newCtx(playwright, 'user2');
    const admin = await newCtx(playwright, 'admin');
    try {
      // --- submitpage with id+sid ---
      let b = await getAllOk(guest, '/submitpage.php?id=1000', 'submitpage id only');
      await getAllOk(user, '/submitpage.php?id=1000&sid=1', 'submitpage sid using contest');
      await getAllOk(user, '/submitpage.php?id=1000&sid=9', 'submitpage sid ended contest');
      await getAllOk(user, '/submitpage.php?id=1000&sid=11', 'submitpage sid practice locked');
      await getAllOk(teacher, '/submitpage.php?id=1000&sid=11', 'submitpage sid source_browser');
      b = await getAllOk(user, '/submitpage.php?id=1000&sid=9', 'submitpage sid referer status', { headers: { Referer: `${BASE_URL}/status.php` } });
      await withGlobal('$OJ_EXAM_CONTEST_ID = 9999;', async () => {
        await getAllOk(user, '/submitpage.php?id=1000&sid=9', 'submitpage sid exam');
        await getAllOk(user, '/submitpage.php?cid=1000&pid=0', 'submitpage cid pid exam');
      });

      // --- download branches ---
      // guest sample.zip success for running contest problem
      let dr = await guest.get('/download.php?id=1000', { failOnStatusCode: false });
      expect(dr.status()).toBeLessThan(500);
      expect(dr.headers()['content-type'] || '').toContain('zip');
      // sample.zip missing path for visible problem without data files
      await withGlobal('$OJ_FREE_PRACTICE = true;', async () => {
        b = await getAllOk(guest, '/download.php?id=1001', 'download sample missing');
        expect(b).toContain('Sample zip not found');
      });
      // private contest problem denied for guest
      b = await getAllOk(guest, '/download.php?id=4000', 'download private denied');
      expect(b).toContain('No such problem or access denied');
      // subnet restricted running contest
      exec("INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id) VALUES (1097,'E2E subnet',DATE_SUB(NOW(),INTERVAL 1 HOUR),DATE_ADD(NOW(),INTERVAL 1 HOUR),'N','d',0,0,'',0,'192.168.0.0/16','admin')");
      exec("INSERT INTO contest_problem (problem_id,contest_id,title,num,c_accepted,c_submit) VALUES (5000,1097,'A',0,0,0)");
      b = await getAllOk(guest, '/download.php?id=5000', 'download subnet denied');
      expect(b).toContain('No such problem or access denied');
      exec('DELETE FROM contest_problem WHERE contest_id=1097');
      exec('DELETE FROM contest WHERE contest_id=1097');
      // login required sample zip
      await withGlobal('$OJ_SAMPLE_ZIP_LOGIN = true;', async () => {
        b = await getAllOk(guest, '/download.php?id=1000', 'download sample login');
        expect(b).toContain('Please login first');
      });
      // free practice ignores contest restriction (problem without data dir)
      await withGlobal('$OJ_FREE_PRACTICE = true;', async () => {
        b = await getAllOk(guest, '/download.php?id=1003', 'download free practice');
        expect(b).toContain('Sample zip not found');
      });
      // coin zero
      b = await getAllOk(user2, '/download.php?sid=1&name=1', 'download no coin');
      expect(b).toMatch(/NO_COIN|积分|金币|coin/i);
      // invalid name
      b = await getAllOk(user, '/download.php?sid=1&name=bad!name', 'download invalid name');
      expect(b).toContain('Invalid file name');
      // success download existing test data
      const p1000 = path.join(DATA_ROOT, '1000');
      fs.writeFileSync(path.join(p1000, '1.in'), '1 2\n');
      fs.writeFileSync(path.join(p1000, '1.out'), '3\n');
      try {
        let r = await user.get('/download.php?sid=1&name=1', { failOnStatusCode: false });
        expect(r.status()).toBeLessThan(500);
        expect(r.headers()['content-type'] || '').toContain('zip');
      } finally {
        for (const f of ['1.in', '1.out']) {
          try { fs.unlinkSync(path.join(p1000, f)); } catch (e) {}
        }
      }
      // problem locked by running noip contest
      exec("INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id) VALUES (1099,'E2E noip lock',DATE_SUB(NOW(),INTERVAL 1 HOUR),DATE_ADD(NOW(),INTERVAL 1 HOUR),'N','d',0,0,'',0,'','admin')");
      exec("INSERT INTO contest_problem (problem_id,contest_id,title,num,c_accepted,c_submit) VALUES (2000,1099,'A',0,0,0)");
      b = await getAllOk(user, '/download.php?sid=5&name=1', 'download problem locked');
      expect(b).toMatch(/noip/i);

      // --- showsource branches ---
      const newSol = insertSolution("(2000,'testuser','测试用户',10,1024,NOW(),4,1,'127.0.0.1',0,1,-1,10,NOW(),1.000,0,0,'LOCAL','','')");
      exec(`INSERT INTO source_code (solution_id,source) VALUES (${newSol},'int main(){}')`);
      exec(`INSERT INTO source_code_user (solution_id,source) VALUES (${newSol},'int main(){}')`);
      b = await getAllOk(guest, `/showsource.php?id=${newSol}`, 'showsource locked practice');
      expect(b).toMatch(/SOURCE_NOT_ALLOWED|not allowed|考试|exam/i);
      await withGlobal('$OJ_EXAM_CONTEST_ID = 9999;', async () => {
        await getAllOk(guest, '/showsource.php?id=1', 'showsource exam');
        await getAllOk(guest, '/showsource2.php?id=1', 'showsource2 exam');
      });
      await withGlobal('$OJ_AUTO_SHARE = true;', async () => {
        await getAllOk(user, '/showsource.php?id=8', 'showsource auto share');
        await getAllOk(user, '/showsource.php?id=8', 'showsource auto share second');
        await getAllOk(user, '/showsource2.php?id=8', 'showsource2 auto share');
      });
      // source_code_user missing
      const noUserSrc = insertSolution("(1000,'testuser','测试用户',10,1024,NOW(),4,1,'127.0.0.1',0,1,-1,10,NOW(),1.000,0,0,'LOCAL','','')");
      exec(`INSERT INTO source_code (solution_id,source) VALUES (${noUserSrc},'int main(){}')`);
      b = await getAllOk(user, `/showsource.php?id=${noUserSrc}`, 'showsource no source_code_user');
      expect(b).toContain('No such code');
      b = await getAllOk(user, `/showsource2.php?id=${noUserSrc}`, 'showsource2 no source_code_user');
      expect(b).toContain('No such code');
      // showsource2 branches
      await getAllOk(guest, '/showsource2.php?id=99999', 'showsource2 missing');
      await getAllOk(guest, '/showsource2.php?id=5', 'showsource2 running contest');
      b = await getAllOk(guest, `/showsource2.php?id=${newSol}`, 'showsource2 locked practice');
      expect(b).toMatch(/SOURCE_NOT_ALLOWED|not allowed|考试|exam/i);
      await getAllOk(admin, '/showsource.php?id=1', 'showsource admin');
      await getAllOk(admin, '/showsource2.php?id=1', 'showsource2 admin');
      await getAllOk(user, '/showsource.php?id=1', 'showsource own practice');
    } finally {
      exec('DELETE FROM contest_problem WHERE contest_id=1099');
      exec('DELETE FROM contest WHERE contest_id=1099');
      await guest.dispose();
      await user.dispose();
      await teacher.dispose();
      await user2.dispose();
      await admin.dispose();
    }
  });

  test('forum post/thread, mail and sharecodepage branches', async ({ playwright }) => {
    const guest = await newCtx(playwright);
    const user = await newCtx(playwright, 'testuser');
    const admin = await newCtx(playwright, 'admin');
    const teacher = await newCtx(playwright, 'teacher');
    let r;
    try {
      // --- post.php guards ---
      await withGlobal('$OJ_BBS = false;', async () => {
        let r = await user.post('/post.php?action=reply&tid=1', { form: { content: 'hi' }, failOnStatusCode: false, maxRedirects: 0 });
        expect(r.status()).toBeLessThan(500);
      });
      await withGlobal('$OJ_EXAM_CONTEST_ID = 9999;', async () => {
        let r = await user.post('/post.php?action=reply&tid=1', { form: { content: 'hi' }, failOnStatusCode: false, maxRedirects: 0 });
        checkNoPhp(await r.text(), 'post exam');
      });
      let res = await postNoPhp(user, '/post.php?action=reply&tid=1', { content: '傻逼' }, 'post reply bad words');
      res = await postNoPhp(user, '/post.php?action=new', { title: '傻逼', content: 'ok' }, 'post new bad title');
      res = await postNoPhp(user, '/post.php?action=new', { title: 'ok title', content: '傻逼' }, 'post new bad content');
      // successful new topic (with cid/pid) and reply
      res = await postNoPhp(user, '/post.php?action=new', { title: 'E2E new topic', content: 'E2E body', cid: '1000', pid: '2000' }, 'post new ok');
      const newTid = parseInt(query("SELECT MAX(tid) FROM topic WHERE title='E2E new topic'"), 10);
      expect(newTid).toBeGreaterThan(maxTopic);
      res = await postNoPhp(user, '/post.php?action=reply&tid=1', { content: 'E2E reply ok', tid: '1' }, 'post reply ok');
      res = await postNoPhp(user, '/post.php?action=reply&tid=99999', { content: 'E2E reply missing', tid: '99999' }, 'post reply missing');
      // new topic without title/content
      res = await postNoPhp(user, '/post.php?action=new', { title: '', content: '' }, 'post new empty');

      // --- thread.php branches ---
      await getAllOk(guest, '/thread.php?tid=1', 'thread guest');
      await getAllOk(user, '/thread.php?tid=1', 'thread user own');
      await getAllOk(admin, '/thread.php?tid=1', 'thread admin');
      await getAllOk(guest, `/thread.php?tid=${newTid}`, 'thread new cid pid');
      // blocked reply + old reply
      exec("INSERT INTO reply (author_id,time,content,topic_id,status,ip) VALUES ('user2',DATE_SUB(NOW(), INTERVAL 2 DAY),'E2E old blocked reply',1,1,'127.0.0.1')");
      let b = await getAllOk(admin, '/thread.php?tid=1', 'thread admin blocked reply');
      expect(b).toContain('E2E old blocked reply');
      await getAllOk(guest, '/thread.php?tid=1', 'thread guest blocked reply');
      await getAllOk(user, '/thread.php?tid=1', 'thread user blocked reply');
      // top_level 2 and 3 topics
      exec("INSERT INTO topic (title,author_id,cid,pid,status,top_level) VALUES ('E2E note topic','testuser',0,0,0,2)");
      const t2 = parseInt(query("SELECT MAX(tid) FROM topic WHERE title='E2E note topic'"), 10);
      exec("INSERT INTO topic (title,author_id,cid,pid,status,top_level) VALUES ('E2E notice topic','testuser',0,0,0,3)");
      const t3 = parseInt(query("SELECT MAX(tid) FROM topic WHERE title='E2E notice topic'"), 10);
      await getAllOk(admin, `/thread.php?tid=${t2}`, 'thread admin top2');
      await getAllOk(admin, `/thread.php?tid=${t3}`, 'thread admin top3');
      await getAllOk(user, `/thread.php?tid=${t2}`, 'thread user top2');
      await withGlobal('$OJ_VCODE = true;', async () => {
        await getAllOk(user, '/thread.php?tid=1', 'thread vcode');
      });

      // --- mail.php branches ---
      await withGlobal('$OJ_EXAM_CONTEST_ID = 9999;', async () => {
        await getAllOk(user, '/mail.php', 'mail exam');
      });
      await withGlobal('$OJ_MAIL = false;', async () => {
        await getAllOk(user, '/mail.php', 'mail disabled');
      });
      await getAllOk(guest, '/mail.php', 'mail guest');
      // non-teacher -> non-teacher denied
      res = await postNoPhp(user, '/mail.php', { to_user: 'user2', title: 'hi', content: 'hello' }, 'mail denied');
      // teacher -> testuser allowed
      res = await postNoPhp(teacher, '/mail.php', { to_user: 'testuser', title: 'E2E mail', content: '<p>hello</p>' }, 'mail ok');
      const mailId = parseInt(query("SELECT MAX(mail_id) FROM mail WHERE title='E2E mail'"), 10);
      expect(mailId).toBeGreaterThan(maxMail);
      await getAllOk(user, `/mail.php?vid=${mailId}`, 'mail view');
      await getAllOk(user, '/mail.php', 'mail list');
      // bshark mail template branches
      exec("INSERT INTO mail (to_user,from_user,title,content,new_mail,reply,in_date,defunct) VALUES ('testuser','admin','E2E chat in','<p><img src=x></p>',1,0,NOW(),'N')");
      exec("INSERT INTO mail (to_user,from_user,title,content,new_mail,reply,in_date,defunct) VALUES ('admin','testuser','E2E chat out','<pre>code</pre>',0,0,NOW(),'N')");
      await getAllOk(user, '/mail.php?tp=bshark&friend=admin', 'bshark mail friend');
      await getAllOk(user, '/mail.php?tp=bshark&friend=nouser', 'bshark mail bad friend');
      await withGlobal('ob_start();', async () => {
        let r = await user.post('/mail.php?tp=bshark&friend=admin', { form: { content: '<p>E2E bshark content</p>', friend: 'admin' }, failOnStatusCode: false, maxRedirects: 0 });
        checkNoPhp(await r.text(), 'bshark mail post');
      });

      // --- sharecodepage branches ---
      await withGlobal('$OJ_VCODE = true;', async () => {
        r = await user.post('/sharecodepage.php', { form: { code: 'int main(){}', title: 'E2E share', language: '1' }, failOnStatusCode: false });
        checkNoPhp(await r.text(), 'sharecode vcode');
        expect(await r.text()).toContain('验证码错误');
      });
      await getAllOk(guest, '/sharecodepage.php', 'sharecode no params guest');
      await getAllOk(user, '/sharecodepage.php', 'sharecode no params user');
      await withGlobal('$OJ_EXAM_CONTEST_ID = 9999;', async () => {
        await getAllOk(user, '/sharecodepage.php?x=1', 'sharecode exam');
      });
      r = await user.post('/sharecodepage.php', { form: { code: 'int main(){return 0;}', title: 'E2E share code', language: '1' }, failOnStatusCode: false });
      checkNoPhp(await r.text(), 'sharecode save');
      expect(await r.text()).toContain('success');
      const newShare = parseInt(query("SELECT MAX(share_id) FROM share_code WHERE title='E2E share code'"), 10);
      if (newShare > maxShare) {
        await getAllOk(user, `/sharecodepage.php?sid=${newShare}`, 'sharecode view own');
      }
    } finally {
      exec(`DELETE FROM topic WHERE tid > ${maxTopic}`);
      exec(`DELETE FROM reply WHERE rid > ${maxReply}`);
      exec(`DELETE FROM mail WHERE mail_id > ${maxMail}`);
      exec(`DELETE FROM share_code WHERE share_id > ${maxShare}`);
      await guest.dispose();
      await user.dispose();
      await admin.dispose();
      await teacher.dispose();
    }
  });

  test('register validation, confirmation and privilege session branches', async ({ playwright }) => {
    const guest = await newCtx(playwright);
    const xff = await newCtx(playwright, null, { extraHTTPHeaders: { Referer: `${BASE_URL}/`, 'X-Forwarded-For': '203.0.113.88' } });
    try {
      const base = { user_id: 'e2e_reg_ok', email: 'e2e_reg@example.com', school: 'E2E', nick: 'E2E Nick', password: 'Abcd1234!', rptpassword: 'Abcd1234!' };
      // OJ_NAME == user_id special conflict
      await withGlobal("$OJ_NAME = 'e2e_reg_same';", async () => {
        let r = await guest.post('/register.php', { form: { ...base, user_id: 'e2e_reg_same' }, failOnStatusCode: false });
        checkNoPhp(await r.text(), 'register same as oj name');
        expect(await r.text()).toContain('Existed');
      });
      // normal register with X-Forwarded-For
      let r = await xff.post('/register.php', { form: base, failOnStatusCode: false, maxRedirects: 0 });
      checkNoPhp(await r.text(), 'register ok');
      expect(query("SELECT COUNT(*) FROM users WHERE user_id='e2e_reg_ok'")).toBe('1');
      expect(query("SELECT ip FROM users WHERE user_id='e2e_reg_ok'")).toBe('203.0.113.88');
      // register speed limit
      await withGlobal('$OJ_REG_SPEED = 1;', async () => {
        r = await guest.post('/register.php', { form: { ...base, user_id: 'e2e_reg_slow' }, failOnStatusCode: false });
        checkNoPhp(await r.text(), 'register speed');
        expect(await r.text()).toContain('alert(');
      });
      // register with privilege row -> session privileges
      exec("INSERT INTO privilege (user_id,rightstr,valuestr,defunct) VALUES ('e2e_reg_priv','p1000','true','N')");
      r = await guest.post('/register.php', { form: { ...base, user_id: 'e2e_reg_priv' }, failOnStatusCode: false });
      checkNoPhp(await r.text(), 'register priv');
      expect(query("SELECT COUNT(*) FROM users WHERE user_id='e2e_reg_priv'")).toBe('1');
      // REG_NEED_CONFIRM alert branch
      await withGlobal('$OJ_REG_NEED_CONFIRM = true;', async () => {
        r = await guest.post('/register.php', { form: { ...base, user_id: 'e2e_reg_pending' }, failOnStatusCode: false });
        checkNoPhp(await r.text(), 'register pending');
        expect(await r.text()).toMatch(/等待|Pending/);
      });
      // EMAIL_CONFIRM branch (mail server unavailable -> still renders error page)
      await withGlobal('$OJ_EMAIL_CONFIRM = true;', async () => {
        r = await guest.post('/register.php', { form: { ...base, user_id: 'e2e_reg_confirm' }, failOnStatusCode: false });
        checkNoPhp(await r.text(), 'register email confirm');
      });
    } finally {
      exec("DELETE FROM users WHERE user_id LIKE 'e2e_reg%'");
      exec("DELETE FROM privilege WHERE user_id LIKE 'e2e_reg%'");
      exec("DELETE FROM loginlog WHERE user_id LIKE 'e2e_reg%'");
      await guest.dispose();
      await xff.dispose();
    }
  });

  test('ranking lock, xls marks, status sim and template branches', async ({ playwright }) => {
    const admin = await newCtx(playwright, 'admin');
    const guest = await newCtx(playwright);
    const user2 = await newCtx(playwright, 'user2');
    const teacher = await newCtx(playwright, 'teacher');
    const origUser2Nick = query("SELECT nick FROM users WHERE user_id='user2'");
    const origVipNick = query("SELECT nick FROM users WHERE user_id='vipuser'");
    const themeConf = path.join(WEB_ROOT, 'template', 'bshark', 'theme.conf.php');
    const themeSaved = fs.readFileSync(themeConf, 'utf8');
    try {
      // --- build compact rich contest 1098 ---
      exec("INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id) VALUES (1098,'E2E Rank Contest',DATE_SUB(NOW(),INTERVAL 180 MINUTE),DATE_SUB(NOW(),INTERVAL 60 MINUTE),'N','rank',1,0,'e2e',0,'','admin')");
      exec("INSERT INTO contest_problem (problem_id,contest_id,title,num,c_accepted,c_submit) VALUES (1000,1098,'A',0,0,0),(1001,1098,'B',1,0,0),(1002,1098,'C',2,0,0)");
      exec("INSERT INTO privilege (user_id,rightstr,valuestr,defunct) VALUES ('admin','m1098','true','N'),('user2','c1098','true','N'),('vipuser','c1098','true','N'),('teacher','c1098','true','N'),('testuser','c1098','true','N')");
      const sc = '(problem_id,user_id,nick,time,memory,in_date,result,language,ip,contest_id,valid,num,code_length,judgetime,pass_rate,first_time,lint_error,judger,remote_oj,remote_id)';
      const sv = [
        "(1000,'user2','用户二',300,1024,DATE_SUB(NOW(),INTERVAL 172 MINUTE),7,1,'127.0.0.1',1098,1,0,100,NOW(),0.500,0,0,'LOCAL','','')",
        "(1000,'user2','用户二',200,1024,DATE_SUB(NOW(),INTERVAL 170 MINUTE),4,1,'127.0.0.1',1098,1,0,100,NOW(),1.000,1,0,'LOCAL','','')",
        "(1000,'user2','用户二',200,1024,DATE_SUB(NOW(),INTERVAL 169 MINUTE),4,1,'127.0.0.1',1098,1,0,100,NOW(),1.000,0,0,'LOCAL','','')",
        "(1001,'user2','用户二',200,1024,DATE_SUB(NOW(),INTERVAL 160 MINUTE),4,1,'127.0.0.1',1098,1,1,100,NOW(),1.000,1,0,'LOCAL','','')",
        "(1002,'user2','用户二',200,1024,DATE_SUB(NOW(),INTERVAL 155 MINUTE),5,1,'127.0.0.1',1098,1,2,100,NOW(),0.800,0,0,'LOCAL','','')",
        "(1000,'admin','管理员',300,1024,DATE_SUB(NOW(),INTERVAL 176 MINUTE),7,1,'127.0.0.1',1098,1,0,100,NOW(),0.400,0,0,'LOCAL','','')",
        "(1000,'admin','管理员',300,1024,DATE_SUB(NOW(),INTERVAL 175 MINUTE),7,1,'127.0.0.1',1098,1,0,100,NOW(),0.800,0,0,'LOCAL','','')",
        "(1000,'admin','管理员',200,1024,DATE_SUB(NOW(),INTERVAL 165 MINUTE),4,1,'127.0.0.1',1098,1,0,100,NOW(),1.000,1,0,'LOCAL','','')",
        "(1002,'admin','管理员',200,1024,DATE_SUB(NOW(),INTERVAL 155 MINUTE),4,1,'127.0.0.1',1098,1,2,100,NOW(),1.000,1,0,'LOCAL','','')",
        "(1001,'teacher','教练',300,1024,DATE_SUB(NOW(),INTERVAL 178 MINUTE),7,1,'127.0.0.1',1098,1,1,100,NOW(),0.500,0,0,'LOCAL','','')",
        "(1001,'teacher','教练',200,1024,DATE_SUB(NOW(),INTERVAL 150 MINUTE),4,1,'127.0.0.1',1098,1,1,100,NOW(),1.000,1,0,'LOCAL','','')",
        "(1000,'testuser','测试用户',200,1024,DATE_SUB(NOW(),INTERVAL 140 MINUTE),4,1,'127.0.0.1',1098,1,0,100,NOW(),1.000,1,0,'LOCAL','','')",
        "(1001,'testuser','测试用户',100,1024,DATE_SUB(NOW(),INTERVAL 139 MINUTE),11,1,'127.0.0.1',1098,1,1,100,NOW(),0.000,0,0,'LOCAL','','')",
        "(1001,'testuser','测试用户',100,1024,DATE_SUB(NOW(),INTERVAL 138 MINUTE),8,1,'127.0.0.1',1098,1,1,100,NOW(),0.000,0,0,'LOCAL','','')",
        "(1001,'testuser','测试用户',100,1024,DATE_SUB(NOW(),INTERVAL 137 MINUTE),9,1,'127.0.0.1',1098,1,1,100,NOW(),0.000,0,0,'LOCAL','','')",
        "(1001,'testuser','测试用户',100,1024,DATE_SUB(NOW(),INTERVAL 136 MINUTE),10,1,'127.0.0.1',1098,1,1,100,NOW(),0.000,0,0,'LOCAL','','')",
        "(1001,'testuser','测试用户',100,1024,DATE_SUB(NOW(),INTERVAL 135 MINUTE),12,1,'127.0.0.1',1098,1,1,100,NOW(),0.000,0,0,'LOCAL','','')",
        "(1001,'testuser','测试用户',100,1024,DATE_SUB(NOW(),INTERVAL 134 MINUTE),13,1,'127.0.0.1',1098,1,1,100,NOW(),0.000,0,0,'LOCAL','','')",
        "(1001,'testuser','测试用户',100,1024,DATE_SUB(NOW(),INTERVAL 133 MINUTE),6,1,'127.0.0.1',1098,1,1,100,NOW(),0.000,0,0,'LOCAL','','')",
      ];
      exec(`INSERT INTO solution ${sc} VALUES ${sv.join(',')}`);
      exec("UPDATE users SET nick='=1+1' WHERE user_id='vipuser'");
      exec("UPDATE users SET nick='=2+2' WHERE user_id='user2'");

      // --- ranking pages under lock config, all templates ---
      await withGlobal('$OJ_RANK_LOCK_PERCENT = 0.9; $OJ_RANK_LOCK_DELAY = 7200;', async () => {
        for (const tpl of TEMPLATES) {
          if (tplExists(tpl, 'contestrank2.php')) await getAllOk(admin, withTpl('/contestrank2.php?cid=1098', tpl), `rank2 ${tpl}`);
          if (tplExists(tpl, 'contestrank3.php')) await getAllOk(user2, withTpl('/contestrank3.php?cid=1098&lock_percent=0.9', tpl), `rank3 ${tpl}`);
          if (tplExists(tpl, 'contestrank.php')) await getAllOk(user2, withTpl('/contestrank.php?cid=1098', tpl), `rank ${tpl}`);
          if (tplExists(tpl, 'contestrank-oi.php')) await getAllOk(user2, withTpl('/contestrank-oi.php?cid=1098&down=1', tpl), `rank-oi ${tpl}`);
          if (tplExists(tpl, 'contestrank4.php')) await getAllOk(user2, withTpl('/contestrank4.php?cid=1098&user_id=user2', tpl), `rank4 ${tpl}`);
          if (tplExists(tpl, 'contestrank5.php')) await getAllOk(user2, withTpl('/contestrank5.php?cid=1098&user_id=user2', tpl), `rank5 ${tpl}`);
          if (tplExists(tpl, 'conteststatistics.php')) await getAllOk(admin, withTpl('/conteststatistics.php?cid=1098', tpl), `stat ${tpl}`);
          if (tplExists(tpl, 'status.php')) await getAllOk(admin, withTpl('/status.php?cid=1098&showsim=60&prevtop=10', tpl), `status1098 ${tpl}`);
        }
        // xls under lock (user2 not admin -> lock branch), plus MSIE UA
        let b = await getAllOk(user2, '/contestrank.xls.php?cid=1098', 'xls lock user');
        expect(b).toContain('Contest RankList');
        b = await getAllOk(user2, '/contestrank.xls.php?cid=1098', 'xls msie', { headers: { 'User-Agent': 'Mozilla/4.0 (compatible; MSIE 8.0; Windows NT 6.1)' } });
        expect(b).toContain('Contest RankList');
        await getAllOk(admin, '/contestrank.xls.php?cid=1098', 'xls admin');
        // contestrank3 error/edge branches
        await getAllOk(user2, '/contestrank3.php?cid=1002&lock_percent=0.5', 'rank3 pending');
        await getAllOk(admin, '/contestrank3.php?cid=99999&lock_percent=0.5', 'rank3 missing');
        await getAllOk(guest, '/contestrank3.php?cid=1002&lock_percent=0.5', 'rank3 pending guest');
      });
      // unlocked error with fresh logged-in session (no lock_percent in session)
      {
        const fresh = await loginFresh(playwright, 'admin', 'root123');
        try {
          const b = await getAllOk(fresh, '/contestrank3.php?cid=1098', 'rank3 unlocked');
          expect(b).toMatch(/Unlocked|解锁/i);
        } finally {
          await fresh.dispose();
        }
      }
      // noip contest for ranking guards
      exec("INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id) VALUES (1099,'E2E noip rank2',DATE_SUB(NOW(),INTERVAL 30 MINUTE),DATE_ADD(NOW(),INTERVAL 30 MINUTE),'N','d',0,0,'',0,'','admin')");
      await withGlobal('$OJ_RANK_LOCK_PERCENT = 0.5;', async () => {
        await getAllOk(guest, '/contestrank2.php?cid=1099', 'rank2 noip guest');
        await getAllOk(guest, '/contestrank3.php?cid=1099&lock_percent=0.5', 'rank3 noip guest');
        await getAllOk(guest, '/contestrank.xls.php?cid=1099', 'xls noip guest');
        await getAllOk(admin, '/contestrank2.php?cid=99999', 'rank2 missing');
        await getAllOk(admin, '/contestrank2.php?cid=1002', 'rank2 pending');
        await getAllOk(admin, '/contestrank.xls.php?cid=99999', 'xls missing');
        await getAllOk(admin, '/contestrank.xls.php?cid=1002', 'xls pending');
      });
      // single problem contest for mark_base=100
      exec("INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id) VALUES (1094,'E2E Single',DATE_SUB(NOW(),INTERVAL 60 MINUTE),DATE_SUB(NOW(),INTERVAL 30 MINUTE),'N','d',0,0,'',0,'','admin')");
      exec("INSERT INTO contest_problem (problem_id,contest_id,title,num,c_accepted,c_submit) VALUES (1000,1094,'A',0,0,0)");
      exec(`INSERT INTO solution ${sc} VALUES (1000,'user2','用户二',100,1024,DATE_SUB(NOW(),INTERVAL 50 MINUTE),4,1,'127.0.0.1',1094,1,0,100,NOW(),1.000,1,0,'LOCAL','','')`);
      await getAllOk(admin, '/contestrank.xls.php?cid=1094', 'xls single problem');
      exec('DELETE FROM contest_problem WHERE contest_id=1094');
      exec('DELETE FROM contest WHERE contest_id=1094');
      exec("UPDATE users SET nick='" + origUser2Nick.replace(/'/g, "''") + "' WHERE user_id='user2'");

      // --- status sim and auto-show-off branches ---
      exec('DELETE FROM sim WHERE s_id IN (9,10)');
      exec('INSERT INTO sim (s_id,sim_s_id,sim) VALUES (9,2,85),(10,8,90)');
      try {
        await withGlobal('$OJ_SIM = true; $OJ_AUTO_SHOW_OFF = true;', async () => {
          await getAllOk(admin, '/status.php?cid=1001&showsim=60', 'status admin sim');
          await getAllOk(teacher, '/status.php?cid=1001&showsim=60', 'status teacher sim');
          await getAllOk(admin, '/status.php?cid=1001&showsim=60&tp=bs3', 'status admin sim bs3');
          await getAllOk(admin, '/status.php?cid=1001&showsim=60&tp=syzoj', 'status admin sim syzoj');
          await getAllOk(teacher, '/status.php?showsim=60', 'status teacher no cid');
          await getAllOk(guest, '/status.php?cid=1001', 'status guest cid');
        });
      } finally {
        exec('DELETE FROM sim WHERE s_id IN (9,10)');
      }

      // --- contest status templates branches ---
      await withGlobal('$OJ_RANK_LOCK_PERCENT = 0.2;', async () => {
        for (const tpl of ['mdui', 'bs3', 'bshark', 'syzoj']) {
          if (!tplExists(tpl, 'conteststatus.php')) continue;
          await getAllOk(admin, withTpl('/status.php?cid=1002', tpl), `status pending ${tpl}`);
          await getAllOk(admin, withTpl('/status.php?cid=1008', tpl), `status defunct ${tpl}`);
          await getAllOk(guest, withTpl('/status.php?cid=1003', tpl), `status private ${tpl}`);
          await getAllOk(admin, withTpl('/status.php?cid=1000&language=1&jresult=4', tpl), `status filters ${tpl}`);
          await getAllOk(admin, withTpl('/status.php?cid=1001&language=1&jresult=4', tpl), `status filters ended ${tpl}`);
          if (tplExists(tpl, 'conteststatistics.php')) {
            await getAllOk(admin, withTpl('/conteststatistics.php?cid=1002', tpl), `stat pending ${tpl}`);
            await getAllOk(admin, withTpl('/conteststatistics.php?cid=1008', tpl), `stat defunct ${tpl}`);
          }
        }
      });

      // --- bshark theme show flags + problemset category ---
      try {
        let t = themeSaved;
        t = t.replace('$THEME_SHOW_CATEGORY = false;', '$THEME_SHOW_CATEGORY = true;');
        t = t.replace('$THEME_NEWS_MOD = "list";', '$THEME_NEWS_MOD = "show";');
        t = t.replace('$THEME_BANNER = "hidden";', '$THEME_BANNER = "show";');
        t = t.replace('$THEME_HOME_STATISTICS = "hidden";', '$THEME_HOME_STATISTICS = "show";');
        t = t.replace('$THEME_AUTO_GET_LATEST_INFO = "no";', '$THEME_AUTO_GET_LATEST_INFO = "yes";');
        fs.writeFileSync(themeConf, t);
        await getAllOk(admin, '/index.php?tp=bshark', 'bshark index show');
        await getAllOk(guest, '/problemset.php?tp=bshark', 'bshark problemset category');
        await getAllOk(guest, '/problemset.php?tp=bshark&search=1000', 'bshark problemset search');
      } finally {
        fs.writeFileSync(themeConf, themeSaved);
      }
      // mdui problemset pagination branches (page 2 / last / far)
      await getAllOk(guest, '/problemset.php?tp=mdui&page=2', 'mdui problemset page2');
      await getAllOk(guest, '/problemset.php?tp=mdui&page=3', 'mdui problemset page3');
      await getAllOk(guest, '/problemset.php?tp=mdui&page=12', 'mdui problemset page12');

      // --- bs3 profile direct template branches ---
      {
        const noRef = await newCtx(playwright, null, { extraHTTPHeaders: {} });
        try {
          await getAllOk(noRef, '/template/bs3/profile.php', 'profile no referer guest');
          await withGlobal('$OJ_WEIBO_AUTH = true; $OJ_RR_AUTH = true; $OJ_QQ_AUTH = true;', async () => {
            await getAllOk(noRef, '/template/bs3/profile.php?profile_csrf=', 'profile guest oauth links');
          });
          await getAllOk(admin, '/template/bs3/profile.php?profile_csrf=', 'profile admin');
          await getAllOk(user2, '/template/bs3/profile.php?profile_csrf=', 'profile user');
        } finally {
          await noRef.dispose();
        }
      }
    } finally {
      exec('DELETE FROM privilege WHERE rightstr IN (\'c1098\',\'m1098\')');
      exec('DELETE FROM contest_problem WHERE contest_id IN (1094,1098,1099)');
      exec('DELETE FROM contest WHERE contest_id IN (1094,1098,1099)');
      exec(`DELETE FROM solution WHERE solution_id > ${maxSolution}`);
      exec("UPDATE users SET nick='" + origVipNick.replace(/'/g, "''") + "' WHERE user_id='vipuser'");
      exec("UPDATE users SET nick='" + origUser2Nick.replace(/'/g, "''") + "' WHERE user_id='user2'");
      try { fs.writeFileSync(themeConf, themeSaved); } catch (e) {}
      await admin.dispose();
      await guest.dispose();
      await user2.dispose();
      await teacher.dispose();
    }
  });

  test('index redirects, long login, cache layers, login-hustoj exam and modify success', async ({ playwright }) => {
    const guest = await newCtx(playwright);
    const user = await newCtx(playwright, 'testuser');
    const origEmail = query("SELECT email FROM users WHERE user_id='testuser'");
    const origSchool = query("SELECT school FROM users WHERE user_id='testuser'");
    const origNick = query("SELECT nick FROM users WHERE user_id='testuser'");
    try {
      // --- modify success path (new password) ---
      let r = await user.post('/modify.php', {
        form: { email: 'test@example.com', school: 'HUSTOJ', nick: '测试用户', opassword: 'root123', npassword: 'Abcd1234!', rptpassword: 'Abcd1234!' },
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      checkNoPhp(await r.text(), 'modify success');
      expect(r.status()).toBeLessThan(500);
      exec("UPDATE users SET password='" + origTestPw.replace(/'/g, "''") + "' WHERE user_id='testuser'");
      exec("UPDATE users SET email='" + origEmail.replace(/'/g, "''") + "', school='" + origSchool.replace(/'/g, "''") + "', nick='" + origNick.replace(/'/g, "''") + "' WHERE user_id='testuser'");

      // --- index on-site contest redirect ---
      await withGlobal('$OJ_ON_SITE_CONTEST_ID = 1000;', async () => {
        r = await guest.get('/index.php', { failOnStatusCode: false, maxRedirects: 0 });
        expect(r.status()).toBe(302);
        expect(r.headers()['location'] || '').toContain('contest.php?cid=1000');
      });

      // --- index long login cookie script ---
      await withGlobal('$OJ_LONG_LOGIN = true;', async () => {
        const b = await getAllOk(guest, '/index.php', 'index long login cookie', { headers: { Cookie: `${SKPRE}_user=testuser; ${SKPRE}_check=abc` } });
        expect(b).toContain('XMLHttpRequest');
      });

      // --- cache_start/cache_end memcache hit and miss ---
      const memStub =
        '$OJ_MEMCACHE = true;\n' +
        "if (!class_exists('Memcache')) { class Memcache { function connect($h, $p) { return true; } function get($k) { return !empty($_GET['mc_hit']) ? 'CACHED-BODY' : false; } function set($k, $v, $f = 0, $t = 0) { return true; } } }\n" +
        "if (!defined('MEMCACHE_COMPRESSED')) define('MEMCACHE_COMPRESSED', 1);\n";
      await withGlobal(memStub, async () => {
        let b = await getAllOk(guest, '/index.php?e2e_mc=1', 'cache memcache miss');
        expect(b).not.toContain('CACHED-BODY');
        b = await getAllOk(guest, '/index.php?mc_hit=1', 'cache memcache hit');
        expect(b).toContain('CACHED-BODY');
      });

      // --- cache_start XFF branch with a fresh logged-in session ---
      {
        const fresh = await loginFresh(playwright, 'admin', 'root123');
        try {
          await withGlobal('$OJ_LIMIT_TO_1_IP = false;', async () => {
            await getAllOk(fresh, '/status.php?user_id=admin', 'cache xff', { headers: { 'X-Forwarded-For': '203.0.113.55' } });
          });
        } finally {
          await fresh.dispose();
        }
      }

      // --- cache_start file cache hit ---
      const cacheDir = path.join(WEB_ROOT, 'cache');
      const madeCache = !fs.existsSync(cacheDir);
      if (madeCache) fs.mkdirSync(cacheDir);
      const uri = '/contestrank2.php?cid=1001';
      const sid = crypto.createHash('md5').update('HUSTOJ' + new URL(BASE_URL).host + uri).digest('hex');
      const cacheFile = path.join(cacheDir, `cache_${sid}.html`);
      try {
        fs.writeFileSync(cacheFile, 'E2E-FILE-CACHE');
        const b = await getAllOk(guest, uri, 'cache file hit');
        expect(b).toContain('E2E-FILE-CACHE');
      } finally {
        try { fs.unlinkSync(cacheFile); } catch (e) {}
        try { if (madeCache && fs.readdirSync(cacheDir).length === 0) fs.rmdirSync(cacheDir); } catch (e) {}
      }

      // --- login-hustoj exam mode IP mismatch branch ---
      exec("INSERT INTO loginlog (user_id,password,ip,time) VALUES ('testuser','login ok','127.0.0.1',NOW())");
      await withGlobal('$OJ_EXAM_CONTEST_ID = 1000;', async () => {
        const ctx = await newCtx(playwright, null, { extraHTTPHeaders: { Referer: `${BASE_URL}/`, 'X-Forwarded-For': '203.0.113.99' } });
        try {
          const res = await ctx.post('/login.php', {
            form: { user_id: 'testuser', password: md5('root123'), submit: '1' },
            failOnStatusCode: false,
          });
          const body = await res.text();
          checkNoPhp(body, 'login-hustoj exam ip mismatch');
          expect(res.status()).toBeLessThan(500);
        } finally {
          await ctx.dispose();
        }
      });
      exec("DELETE FROM loginlog WHERE ip='203.0.113.99'");
    } finally {
      exec("UPDATE users SET password='" + origTestPw.replace(/'/g, "''") + "' WHERE user_id='testuser'");
      exec("UPDATE users SET email='" + origEmail.replace(/'/g, "''") + "', school='" + origSchool.replace(/'/g, "''") + "', nick='" + origNick.replace(/'/g, "''") + "' WHERE user_id='testuser'");
      await guest.dispose();
      await user.dispose();
    }
  });

  test('admin misc branches: batch delete, team generate, exports and offline import', async ({ playwright }) => {
    const admin = await newCtx(playwright, 'admin');
    const guest = await newCtx(playwright);
    const origUser2Nick = query("SELECT nick FROM users WHERE user_id='user2'");
    const pdir = path.join(DATA_ROOT, '9503');
    const imgFile = path.join(WEB_ROOT, 'e2e_img.png');
    async function getPostkey(ctx, url) {
      const b = await getAllOk(ctx, url, `postkey page ${url}`);
      const m = /name=["']?postkey["']?\s+value=["']([^"']+)["']/i.exec(b) || /value=["']([^"']+)["']\s+name=["']?postkey["']?/i.exec(b);
      return m ? m[1] : '';
    }
    try {
      // --- guest denials ---
      await getAllOk(guest, '/admin/backup.php', 'backup guest');
      await getAllOk(guest, '/admin/problem_batch_delete.php', 'batch delete guest');
      await getAllOk(guest, '/admin/problem_export.php', 'problem export guest');
      await getAllOk(guest, '/admin/problem_export_xml.php', 'problem export xml guest');
      await getAllOk(guest, '/admin/offline_import.php', 'offline import guest');
      await getAllOk(guest, '/admin/ranklist_export.php', 'ranklist export guest');
      await getAllOk(guest, '/admin/team_generate2.php', 'team generate guest');

      // --- problem batch delete (POST with postkey) ---
      exec("INSERT INTO problem (problem_id,title,description,input,output,sample_input,sample_output,spj,hint,source,in_date,time_limit,memory_limit,defunct,accepted,submit,solved,coin) VALUES (9505,'E2E Delete Me','d','i','o','1','2',0,'','','2026-01-01 00:00:00',1,128,'N',0,0,0,0)");
      const d9505 = path.join(DATA_ROOT, '9505');
      fs.mkdirSync(d9505, { recursive: true });
      fs.writeFileSync(path.join(d9505, '1.in'), '1 2\n');
      createdDirs.push(d9505);
      let key = await getPostkey(admin, '/admin/team_generate2.php');
      expect(key).toBeTruthy();
      let r = await admin.post('/admin/problem_batch_delete.php', {
        form: { hlist: '9505', postkey: key },
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      checkNoPhp(await r.text(), 'batch delete post');
      expect(r.status()).toBeLessThan(500);
      expect(query('SELECT COUNT(*) FROM problem WHERE problem_id=9505')).toBe('0');

      // --- team_generate2 branches ---
      key = await getPostkey(admin, '/admin/team_generate2.php');
      // mismatched counts
      r = await admin.post('/admin/team_generate2.php', {
        form: { idlist: 'e2e_a\ne2e_b', pwdlist: 'pw1', nicklist: 'n1\nn2', postkey: key },
        failOnStatusCode: false,
      });
      checkNoPhp(await r.text(), 'team gen mismatch');
      // empty / invalid lines
      key = await getPostkey(admin, '/admin/team_generate2.php');
      r = await admin.post('/admin/team_generate2.php', {
        form: { idlist: 'e2e_team_ok\nbad name', pwdlist: 'pw1\npw2', nicklist: 'n1\nn2', postkey: key },
        failOnStatusCode: false,
      });
      checkNoPhp(await r.text(), 'team gen invalid');
      // valid insert, skip admin, XFF ip, long nick triggers alter table
      key = await getPostkey(admin, '/admin/team_generate2.php');
      const longNick = 'E2E Long Nickname 1234567890';
      await withGlobal('$OJ_LIMIT_TO_1_IP = false;', async () => {
        r = await admin.post('/admin/team_generate2.php', {
          form: { idlist: 'e2e_team_ok\nadmin\ne2e_team_long', pwdlist: 'pw1\npw2\npw3', nicklist: 'Team One\nAdmin\n' + longNick, postkey: key },
          failOnStatusCode: false,
          headers: { 'X-Forwarded-For': '203.0.113.44' },
        });
      });
      const tb = await r.text();
      checkNoPhp(tb, 'team gen valid');
      expect(query("SELECT COUNT(*) FROM users WHERE user_id='e2e_team_ok'")).toBe('1');
      expect(query("SELECT ip FROM users WHERE user_id='e2e_team_ok'")).toBe('203.0.113.44');
      expect(query("SELECT COUNT(*) FROM users WHERE user_id='e2e_team_long'")).toBe('1');
      exec("DELETE FROM users WHERE user_id LIKE 'e2e_team_%'");
      exec('ALTER TABLE users MODIFY COLUMN nick varchar(20) NOT NULL');

      // --- ranklist_export branches ---
      await getAllOk(admin, '/admin/ranklist_export.php?start=-5', 'ranklist export start -5');
      await getAllOk(admin, '/admin/ranklist_export.php?scope=d&start=-5', 'ranklist export scope d');
      await getAllOk(admin, '/admin/ranklist_export.php?scope=w&prefix=e2e', 'ranklist export scope w prefix');
      exec("UPDATE users SET nick='=1+1' WHERE user_id='user2'");
      try {
        const b = await getAllOk(admin, '/admin/ranklist_export.php', 'ranklist export formula nick');
        expect(b).toContain('=1+1');
      } finally {
        exec("UPDATE users SET nick='" + origUser2Nick.replace(/'/g, "''") + "' WHERE user_id='user2'");
      }

      // --- problem_export page ---
      await getAllOk(admin, '/admin/problem_export.php', 'problem export admin');

      // --- problem_export_xml with images and spj files ---
      fs.mkdirSync(pdir, { recursive: true });
      createdDirs.push(pdir);
      fs.writeFileSync(path.join(pdir, '1.in'), '1 2\n');
      fs.writeFileSync(path.join(pdir, '1.out'), '3\n');
      fs.writeFileSync(path.join(pdir, 'spj.cc'), 'int main(){return 0;}\n');
      fs.writeFileSync(path.join(pdir, 'tpj.cc'), 'int main(){return 0;}\n');
      fs.writeFileSync(imgFile, 'PNGDATA');
      exec("INSERT INTO problem (problem_id,title,description,input,output,sample_input,sample_output,spj,hint,source,in_date,time_limit,memory_limit,defunct,accepted,submit,solved,coin) VALUES (9503,'E2E Export','<p><img src=\"/e2e_img.png\"><img src=\"data:image/png;base64,AAAA\"><img src=\"http://127.0.0.1:9/x.png\"></p>','i','o','1','2',1,'h','src','2026-01-01 00:00:00',1,128,'N',0,0,0,0)");
      key = await getPostkey(admin, '/admin/team_generate2.php');
      r = await admin.post('/admin/problem_export_xml.php', {
        form: { start: '9503', end: '9503', in: '', remote_name: '', do: 'do', postkey: key },
        failOnStatusCode: false,
      });
      const xmlBody = await r.text();
      checkNoPhp(xmlBody, 'problem export xml post');
      expect(r.status()).toBeLessThan(500);
      expect(xmlBody).toContain('<fps');
      expect(xmlBody).toContain('E2E Export');

      // --- offline_import invalid zip ---
      r = await admin.post('/admin/offline_import.php', {
        multipart: { offline: { name: 'bad.zip', mimeType: 'application/zip', buffer: Buffer.from('not a zip') } },
        failOnStatusCode: false,
      });
      const ob = await r.text();
      checkNoPhp(ob, 'offline import invalid zip');
      expect(r.status()).toBeLessThan(500);
    } finally {
      exec("DELETE FROM users WHERE user_id LIKE 'e2e_team_%'");
      exec("DELETE FROM problem WHERE problem_id=9503");
      exec("UPDATE users SET nick='" + origUser2Nick.replace(/'/g, "''") + "' WHERE user_id='user2'");
      try { fs.rmSync(pdir, { recursive: true, force: true }); } catch (e) {}
      try { fs.rmSync(imgFile, { force: true }); } catch (e) {}
      await admin.dispose();
      await guest.dispose();
    }
  });
});
