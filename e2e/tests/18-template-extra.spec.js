// Extra template-branch coverage: private/missing/future/empty contest ranking pages,
// problem-reuse rank cells, ranking tie/medal branches and problemstatus pagination.
const { test, expect } = require('@playwright/test');
const { TEMPLATES, storageFor, assertNoPhpError } = require('../helpers/common');
const { resetDatabase, query, exec } = require('../helpers/db');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';

async function newCtx(playwright, user) {
  const opts = { baseURL: BASE_URL, ignoreHTTPSErrors: true, extraHTTPHeaders: { Referer: `${BASE_URL}/` } };
  if (user && user !== 'guest') opts.storageState = storageFor(user);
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
  const res = await ctx.post(url, { form, failOnStatusCode: false });
  const body = await res.text();
  expect(res.status(), `status ${url}`).toBeLessThan(500);
  assertNoPhpError(body, label || url);
  return body;
}

const RANK_PATHS = [
  ['contestrank.php', '/contestrank.php?cid=%CID%'],
  ['contestrank-oi.php', '/contestrank-oi.php?cid=%CID%'],
  ['conteststatistics.php', '/conteststatistics.php?cid=%CID%'],
  ['contestrank4.php', '/contestrank4.php?cid=%CID%'],
  ['contestrank5.php', '/contestrank5.php?cid=%CID%'],
  ['contestrank2.php', '/contestrank2.php?cid=%CID%'],
];

