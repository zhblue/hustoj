// Guard-branch coverage for problem.php, contest-check.php (personal time limit),
// submit.php error paths and contestrank2/3/4/5.php entry/warning/JSON branches.
const { test, expect } = require('@playwright/test');
const { storageFor, assertNoPhpError } = require('../helpers/common');
const { resetDatabase, query, exec } = require('../helpers/db');
const { withGlobal } = require('../helpers/config');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';

async function newCtx(playwright, user, headers = {}) {
  const opts = { baseURL: BASE_URL, ignoreHTTPSErrors: true, extraHTTPHeaders: { Referer: `${BASE_URL}/`, ...headers } };
  if (user) opts.storageState = storageFor(user);
  return playwright.request.newContext(opts);
}

async function hit(ctx, url, label) {
  const res = await ctx.get(url, { failOnStatusCode: false });
  const body = await res.text();
  expect(res.status(), `status ${url}`).toBeLessThan(500);
  assertNoPhpError(body, label || url);
  return body;
}

async function postForm(ctx, url, form, label) {
  const res = await ctx.post(url, { form, failOnStatusCode: false, maxRedirects: 0 });
  const body = await res.text();
  expect(res.status(), `status ${url}`).toBeLessThan(500);
  assertNoPhpError(body, label || url);
  return body;
}

const SOL_COLS = '(solution_id,problem_id,user_id,nick,time,memory,in_date,result,language,ip,contest_id,valid,num,code_length,judgetime,pass_rate,first_time,lint_error,judger,remote_oj,remote_id)';

