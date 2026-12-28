// Admin creates contests of every supported type via /admin/contest_add.php and
// users submit solutions to verify each contest's access/submission rules.
const { test, expect } = require('@playwright/test');
const crypto = require('crypto');
const { storageFor, assertNoPhpError } = require('../helpers/common');
const { resetDatabase, query, exec } = require('../helpers/db');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');
const ALL_LANGS = Array.from({ length: 25 }, (_, i) => String(i));
const CPP_SRC = '#include <iostream>\nint main(){int a,b;std::cin>>a>>b;std::cout<<a+b<<std::endl;return 0;}\n';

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

function pad(n) {
  return String(n).padStart(2, '0');
}
function dayOffset(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

let maxSolution = 0;
const createdContests = [];
const loginPasswords = [];
let origProblemCounts = [];

function clearRecent(user) {
  exec(`UPDATE solution SET in_date = DATE_SUB(in_date, INTERVAL 1 HOUR) WHERE user_id='${user}' AND solution_id > ${maxSolution} AND in_date > DATE_SUB(NOW(), INTERVAL 1 MINUTE)`);
}
function latestSolutionOf(user) {
  const out = query(`SELECT CONCAT_WS('|',solution_id,problem_id,contest_id,num,result,language,remote_oj) FROM solution WHERE user_id='${user}' ORDER BY solution_id DESC LIMIT 1`);
  const [solution_id, problem_id, contest_id, num, result, language, remote_oj] = out.split('|');
  return {
    solution_id: parseInt(solution_id, 10),
    problem_id: parseInt(problem_id, 10),
    contest_id: parseInt(contest_id, 10),
    num: parseInt(num, 10),
    result: parseInt(result, 10),
    language: parseInt(language, 10),
    remote_oj,
  };
}
function solutionCountForUser(user) {
  return parseInt(query(`SELECT COUNT(*) FROM solution WHERE user_id='${user}' AND solution_id > ${maxSolution}`), 10);
}

async function submitSolution(ctx, user, cid, pid, language, source, opts = {}) {
  clearRecent(user);
  const r = await ctx.post('/submit.php', {
    form: { cid: String(cid), pid: String(pid), language: String(language), source },
    failOnStatusCode: false,
    maxRedirects: 0,
    ...opts,
  });
  const b = await r.text();
  checkNoPhp(b, `submit ${user} cid=${cid} pid=${pid}`);
  return { r, b };
}

// Create a contest through the real admin backend form.
async function createContest(admin, opts) {
  const {
    title,
    priv = '0',
    password = '',
    description = '<p>E2E contest</p>',
    subnet = '',
    problems = '1000',
    langs = ALL_LANGS,
    types = [],
    ulist = '',
    startDate = dayOffset(-1),
    shour = '0',
    sminute = '0',
    endDate = dayOffset(2),
    ehour = '23',
    eminute = '59',
  } = opts;

  const page = await admin.get('/admin/contest_add.php', { failOnStatusCode: false });
  const html = await page.text();
  checkNoPhp(html, 'contest_add form');
  const m = html.match(/name=["']?postkey["']?\s+value=["']?([A-Za-z0-9]+)/i);
  if (!m) throw new Error('contest_add postkey not found');

  const sp = new URLSearchParams();
  sp.append('postkey', m[1]);
  sp.append('title', title);
  sp.append('startdate', startDate);
  sp.append('shour', shour);
  sp.append('sminute', sminute);
  sp.append('enddate', endDate);
  sp.append('ehour', ehour);
  sp.append('eminute', eminute);
  sp.append('private', String(priv));
  sp.append('password', password);
  sp.append('description', description);
  sp.append('subnet', subnet);
  sp.append('cproblem', problems);
  sp.append('ulist', ulist);
  for (const l of langs) sp.append('lang[]', l);
  // contest_add expects an array; sending '0' sets bit 0, so reset to 0 afterwards for plain contests.
  const resetType = types.length === 0;
  for (const t of (resetType ? ['0'] : types)) sp.append('contest_type[]', t);

  const r = await admin.post('/admin/contest_add.php', {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    data: sp.toString(),
    failOnStatusCode: false,
    maxRedirects: 0,
  });
  const b = await r.text();
  checkNoPhp(b, `contest_add ${title}`);
  const cm = b.match(/Add Contest (\d+)/);
  if (!cm) throw new Error(`contest not created: ${title} :: ${b.slice(0, 300)}`);
  const cid = parseInt(cm[1], 10);
  createdContests.push(cid);
  if (resetType) exec(`UPDATE contest SET contest_type=0 WHERE contest_id=${cid}`);
  return cid;
}

test.describe('contest types creation and submission', () => {
  test.beforeAll(() => {
    resetDatabase();
    maxSolution = parseInt(query('SELECT COALESCE(MAX(solution_id),0) FROM solution'), 10);
    origProblemCounts = query('SELECT problem_id,submit,accepted FROM problem WHERE problem_id IN (1000,1003,1004)')
      .split(/\r?\n/)
      .filter(Boolean)
      .map((l) => l.split('\t'));
  });

  test.afterAll(() => {
    for (const cid of createdContests) {
      exec(`DELETE FROM solution WHERE contest_id=${cid}`);
      exec(`DELETE FROM contest_problem WHERE contest_id=${cid}`);
      exec(`DELETE FROM privilege WHERE rightstr IN ('m${cid}','c${cid}')`);
      exec(`DELETE FROM contest WHERE contest_id=${cid}`);
    }
    exec(`DELETE FROM solution WHERE solution_id > ${maxSolution}`);
    exec(`DELETE FROM source_code WHERE solution_id > ${maxSolution}`);
    exec(`DELETE FROM source_code_user WHERE solution_id > ${maxSolution}`);
    exec(`DELETE FROM custominput WHERE solution_id > ${maxSolution}`);
    if (loginPasswords.length) {
      exec(`DELETE FROM loginlog WHERE password IN (${loginPasswords.map((p) => `'${p}'`).join(',')})`);
    }
    for (const [pid, submit, accepted] of origProblemCounts) {
      exec(`UPDATE problem SET submit=${submit}, accepted=${accepted} WHERE problem_id=${pid}`);
    }
  });

  test('admin creates public contest; normal/SPJ/remote submissions and ranking', async ({ playwright }) => {
    const admin = await newCtx(playwright, 'admin', { extraHTTPHeaders: { Referer: `${BASE_URL}/admin/` } });
    const user = await newCtx(playwright, 'testuser');
    const user2 = await newCtx(playwright, 'user2');
    const guest = await newCtx(playwright);
    try {
      const cid = await createContest(admin, { title: 'E2E 公开赛', problems: '1000,1003,1004' });
      expect(query(`SELECT CONCAT_WS('|',private,langmask,contest_type,defunct) FROM contest WHERE contest_id=${cid}`)).toBe('0|0|0|N');
      expect(query(`SELECT COUNT(*) FROM contest_problem WHERE contest_id=${cid}`)).toBe('3');
      expect(query(`SELECT COUNT(*) FROM privilege WHERE user_id='admin' AND rightstr='m${cid}'`)).toBe('1');

      // contest page / problem page / submit page
      let r = await user.get(`/contest.php?cid=${cid}`, { failOnStatusCode: false });
      let b = await r.text();
      checkNoPhp(b, 'public contest page');
      expect(r.status()).toBe(200);
      expect(b).toContain('E2E 公开赛');
      expect(b).toContain('A+B Problem');
      expect(b).toContain('带 SPJ 的题目');
      expect(b).toContain('远程评测题目');
      expect(b).toContain(`problem.php?cid=${cid}&pid=0`);

      r = await user.get(`/problem.php?cid=${cid}&pid=0`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'public contest problem page');
      expect(r.status()).toBe(200);
      expect(b).toContain('A+B Problem');

      r = await user.get(`/submitpage.php?cid=${cid}&pid=0`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'public contest submitpage');
      expect(r.status()).toBe(200);
      expect(b).toMatch(/name=["']?source/i);

      // normal problem submission (num 0 -> problem 1000)
      let s = await submitSolution(user, 'testuser', cid, 0, 1, CPP_SRC);
      expect(s.r.status()).toBe(302);
      expect(s.r.headers()['location'] || '').toContain(`cid=${cid}`);
      let sol = latestSolutionOf('testuser');
      expect(sol.problem_id).toBe(1000);
      expect(sol.contest_id).toBe(cid);
      expect(sol.num).toBe(0);
      expect(sol.result).toBe(0);
      expect(sol.language).toBe(1);
      expect(query(`SELECT c_submit FROM contest_problem WHERE contest_id=${cid} AND num=0`)).toBe('1');

      // SPJ problem submission (num 1 -> problem 1003)
      s = await submitSolution(user, 'testuser', cid, 1, 1, CPP_SRC);
      expect(s.r.status()).toBe(302);
      sol = latestSolutionOf('testuser');
      expect(sol.problem_id).toBe(1003);
      expect(sol.contest_id).toBe(cid);
      expect(sol.num).toBe(1);

      // remote_oj problem submission (num 2 -> problem 1004, remote HDU) becomes remote pending
      s = await submitSolution(user, 'testuser', cid, 2, 1, CPP_SRC);
      expect(s.r.status()).toBe(302);
      sol = latestSolutionOf('testuser');
      expect(sol.problem_id).toBe(1004);
      expect(sol.contest_id).toBe(cid);
      expect(sol.num).toBe(2);
      expect(sol.result).toBe(16);
      expect(sol.remote_oj).toBe('HDU');

      // admin can submit inside the contest as well
      s = await submitSolution(admin, 'admin', cid, 0, 1, CPP_SRC);
      expect(s.r.status()).toBe(302);
      sol = latestSolutionOf('admin');
      expect(sol.contest_id).toBe(cid);
      expect(sol.num).toBe(0);

      // guest sees public contest but cannot submit without login
      r = await guest.get(`/contest.php?cid=${cid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'guest contest page');
      expect(b).toContain('E2E 公开赛');
      const before = solutionCountForUser('Guest');
      r = await guest.post('/submit.php', {
        form: { cid: String(cid), pid: '0', language: '1', source: CPP_SRC },
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      b = await r.text();
      checkNoPhp(b, 'guest submit');
      expect(b).toContain('loginpage.php');
      expect(solutionCountForUser('Guest')).toBe(before);

      // status / ranking / statistics pages
      for (const [ctx, label] of [[user, 'user'], [user2, 'user2'], [admin, 'admin']]) {
        r = await ctx.get(`/status.php?cid=${cid}`, { failOnStatusCode: false });
        b = await r.text();
        checkNoPhp(b, `status ${label}`);
        expect(r.status()).toBe(200);
        expect(b).toContain('testuser');
      }
      r = await admin.get(`/contestrank.php?cid=${cid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'contestrank admin');
      expect(b).toContain('testuser');
      r = await user.get(`/contestrank.php?cid=${cid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'contestrank user');
      expect(r.status()).toBe(200);
      r = await user.get(`/contestrank-oi.php?cid=${cid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'contestrank-oi user');
      expect(r.status()).toBe(200);
      r = await admin.get(`/conteststatistics.php?cid=${cid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'conteststatistics admin');
      expect(r.status()).toBe(200);
    } finally {
      await admin.dispose();
      await user.dispose();
      await user2.dispose();
      await guest.dispose();
    }
  });

  test('admin creates password-protected and registerable contests; access and submit rules', async ({ playwright }) => {
    const admin = await newCtx(playwright, 'admin', { extraHTTPHeaders: { Referer: `${BASE_URL}/admin/` } });
    const user = await newCtx(playwright, 'testuser');
    const user2 = await newCtx(playwright, 'user2');
    const guest = await newCtx(playwright);
    try {
      // --- private contest with password and invited user2 ---
      const cid = await createContest(admin, { title: 'E2E 密码赛', priv: '1', password: 'e2epass', problems: '1000', ulist: 'user2' });
      expect(query(`SELECT COUNT(*) FROM privilege WHERE user_id='user2' AND rightstr='c${cid}'`)).toBe('1');

      // uninvited user cannot see the contest
      let r = await user.get(`/contest.php?cid=${cid}`, { failOnStatusCode: false });
      let b = await r.text();
      checkNoPhp(b, 'private contest blocked');
      expect(r.status()).toBe(200);
      expect(b).toMatch(/比赛尚未开始或私有|私有/);
      expect(b).toContain('name=password');

      // uninvited submission rejected
      let before = solutionCountForUser('testuser');
      let s = await submitSolution(user, 'testuser', cid, 0, 1, CPP_SRC);
      expect(solutionCountForUser('testuser')).toBe(before);
      expect(s.b).toMatch(/比赛尚未开始或私有|私有/);

      // wrong password keeps it locked
      r = await user.post(`/contest.php?cid=${cid}`, { form: { password: 'wrong' }, failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'wrong contest password');
      expect(b).toContain('name=password');

      // correct password unlocks contest for this session
      r = await user.post(`/contest.php?cid=${cid}`, { form: { password: 'e2epass' }, failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'contest password ok');
      expect(b).toContain('A+B Problem');
      r = await user.get(`/contest.php?cid=${cid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'contest unlocked page');
      expect(b).toContain('A+B Problem');
      s = await submitSolution(user, 'testuser', cid, 0, 1, CPP_SRC);
      expect(s.r.status()).toBe(302);
      let sol = latestSolutionOf('testuser');
      expect(sol.contest_id).toBe(cid);
      expect(sol.num).toBe(0);

      // invited user2 accesses directly and submits
      r = await user2.get(`/contest.php?cid=${cid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'invited user2 contest page');
      expect(b).toContain('A+B Problem');
      s = await submitSolution(user2, 'user2', cid, 0, 1, CPP_SRC);
      expect(s.r.status()).toBe(302);
      sol = latestSolutionOf('user2');
      expect(sol.contest_id).toBe(cid);
      expect(sol.num).toBe(0);

      // guest with the correct password can view the contest, but still cannot submit
      r = await guest.post(`/contest.php?cid=${cid}`, { form: { password: 'e2epass' }, failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'guest contest password');
      expect(b).toContain('A+B Problem');
      r = await guest.post('/submit.php', {
        form: { cid: String(cid), pid: '0', language: '1', source: CPP_SRC },
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      b = await r.text();
      checkNoPhp(b, 'guest private submit');
      expect(b).toContain('loginpage.php');

      // --- registerable contest (private=3) starting in the future ---
      const regCid = await createContest(admin, {
        title: 'E2E 报名赛',
        priv: '3',
        problems: '1000',
        startDate: dayOffset(1),
        shour: '10',
        endDate: dayOffset(2),
        ehour: '10',
      });

      r = await user2.get(`/contest_register.php?cid=${regCid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'register page');
      expect(b).toContain('postkey');
      let m = b.match(/name=["']?postkey["']?\s+value=["']?([A-Za-z0-9]+)/i);
      expect(m, 'register postkey').toBeTruthy();
      r = await user2.post(`/contest_register.php?cid=${regCid}`, {
        form: { cid: String(regCid), postkey: m[1] },
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      checkNoPhp(await r.text(), 'register post');
      expect(r.status()).toBe(302);
      expect(query(`SELECT COUNT(*) FROM privilege WHERE user_id='user2' AND rightstr='c${regCid}'`)).toBe('1');
      r = await user2.get(`/contest_register.php?cid=${regCid}&registered=1`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'registered page');
      expect(b).toMatch(/已注册|成功/);

      // contest has not started yet: page shows start warning, submit is rejected
      r = await user2.get(`/contest.php?cid=${regCid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'register contest before start');
      expect(b).toMatch(/比赛开始前|尚未开始|未开始/);
      before = solutionCountForUser('user2');
      s = await submitSolution(user2, 'user2', regCid, 0, 1, CPP_SRC);
      expect(solutionCountForUser('user2')).toBe(before);
      expect(s.b).toMatch(/比赛开始前|没有被比赛邀请|没有进行/);

      // simulate contest start: registered user can now view and submit
      exec(`UPDATE contest SET start_time=DATE_SUB(NOW(), INTERVAL 1 HOUR), end_time=DATE_ADD(NOW(), INTERVAL 1 HOUR) WHERE contest_id=${regCid}`);
      r = await user2.get(`/contest.php?cid=${regCid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'register contest started');
      expect(b).toContain('A+B Problem');
      s = await submitSolution(user2, 'user2', regCid, 0, 1, CPP_SRC);
      expect(s.r.status()).toBe(302);
      sol = latestSolutionOf('user2');
      expect(sol.contest_id).toBe(regCid);
      expect(sol.num).toBe(0);

      // registration closes once the contest has started
      r = await user.get(`/contest_register.php?cid=${regCid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'register page after start');
      m = b.match(/name=["']?postkey["']?\s+value=["']?([A-Za-z0-9]+)/i);
      expect(m, 'register postkey after start').toBeTruthy();
      r = await user.post(`/contest_register.php?cid=${regCid}`, {
        form: { cid: String(regCid), postkey: m[1] },
        failOnStatusCode: false,
      });
      b = await r.text();
      checkNoPhp(b, 'register closed');
      expect(b).toMatch(/比赛开始后停止注册|停止注册/);
      expect(query(`SELECT COUNT(*) FROM privilege WHERE user_id='testuser' AND rightstr='c${regCid}'`)).toBe('0');

      // unregistered user cannot submit to the registerable contest
      before = solutionCountForUser('testuser');
      s = await submitSolution(user, 'testuser', regCid, 0, 1, CPP_SRC);
      expect(solutionCountForUser('testuser')).toBe(before);
      expect(s.b).toMatch(/比赛尚未开始或私有|私有|不被邀请/);
    } finally {
      await admin.dispose();
      await user.dispose();
      await user2.dispose();
      await guest.dispose();
    }
  });

  test('admin creates language-restricted and subnet-restricted contests', async ({ playwright }) => {
    const admin = await newCtx(playwright, 'admin', { extraHTTPHeaders: { Referer: `${BASE_URL}/admin/` } });
    const user = await newCtx(playwright, 'testuser');
    try {
      // only C(0) and C++(1) allowed -> Java(3) forbidden
      const langCid = await createContest(admin, { title: 'E2E 语言限制赛', problems: '1000', langs: ['0', '1'] });
      const mask = parseInt(query(`SELECT langmask FROM contest WHERE contest_id=${langCid}`), 10);
      expect(mask & 1).toBe(0);
      expect(mask & 2).toBe(0);
      expect(mask & 8).toBe(8);

      let r = await user.get(`/submitpage.php?cid=${langCid}&pid=0`, { failOnStatusCode: false });
      let b = await r.text();
      checkNoPhp(b, 'lang restricted submitpage');
      expect(r.status()).toBe(200);
      let before = solutionCountForUser('testuser');
      let s = await submitSolution(user, 'testuser', langCid, 0, 3, 'public class Main{}');
      expect(solutionCountForUser('testuser')).toBe(before);
      expect(s.b).toMatch(/使用未知的编程语言|NO_PLS/);
      s = await submitSolution(user, 'testuser', langCid, 0, 1, CPP_SRC);
      expect(s.r.status()).toBe(302);
      expect(latestSolutionOf('testuser').contest_id).toBe(langCid);

      // subnet not containing 127.0.0.1 -> blocked
      const blockedCid = await createContest(admin, { title: 'E2E 子网限制赛', problems: '1000', subnet: '10.0.0.0/8' });
      r = await user.get(`/contest.php?cid=${blockedCid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'subnet blocked contest page');
      expect(b).toContain('Not in');
      expect(b).toContain('子网');
      before = solutionCountForUser('testuser');
      s = await submitSolution(user, 'testuser', blockedCid, 0, 1, CPP_SRC);
      expect(solutionCountForUser('testuser')).toBe(before);
      expect(s.b).toContain('Not in');

      // subnet containing 127.0.0.1 -> allowed
      const allowedCid = await createContest(admin, { title: 'E2E 子网允许赛', problems: '1000', subnet: '127.0.0.0/8' });
      r = await user.get(`/contest.php?cid=${allowedCid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'subnet allowed contest page');
      expect(b).toContain('A+B Problem');
      s = await submitSolution(user, 'testuser', allowedCid, 0, 1, CPP_SRC);
      expect(s.r.status()).toBe(302);
      expect(latestSolutionOf('testuser').contest_id).toBe(allowedCid);
    } finally {
      await admin.dispose();
      await user.dispose();
    }
  });

  test('admin creates VIP, NOIP and personal limited-time contests', async ({ playwright }) => {
    const admin = await newCtx(playwright, 'admin', { extraHTTPHeaders: { Referer: `${BASE_URL}/admin/` } });
    const user = await newCtx(playwright, 'testuser');
    const user2 = await newCtx(playwright, 'user2');
    let fresh = null;
    try {
      // --- VIP contest: private=1 + [VIP] in title ---
      const vipCid = await createContest(admin, { title: 'E2E [VIP] 专享赛', priv: '1', problems: '1000' });
      // existing session was created before this contest existed -> no c<cid> yet
      let r = await user.get(`/contest.php?cid=${vipCid}`, { failOnStatusCode: false });
      let b = await r.text();
      checkNoPhp(b, 'vip contest before relogin');
      expect(b).toMatch(/私有/);

      // fresh login grants c<cid> for all [VIP] contests
      fresh = await loginFresh(playwright, 'testuser', 'root123');
      r = await fresh.get(`/contest.php?cid=${vipCid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'vip contest after relogin');
      expect(b).toContain('A+B Problem');
      let s = await submitSolution(fresh, 'testuser', vipCid, 0, 1, CPP_SRC);
      expect(s.r.status()).toBe(302);
      expect(latestSolutionOf('testuser').contest_id).toBe(vipCid);

      // non-vip user2 is blocked
      r = await user2.get(`/contest.php?cid=${vipCid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'vip contest user2');
      expect(b).toMatch(/私有/);
      let before = solutionCountForUser('user2');
      s = await submitSolution(user2, 'user2', vipCid, 0, 1, CPP_SRC);
      expect(solutionCountForUser('user2')).toBe(before);

      // --- NOIP contest via title keyword ---
      const noipCid = await createContest(admin, { title: 'E2E noip 模拟赛', problems: '1000' });
      s = await submitSolution(user, 'testuser', noipCid, 0, 1, CPP_SRC);
      expect(s.r.status()).toBe(302);
      expect(latestSolutionOf('testuser').contest_id).toBe(noipCid);
      r = await user.get(`/status.php?cid=${noipCid}&top=10`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'noip status user');
      expect(b).toMatch(/比赛进行中/);
      r = await user.get(`/contestrank.php?cid=${noipCid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'noip rank user');
      expect(b).toMatch(/比赛进行中/);
      r = await user.get(`/conteststatistics.php?cid=${noipCid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'noip statistics user');
      expect(b).toMatch(/比赛进行中/);
      // admin bypasses NOIP hiding
      r = await admin.get(`/status.php?cid=${noipCid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'noip status admin');
      expect(b).toContain('testuser');
      r = await admin.get(`/contestrank.php?cid=${noipCid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'noip rank admin');
      expect(b).toContain('testuser');
      r = await admin.get(`/conteststatistics.php?cid=${noipCid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'noip statistics admin');
      expect(r.status()).toBe(200);

      // --- NOIP contest via contest_type bit 4 (16) without keyword in title ---
      const typeNoipCid = await createContest(admin, { title: 'E2E 锁榜赛', problems: '1000', types: ['4'] });
      expect(query(`SELECT contest_type FROM contest WHERE contest_id=${typeNoipCid}`)).toBe('16');
      s = await submitSolution(user, 'testuser', typeNoipCid, 0, 1, CPP_SRC);
      expect(s.r.status()).toBe(302);
      r = await user.get(`/status.php?cid=${typeNoipCid}&top=10`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'type noip status');
      expect(b).toMatch(/比赛进行中/);
      r = await user.get(`/contestrank.php?cid=${typeNoipCid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'type noip rank');
      expect(b).toMatch(/比赛进行中|禁止排名/);

      // --- personal limited-time contest (description contains 限时) ---
      // Note: contest-check.php currently clears $view_description before the 限时 check,
      // so the personal countdown branch is dormant; verify creation, page and submission.
      const limitCid = await createContest(admin, { title: 'E2E 限时赛', problems: '1000', description: '<p>个人限时60分钟训练赛</p>' });
      expect(query(`SELECT description FROM contest WHERE contest_id=${limitCid}`)).toContain('限时60分钟');
      r = await user.get(`/contest.php?cid=${limitCid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'limit contest page');
      expect(r.status()).toBe(200);
      expect(b).toContain('A+B Problem');
      s = await submitSolution(user, 'testuser', limitCid, 0, 1, CPP_SRC);
      expect(s.r.status()).toBe(302);
      expect(latestSolutionOf('testuser').contest_id).toBe(limitCid);

      // admin can view the limited-time contest too
      r = await admin.get(`/contest.php?cid=${limitCid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'limit contest admin');
      expect(r.status()).toBe(200);
    } finally {
      if (fresh) await fresh.dispose();
      await admin.dispose();
      await user.dispose();
      await user2.dispose();
    }
  });

  test('admin creates locked contest types and ended upsolving-blocked contest', async ({ playwright }) => {
    const admin = await newCtx(playwright, 'admin', { extraHTTPHeaders: { Referer: `${BASE_URL}/admin/` } });
    const user = await newCtx(playwright, 'testuser');
    const user2 = await newCtx(playwright, 'user2');
    const teacher = await newCtx(playwright, 'teacher');
    try {
      // bits: 0 source-for-exam, 1 download, 2 ranklist, 3 others-status, 5 show-diff, 6 upsolving, 7 only-last, 8 AI
      const cid = await createContest(admin, {
        title: 'E2E 全锁定赛',
        problems: '1000',
        types: ['0', '1', '2', '3', '5', '6', '7', '8'],
      });
      expect(query(`SELECT contest_type FROM contest WHERE contest_id=${cid}`)).toBe('495');

      // only-last-submission: second submit marks the first one as test-run (result=13)
      let s = await submitSolution(user, 'testuser', cid, 0, 1, CPP_SRC);
      expect(s.r.status()).toBe(302);
      const first = latestSolutionOf('testuser');
      expect(first.contest_id).toBe(cid);
      s = await submitSolution(user, 'testuser', cid, 0, 1, CPP_SRC);
      expect(s.r.status()).toBe(302);
      const second = latestSolutionOf('testuser');
      expect(second.solution_id).toBeGreaterThan(first.solution_id);
      expect(query(`SELECT result FROM solution WHERE solution_id=${first.solution_id}`)).toBe('13');
      expect(query(`SELECT result FROM solution WHERE solution_id=${second.solution_id}`)).toBe('0');

      // rank / statistics blocked for normal users by contest_type bits
      let r = await user.get(`/contestrank.php?cid=${cid}`, { failOnStatusCode: false });
      let b = await r.text();
      checkNoPhp(b, 'locked rank');
      expect(b).toMatch(/禁止排名|比赛进行中/);
      r = await user.get(`/conteststatistics.php?cid=${cid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'locked statistics');
      expect(b).toMatch(/比赛进行中|禁止排名/);
      r = await admin.get(`/contestrank.php?cid=${cid}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'locked rank admin');
      expect(r.status()).toBe(200);
      expect(b).toContain('testuser');

      // hide others' status: user2 asking for testuser's submissions only sees own,
      // while a source_browser (teacher) can still see others
      r = await user2.get(`/status.php?cid=${cid}&user_id=testuser`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'locked status hide others');
      expect(b).not.toContain('testuser');
      r = await teacher.get(`/status.php?cid=${cid}&user_id=testuser`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'locked status source_browser');
      expect(b).toContain('testuser');

      // diff / AI / source endpoints in the locked contest
      r = await user.get(`/reinfo.php?sid=${second.solution_id}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'locked reinfo');
      expect(r.status()).toBe(200);
      r = await user.get(`/ceinfo.php?sid=${second.solution_id}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'locked ceinfo');
      expect(r.status()).toBe(200);
      r = await user.get(`/showsource.php?id=${second.solution_id}`, { failOnStatusCode: false });
      b = await r.text();
      checkNoPhp(b, 'locked showsource');
      expect(r.status()).toBe(200);

      // ended contest with upsolving forbidden (bit 6 = 64)
      const upCid = await createContest(admin, {
        title: 'E2E 禁止补题赛',
        problems: '1000',
        types: ['6'],
        startDate: dayOffset(-2),
        shour: '0',
        endDate: dayOffset(-1),
        ehour: '23',
      });
      expect(query(`SELECT contest_type FROM contest WHERE contest_id=${upCid}`)).toBe('64');
      r = await user.get(`/submitpage.php?cid=${upCid}&pid=0`, {
        failOnStatusCode: false,
        headers: { Referer: `${BASE_URL}/contest.php?cid=${upCid}` },
      });
      b = await r.text();
      checkNoPhp(b, 'upsolving blocked submitpage');
      expect(b).toMatch(/禁止.?补题/);
      const before = solutionCountForUser('testuser');
      s = await submitSolution(user, 'testuser', upCid, 0, 1, CPP_SRC);
      expect(solutionCountForUser('testuser')).toBe(before);
      expect(s.b).toMatch(/没有被比赛邀请|没有进行/);
    } finally {
      await admin.dispose();
      await user.dispose();
      await user2.dispose();
      await teacher.dispose();
    }
  });
});