test.describe('template extra branches', () => {
  test.beforeAll(() => resetDatabase());

  test('private, empty, missing and future contest ranking pages across templates', async ({ playwright }) => {
    test.setTimeout(420000);
    const guest = await newCtx(playwright, 'guest');
    const admin = await newCtx(playwright, 'admin');
    try {
      for (const tpl of TEMPLATES) {
        for (const [name, tpl2] of RANK_PATHS) {
          const u = (cid, extra = '') => `${tpl2.replace('%CID%', String(cid))}&tp=${tpl}${extra}`;

          // private contest 1003: wrong password, correct password, admin bypass
          await postForm(guest, u(1003), { password: 'bad-password' }, `${tpl}/${name} private bad pw`);
          await hit(guest, u(1003), `${tpl}/${name} private guest`);
          await postForm(guest, u(1003), { password: 'secret' }, `${tpl}/${name} private ok pw`);
          await hit(guest, u(1003), `${tpl}/${name} private unlocked`);
          await hit(admin, u(1003), `${tpl}/${name} private admin`);

          // empty active contest 1010 (no submissions)
          await hit(guest, u(1010), `${tpl}/${name} empty`);
          await hit(admin, u(1010), `${tpl}/${name} empty admin`);

          // future contest 1002 and non-existent contest 99999
          await hit(admin, u(1002), `${tpl}/${name} future admin`);
          await hit(guest, u(1002), `${tpl}/${name} future guest`);
          await hit(admin, u(99999), `${tpl}/${name} missing admin`);
          await hit(guest, u(99999), `${tpl}/${name} missing guest`);
        }

        // contestrank3 branching (missing / future / empty / private / noip)
        for (const cid of [1003, 1010, 1002, 99999, 1001]) {
          await hit(admin, `/contestrank3.php?cid=${cid}&lock_percent=0.5&tp=${tpl}`, `${tpl}/contestrank3 ${cid} admin`);
          await hit(guest, `/contestrank3.php?cid=${cid}&lock_percent=0.5&tp=${tpl}`, `${tpl}/contestrank3 ${cid} guest`);
        }
      }

      // key assertions on a couple of representative templates
      const priv = await hit(guest, '/contestrank-oi.php?cid=1003&tp=bs3', 'bs3 private oi');
      expect(priv.length).toBeGreaterThan(100);
      const empty = await hit(guest, '/contestrank4.php?cid=1010&tp=backrooms', 'backrooms empty rank4');
      expect(empty.length).toBeGreaterThan(100);
      const missing = await hit(admin, '/contestrank3.php?cid=99999&lock_percent=0.5&tp=bs3', 'bs3 rank3 missing');
      expect(missing.length).toBeGreaterThan(50);
    } finally {
      await guest.dispose();
      await admin.dispose();
    }
  });

  test('contest 1000 with 4+ teams, rank ties, medals, reuse branch and rank3 results', async ({ playwright }) => {
    test.setTimeout(300000);
    const maxId = parseInt(query('SELECT COALESCE(MAX(solution_id),0) FROM solution'), 10) || 0;
    const userIds = ['e2ecov1', 'e2ecov2', 'e2ecov3', 'e2ecov4'];
    const guids = ['e2e-cov-1', 'e2e-cov-2', 'e2e-cov-3', 'e2e-cov-4'];
    const solIds = [maxId + 101, maxId + 102, maxId + 103, maxId + 104, maxId + 105, maxId + 106, maxId + 107, maxId + 108];
    const extraSolIds = [];
    const admin = await newCtx(playwright, 'admin');
    const guest = await newCtx(playwright, 'guest');
    const user = await newCtx(playwright, 'testuser');
    try {
      // extra capable teams with equal solved/time to hit comparator and medal branches
      exec(`INSERT IGNORE INTO users (user_id,email,password,defunct,ip,reg_time,expiry_date,volume,language,nick,school,parent_phone,group_name,activecode,submit,solved,accesstime)
        VALUES ${userIds.map((u, i) => `('${u}','${u}@localhost','UuBmHH15CttiaD5DQChCyPm2cxY0NTZi','N','127.0.0.1',NOW(),'2099-01-01',1,1,'队伍${i + 1}','HUSTOJ','','D','',0,0,NOW())`).join(',')}`);
      const insSol = (id, uid, nick, pid, res, minutes, rate, num) => `(${id},${pid},'${uid}','${nick}',10,1000,DATE_SUB(NOW(), INTERVAL ${minutes} MINUTE),${res},1,'127.0.0.1',1000,1,${num},40,NOW(),${rate},0,0,'LOCAL','','')`;
      exec(`INSERT INTO solution (solution_id,problem_id,user_id,nick,time,memory,in_date,result,language,ip,contest_id,valid,num,code_length,judgetime,pass_rate,first_time,lint_error,judger,remote_oj,remote_id) VALUES
        ${insSol(solIds[0], 'e2ecov1', '队伍1', 2000, 4, 40, 1.0, 0)},
        ${insSol(solIds[1], 'e2ecov2', '队伍2', 2000, 4, 40, 1.0, 0)},
        ${insSol(solIds[2], 'e2ecov3', '队伍3', 2000, 4, 50, 1.0, 0)},
        ${insSol(solIds[3], 'e2ecov4', '队伍4', 2000, 4, 55, 1.0, 0)},
        ${insSol(solIds[4], 'e2ecov1', '队伍1', 2001, 7, 35, 0.5, 1)},
        ${insSol(solIds[5], 'e2ecov2', '队伍2', 2001, 6, 36, 0.6, 1)},
        ${insSol(solIds[6], 'e2ecov3', '队伍3', 2001, 8, 37, 0.7, 1)},
        ${insSol(solIds[7], 'e2ecov4', '队伍4', 2001, 9, 38, 0.8, 1)}`);
      // extra submissions in contest 1000 covering remaining result codes for contestrank3 JSON output
      const extraResults = [5, 6, 7, 8, 9, 10, 11, 12, 13, 3, 2, 1, 0];
      let nextId = maxId + 201;
      const values = [];
      for (let i = 0; i < extraResults.length; i++) {
        const id = nextId++;
        extraSolIds.push(id);
        values.push(`(${id},2002,'e2ecov${(i % 4) + 1}','队伍${(i % 4) + 1}',5,512,DATE_SUB(NOW(), INTERVAL ${60 + i} MINUTE),${extraResults[i]},2,'127.0.0.1',1000,1,2,30,NOW(),0.1,0,0,'LOCAL','','')`);
      }
      exec(`INSERT INTO solution (solution_id,problem_id,user_id,nick,time,memory,in_date,result,language,ip,contest_id,valid,num,code_length,judgetime,pass_rate,first_time,lint_error,judger,remote_oj,remote_id) VALUES ${values.join(',')}`);
      // make ended-contest problem 2100 also belong to active contest 1000 -> plain PID cell branch
      exec(`INSERT IGNORE INTO contest_problem (contest_id,problem_id,title,num,c_accepted,c_submit) VALUES (1000,2100,'E2E Dup Ended',4,0,0)`);

      for (const tpl of TEMPLATES) {
        for (const p of [
          `/contestrank.php?cid=1000&user_id=testuser&tp=${tpl}`,
          `/contestrank-oi.php?cid=1000&user_id=testuser&tp=${tpl}`,
          `/conteststatistics.php?cid=1000&tp=${tpl}`,
          `/contestrank4.php?cid=1000&tp=${tpl}`,
          `/contestrank5.php?cid=1000&tp=${tpl}`,
          `/contestrank.php?cid=1001&tp=${tpl}`,
          `/contestrank-oi.php?cid=1001&tp=${tpl}`,
          `/conteststatistics.php?cid=1001&tp=${tpl}`,
          `/contestrank4.php?cid=1001&tp=${tpl}`,
          `/contestrank5.php?cid=1001&tp=${tpl}`,
        ]) {
          await hit(user, p, `data ${p}`);
        }
      }
      // contestrank3 JSON endpoints with all result mappings
      for (const list of ['submit', 'team']) {
        const body = await hit(admin, `/contestrank3.php?cid=1000&lock_percent=0.5&type=json&list=${list}&tp=bs3`, `rank3 json ${list}`);
        expect(body.length).toBeGreaterThan(10);
      }
      const stats = await hit(user, '/conteststatistics.php?cid=1000&tp=bs3', 'stats 1000 bs3');
      expect(stats.length).toBeGreaterThan(500);
      const rank4 = await hit(user, '/contestrank4.php?cid=1000&tp=backrooms', 'rank4 1000 backrooms');
      expect(rank4.length).toBeGreaterThan(1000);
    } finally {
      const solList = solIds.concat(extraSolIds).join(',');
      exec(`DELETE FROM solution WHERE solution_id IN (${solList}) OR user_id LIKE 'e2ecov%'`);
      exec(`DELETE FROM users WHERE user_id IN (${userIds.map((u) => `'${u}'`).join(',')})`);
      exec(`DELETE FROM contest_problem WHERE contest_id=1000 AND problem_id=2100`);
      await admin.dispose();
      await guest.dispose();
      await user.dispose();
    }
  });

  test('problemstatus pagination with more than 20 accepted users', async ({ playwright }) => {
    test.setTimeout(240000);
    const maxId = parseInt(query('SELECT COALESCE(MAX(solution_id),0) FROM solution'), 10) || 0;
    const userIds = Array.from({ length: 20 }, (_, i) => `e2eps${String(i + 1).padStart(2, '0')}`);
    const solIds = [];
    const values = [];
    userIds.forEach((u, i) => {
      const id = maxId + 301 + i;
      solIds.push(id);
      values.push(`(${id},1000,'${u}','统计用户${i + 1}',12,1024,DATE_SUB(NOW(), INTERVAL ${20 + i} MINUTE),4,1,'127.0.0.1',0,1,-1,50,NOW(),1.0,0,0,'LOCAL','','')`);
    });
    const guest = await newCtx(playwright, 'guest');
    try {
      exec(`INSERT IGNORE INTO users (user_id,email,password,defunct,ip,reg_time,expiry_date,volume,language,nick,school,parent_phone,group_name,activecode,submit,solved,accesstime)
        VALUES ${userIds.map((u, i) => `('${u}','${u}@localhost','UuBmHH15CttiaD5DQChCyPm2cxY0NTZi','N','127.0.0.1',NOW(),'2099-01-01',1,1,'统计用户${i + 1}','HUSTOJ','','D','',0,0,NOW())`).join(',')}`);
      exec(`INSERT INTO solution (solution_id,problem_id,user_id,nick,time,memory,in_date,result,language,ip,contest_id,valid,num,code_length,judgetime,pass_rate,first_time,lint_error,judger,remote_oj,remote_id) VALUES ${values.join(',')}`);

      for (const tpl of TEMPLATES) {
        for (const page of [0, 1]) {
          const body = await hit(guest, `/problemstatus.php?id=1000&page=${page}&tp=${tpl}`, `${tpl} problemstatus p${page}`);
          expect(body.length).toBeGreaterThan(500);
        }
      }
      const p0 = await hit(guest, '/problemstatus.php?id=1000&page=0&tp=bs3', 'problemstatus p0');
      expect(p0).toContain('problemstatus.php?id=1000&page=1');
      const p1 = await hit(guest, '/problemstatus.php?id=1000&page=1&tp=bs3', 'problemstatus p1');
      expect(p1).toContain('problemstatus.php?id=1000&page=0');
    } finally {
      exec(`DELETE FROM solution WHERE solution_id IN (${solIds.join(',')}) OR user_id LIKE 'e2eps%'`);
      exec(`DELETE FROM users WHERE user_id IN (${userIds.map((u) => `'${u}'`).join(',')})`);
      await guest.dispose();
    }
  });
});