test.describe('problem and contest guard branches', () => {
  test.beforeAll(() => resetDatabase());

  test('problem.php: missing args, private contest, used-in-contest, defunct contest, free practice and NOIP', async ({ playwright }) => {
    test.setTimeout(180000);
    const guest = await newCtx(playwright, null);
    const admin = await newCtx(playwright, 'admin');
    try {
      // no id / cid / pid at all
      await hit(guest, '/problem.php', 'problem no args guest');
      await hit(admin, '/problem.php', 'problem no args admin');

      // contest mode: private contest without invite, with admin override, and non-existent contest
      const priv = await hit(guest, '/problem.php?cid=1003&pid=0&tp=bs3', 'problem private contest guest');
      expect(priv.length).toBeGreaterThan(50);
      const privAdmin = await hit(admin, '/problem.php?cid=1003&pid=0&tp=bs3', 'problem private contest admin');
      expect(privAdmin).toContain('私密比赛题 A');
      const missing = await hit(guest, '/problem.php?cid=99999&pid=0&tp=bs3', 'problem missing contest');
      expect(missing.length).toBeGreaterThan(50);

      // problem used in an active contest, shown to a guest
      const used = await hit(guest, '/problem.php?id=2000&tp=bs3', 'problem used in contest');
      expect(used.length).toBeGreaterThan(50);
      // exam-mode config hides the contest hint list
      await withGlobal('$OJ_EXAM_CONTEST_ID=1000;', async () => {
        await hit(guest, '/problem.php?id=2000&tp=bs3', 'problem used exam mode');
      });

      // free practice allows guests to see problems reserved for contests / defunct rows
      await withGlobal('$OJ_FREE_PRACTICE=true;', async () => {
        const free = await hit(guest, '/problem.php?id=2000&tp=bs3', 'problem free practice');
        expect(free).toContain('比赛 A+B');
        await hit(guest, '/problem.php?id=1002&tp=bs3', 'problem free practice defunct');
      });

      // defunct contest (1008) with admin: contest_ok forced false then admin override
      exec(`INSERT IGNORE INTO contest_problem (contest_id,problem_id,title,num,c_accepted,c_submit) VALUES (1008,1000,'E2E Defunct Contest',0,0,0)`);
      try {
        const adminDefunct = await hit(admin, '/problem.php?cid=1008&pid=0&tp=bs3', 'problem defunct contest admin');
        expect(adminDefunct.length).toBeGreaterThan(100);
      } finally {
        exec(`DELETE FROM contest_problem WHERE contest_id=1008 AND problem_id=1000`);
      }

      // NOIP contest active: accepted/submit masked and hint hidden for non-admin
      exec(`UPDATE contest SET start_time=DATE_SUB(NOW(), INTERVAL 1 DAY), end_time=DATE_ADD(NOW(), INTERVAL 1 DAY) WHERE contest_id=1007`);
      try {
        const adminNoip = await hit(admin, '/problem.php?id=7000&tp=bs3', 'problem noip admin');
        expect(adminNoip).toContain('NOIP');
        await withGlobal('$OJ_NOIP_HINT=true;', async () => {
          await hit(admin, '/problem.php?id=7000&tp=bs3', 'problem noip admin hint on');
        });
        await withGlobal('$OJ_FREE_PRACTICE=true;', async () => {
          const guestNoip = await hit(guest, '/problem.php?id=7000&tp=bs3', 'problem noip guest free');
          expect(guestNoip.length).toBeGreaterThan(100);
        });
      } finally {
        exec(`UPDATE contest SET start_time=DATE_SUB(NOW(), INTERVAL 10 DAY), end_time=DATE_SUB(NOW(), INTERVAL 9 DAY) WHERE contest_id=1007`);
      }
    } finally {
      await guest.dispose();
      await admin.dispose();
    }
  });

  test('contest-check.php: personal time limit first login, forwarded headers, expiry and default duration', async ({ playwright }) => {
    test.setTimeout(120000);
    const cleanLogin = () => exec(`DELETE FROM loginlog WHERE user_id='testuser' AND password='c1005'`);
    const userFwd = await newCtx(playwright, 'testuser', { 'X-Forwarded-For': '10.1.2.3, 192.168.1.1' });
    const userReal = await newCtx(playwright, 'testuser', { 'X-Real-IP': '10.9.8.7' });
    const userPlain = await newCtx(playwright, 'testuser');
    try {
      await withGlobal('$OJ_LIMIT_TO_1_IP=false;', async () => {
      cleanLogin();
      const first = await hit(userFwd, '/contest.php?cid=1005&e2e=1&tp=bs3', 'limit first login fwd');
      expect(first).toContain('time_left');
      expect(query("SELECT ip FROM loginlog WHERE user_id='testuser' AND password='c1005' ORDER BY time DESC LIMIT 1")).toBe('10.1.2.3');

      cleanLogin();
      const real = await hit(userReal, '/contest.php?cid=1005&e2e=2&tp=bs3', 'limit first login real ip');
      expect(real).toContain('time_left');
      expect(query("SELECT ip FROM loginlog WHERE user_id='testuser' AND password='c1005' ORDER BY time DESC LIMIT 1")).toBe('10.9.8.7');

      // expired personal window -> denied
      exec(`UPDATE loginlog SET time=DATE_SUB(NOW(), INTERVAL 3 HOUR) WHERE user_id='testuser' AND password='c1005'`);
      const expired = await hit(userPlain, '/contest.php?cid=1005&e2e=3&tp=bs3', 'limit expired');
      expect(expired).not.toContain('time_left');

      // description with 限时 but no "分钟" number falls back to 120 minutes
      exec(`UPDATE contest SET description='限时训练赛' WHERE contest_id=1005`);
      cleanLogin();
      try {
        const fallback = await hit(userPlain, '/contest.php?cid=1005&e2e=4&tp=bs3', 'limit fallback 120');
        expect(fallback).toContain('time_left');
        expect(query("SELECT ip FROM loginlog WHERE user_id='testuser' AND password='c1005' ORDER BY time DESC LIMIT 1")).toBe('127.0.0.1');
      } finally {
        exec(`UPDATE contest SET description='个人限时60分钟训练赛' WHERE contest_id=1005`);
      }
      });
    } finally {
      cleanLogin();
      await userFwd.dispose();
      await userReal.dispose();
      await userPlain.dispose();
    }
  });

  test('submit.php: not-in-contest, missing contest problem, too long source, X-Forwarded-For and vcode', async ({ playwright }) => {
    test.setTimeout(120000);
    const admin = await newCtx(playwright, 'admin');
    const userFwd = await newCtx(playwright, 'user2', { 'X-Forwarded-For': '9.9.9.9, 8.8.8.8' });
    const user = await newCtx(playwright, 'user2');
    const maxId = parseInt(query('SELECT COALESCE(MAX(solution_id),0) FROM solution'), 10) || 0;
    const cleanupIds = [];
    try {
      // admin can pass contest-check but contest 1002 has not started -> not in contest
      const notIn = await postForm(admin, '/submit.php', { cid: '1002', pid: '0', language: '1', source: 'int main(){return 0;}' }, 'submit not in contest');
      expect(notIn).toMatch(/没有被比赛邀请|not invited|not running/i);

      // contest problem slot missing
      const noProb = await postForm(user, '/submit.php', { cid: '1000', pid: '9', language: '1', source: 'int main(){return 0;}' }, 'submit missing contest problem');
      expect(noProb.length).toBeGreaterThan(20);

      // source longer than 65536 bytes
      const big = await postForm(user, '/submit.php', { id: '1000', language: '1', source: 'a'.repeat(70000) }, 'submit too long');
      expect(big).toMatch(/太长|Too long/i);

      // forwarded ip recorded on real submission
      exec(`UPDATE solution SET in_date=DATE_SUB(in_date, INTERVAL 1 HOUR) WHERE user_id='user2'`);
      const ok = await postForm(userFwd, '/submit.php', { id: '1001', language: '1', source: '#include <stdio.h>\nint main(){return 0;}\n' }, 'submit fwd ip');
      const newId = parseInt(query("SELECT solution_id FROM solution WHERE user_id='user2' ORDER BY solution_id DESC LIMIT 1"), 10);
      expect(newId, 'new solution inserted').toBeGreaterThan(maxId);
      if (newId > maxId) cleanupIds.push(newId);
      expect(query(`SELECT ip FROM solution WHERE solution_id=${newId}`)).toBe('9.9.9.9');

      // more than 50 pending solutions forces vcode
      const pending = [];
      for (let i = 1; i <= 51; i++) {
        const id = maxId + 500 + i;
        pending.push(id);
        cleanupIds.push(id);
      }
      exec(`INSERT INTO solution ${SOL_COLS} VALUES ${pending.map((id) => `(${id},1000,'user2','用户二',10,1000,DATE_SUB(NOW(), INTERVAL 5 MINUTE),0,1,'127.0.0.1',0,0,-1,40,NOW(),0,0,0,'LOCAL','','')`).join(',')}`);
      const vcode = await postForm(user, '/submit.php', { id: '1000', language: '1', source: 'int main(){return 1;}' }, 'submit vcode required');
      expect(vcode).toMatch(/验证码|Verification Code/i);
    } finally {
      if (cleanupIds.length) exec(`DELETE FROM solution WHERE solution_id IN (${cleanupIds.join(',')})`);
      await admin.dispose();
      await userFwd.dispose();
      await user.dispose();
    }
  });

  test('contestrank2/3/4/5 guards, NOIP warnings, lock branches and contestrank3 JSON mapping', async ({ playwright }) => {
    test.setTimeout(180000);
    const admin = await newCtx(playwright, 'admin');
    const guest = await newCtx(playwright, null);
    const user = await newCtx(playwright, 'testuser');
    const maxId = parseInt(query('SELECT COALESCE(MAX(solution_id),0) FROM solution'), 10) || 0;
    const ids = [];
    try {
      // missing cid entry guards
      for (const p of ['/contestrank2.php', '/contestrank3.php', '/contestrank4.php', '/contestrank5.php', '/conteststatistics.php']) {
        const body = await hit(admin, p, `rank missing cid ${p}`);
        expect(body).toMatch(/No Such Contest/i);
      }

      // active contests with lock percent: rank2/4/5 lock branches
      for (const p of [
        '/contestrank2.php?cid=1000&lock_percent=0.5&tp=bs3',
        '/contestrank4.php?cid=1000&lock_percent=0.5&tp=bs3',
        '/contestrank5.php?cid=1000&lock_percent=0.5&tp=bs3',
        '/contestrank2.php?cid=1001&lock_percent=0.5&tp=bs3',
        '/contestrank4.php?cid=1001&lock_percent=0.5&tp=bs3',
        '/contestrank5.php?cid=1001&lock_percent=0.5&tp=bs3',
      ]) {
        await hit(admin, p, `rank lock ${p}`);
        await hit(guest, p, `rank lock guest ${p}`);
      }

      // ended contest 1001: contestrank3 JSON submit/team with every result mapping
      const results = [5, 6, 7, 8, 9, 10, 11, 12, 0, 3];
      const values = [];
      results.forEach((r, i) => {
        const id = maxId + 400 + i;
        ids.push(id);
        const pid = i % 2 === 0 ? 2100 : 2101;
        const uid = i % 2 === 0 ? 'testuser' : 'admin';
        const nick = uid === 'testuser' ? '测试用户' : '管理员';
        values.push(`(${id},${pid},'${uid}','${nick}',10,1000,DATE_SUB(NOW(), INTERVAL ${9 * 24 * 60 - 10 + i} MINUTE),${r},1,'127.0.0.1',1001,1,${i % 2},50,NOW(),0.5,0,0,'LOCAL','','')`);
      });
      exec(`INSERT INTO solution ${SOL_COLS} VALUES ${values.join(',')}`);
      // admin can read the contestrank3 JSON feed (guest requests are redirected to login)
      const body = await hit(admin, `/contestrank3.php?cid=1001&lock_percent=0.5&type=json&list=submit&tp=bs3`, 'rank3 json submit admin');
      const arr = JSON.parse(body);
      expect(Array.isArray(arr)).toBe(true);
      expect(arr.length).toBeGreaterThan(0);
      const mapped = new Set(arr.map((x) => x.resultID));
      for (const code of [0, 1, 2, 3, 4, 5, 6, 7, -1]) expect(mapped.has(code), `resultID ${code}`).toBe(true);
      const teamBody = await hit(admin, `/contestrank3.php?cid=1001&lock_percent=0.5&type=json&list=team&tp=bs3`, 'rank3 json team admin');
      const teams = JSON.parse(teamBody);
      expect(Array.isArray(teams)).toBe(true);
      expect(teams.length).toBeGreaterThan(0);

      // extra submissions in contest 1000 to hit pre-start return, locked branch and pass_rate accumulation
      const extra = [
        [2002, 'testuser', '测试用户', 4, 1, -2 * 24 * 60, 1.0],
        [2002, 'testuser', '测试用户', 7, 2, 0, 0.5],
        [2001, 'testuser', '测试用户', 7, 1, -35, 0.4],
        [2001, 'testuser', '测试用户', 8, 1, -34, 0.8],
        [2001, 'testuser', '测试用户', 4, 1, -33, 1.0],
      ];
      const extraVals = extra.map(([pid, uid, nick, res, num, minutes, rate], i) => {
        const id = maxId + 450 + i;
        ids.push(id);
        const inDate = minutes === 0 ? 'NOW()' : `DATE_SUB(NOW(), INTERVAL ${-minutes} MINUTE)`;
        return `(${id},${pid},'${uid}','${nick}',10,1000,${inDate},${res},1,'127.0.0.1',1000,1,${num},50,NOW(),${rate},0,0,'LOCAL','','')`;
      });
      exec(`INSERT INTO solution ${SOL_COLS} VALUES ${extraVals.join(',')}`);
      await hit(admin, '/contestrank4.php?cid=1000&lock_percent=0.5&tp=bs3', 'rank4 lock extra admin');
      await hit(guest, '/contestrank5.php?cid=1000&lock_percent=0.5&tp=bs3', 'rank5 pass rate guest');
      await hit(user, '/contestrank5.php?cid=1000&lock_percent=0.5&tp=bs3', 'rank5 pass rate user');

      // NOIP contest active: non-admin gets warning page on rank4/rank5/statistics
      exec(`UPDATE contest SET start_time=DATE_SUB(NOW(), INTERVAL 1 DAY), end_time=DATE_ADD(NOW(), INTERVAL 1 DAY) WHERE contest_id=1007`);
      try {
        for (const p of [
          '/contestrank4.php?cid=1007&lock_percent=0.5&tp=bs3',
          '/contestrank5.php?cid=1007&lock_percent=0.5&tp=bs3',
          '/conteststatistics.php?cid=1007&tp=bs3',
        ]) {
          const warn = await hit(guest, p, `noip warning ${p}`);
          expect(warn).toMatch(/比赛进行中，结束后才能查看结果|does not show result/i);
          await hit(admin, p, `noip admin ${p}`);
        }
      } finally {
        exec(`UPDATE contest SET start_time=DATE_SUB(NOW(), INTERVAL 10 DAY), end_time=DATE_SUB(NOW(), INTERVAL 9 DAY) WHERE contest_id=1007`);
      }
    } finally {
      if (ids.length) exec(`DELETE FROM solution WHERE solution_id IN (${ids.join(',')})`);
      await admin.dispose();
      await guest.dispose();
      await user.dispose();
    }
  });
});
