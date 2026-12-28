// Admin import/scraper/report coverage: problem_add_page_* scrapers against local fixtures,
// problem_add / problem_add_uoj / problem_add_loj creation flows, contest_add branches,
// solution_statistics reports and aidba query rendering.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { storageFor, assertNoPhpError } = require('../helpers/common');
const { resetDatabase, query, exec } = require('../helpers/db');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const DATA_ROOT = process.env.OJ_DATA_DIR || 'C:/home/judge/data';
const FIX_PORT = 18089;
const FIX_BASE = `http://127.0.0.1:${FIX_PORT}`;

// ---------------------------------------------------------------------------
// local fixture HTML used by the admin scraper pages
// ---------------------------------------------------------------------------
const FIXTURES = {};

FIXTURES['/uoj/1'] = `<!DOCTYPE html><html><head>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8">
<title>UOJ</title>
<script>var uoj={{a:1}};</script><style>.x{color:red}</style>
</head><body>
<!-- comment noise -->
<h1>first</h1><h1>second</h1><h1>UOJ Test Problem</h1>
<article>时间限制 1s 空间限制 256MB 输入输出样例</article>
<img src="pic.png">
<div class="ui bottom attached segment font-content">desc</div>
<div class="ui bottom attached segment font-content">input</div>
<div class="ui bottom attached segment font-content">output</div>
<div class="ui bottom attached segment font-content">samples</div>
<div class="ui bottom attached segment font-content">hint</div>
<code class="lang-plain">1 2</code>
<code class="lang-plain">3</code>
<div class="ui bottom attached segment">src1</div>
<div class="ui bottom attached segment">src2</div>
</body></html>`;

FIXTURES['/loj/1'] = `<!DOCTYPE html><html><head>
<meta charset="utf-8"><title>LOJ</title><code>noise</code>
</head><body>
<h1>LOJ Test Problem</h1>
<span>内存限制：256MiB</span><span>时间限制：1000 ms</span>
<article>article text</article>
<div class="ui bottom attached segment font-content">desc <span class="mjpage">x</span></div>
<div class="ui bottom attached segment font-content">input</div>
<div class="ui bottom attached segment font-content">output</div>
<div class="ui bottom attached segment font-content">samples</div>
<div class="ui bottom attached segment font-content">hint</div>
<code class="lang-plain">1 2</code>
<code class="lang-plain">3</code>
<div class="ui bottom attached segment">src1</div>
<div class="ui bottom attached segment">src2</div>
</body></html>`;

FIXTURES['/bas?pid=1000'] = `<!DOCTYPE html><html><head>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8">
<title>BAS</title>
</head><body>
<h3>1000：A+B Problem</h3>
<center><table width=1000px><td class="pcontent"><center>
【题目描述】</h3>描述文本\\n第二行 时间限制: 1000ms 内存限制: 65536KB
<h3>【输入】</h3>输入描述\\n说明
<h3>【输出】</h3>输出描述
<h3>【输入样例】</h3>
<font size=3><pre>1 2</pre></font>
<h3>【输出样例】</h3>
<font size=3><pre>3</pre></font>
<p align=center> <a href=submit.php?pid=1000 class="bottom_link">提交</a>
<img src="img/bas.png">
</center></td></table></center>
</body></html>`;

FIXTURES['/hdu?pid=1000'] = `<!DOCTYPE html><html><head>
<meta http-equiv="Content-Type" content="text/html; charset=gb2312">
<title>HDU</title><style>body{}</style>
</head><body>
<img src="hdu.png">
<h1>HDU Test Problem</h1>
<span>Time Limit: 1000/1000 MS (Java/Others) Memory Limit: 32768/32768 K (Java/Others)</span>
<div class="panel_content">description</div>
<div class="panel_content">input</div>
<div class="panel_content">output</div>
<pre><div>1 2</div></pre>
<pre><div>3</div></pre>
</body></html>`;

FIXTURES['/pku?id=1000'] = `<!DOCTYPE html><html><head>
<meta http-equiv="Content-Type" content="text/html">
</head><body>
<img src="pku.png">
<div class="ptt">POJ Test Problem</div>
<div class="plm"><table><tr><td>Time Limit: 1000MS</td><td>x</td><td>Memory Limit: 65536K</td></tr></table></div>
<div class="ptx">description</div>
<div class="ptx">input</div>
<div class="ptx">output</div>
<div class="ptx">hint</div>
<pre class="sio">1 2</pre>
<pre class="sio">3</pre>
</body></html>`;

FIXTURES['/waterloo'] = `<!DOCTYPE html><html><head>
<meta http-equiv="Content-Type" content="text/html; charset=iso-8859-1">
</head><body>
<img src="w.png">
<h2>Waterloo Test Problem</h2>
<div>prefix description</div>
<h3>Input</h3><pre>1 2</pre>
<h3>Output</h3><pre>3</pre>
</body></html>`;

FIXTURES['/zju?problemCode=1001'] = `<!DOCTYPE html><html><head></head><body>
<img src="zju.png">
<span class="bigProblemTitle">ZJU Test Problem</span>
<center>first</center>
<center>Time Limit: 1000 Memory Limit: 65536</center>
<div id="content_body">description body</div>
</body></html>`;

FIXTURES['/hustoj_en?id=1000'] = `<!DOCTYPE html><html><head></head><body>
<img src="h.png"><h2>HUSTOJ EN Problem</h2>
<h2>Description</h2>problem description text<h2>Source</h2>src
</body></html>`;

FIXTURES['/hustoj_cn?id=1000'] = `<!DOCTYPE html><html><head></head><body>
<img src="h.png"><h2>HUSTOJ CN Problem</h2>
<h2>题目描述</h2>中文题目描述<h2>来源</h2>来源
</body></html>`;

FIXTURES['/luogu/P1000'] = `<!DOCTYPE html><html><head>
<meta charset="utf-8"></head><body>
<img src="l.png">
<article>
<h1>P1000 Test Problem</h1>
<h2>题目背景</h2>背景描述
<h3>输入格式</h3>输入格式说明
<h3>输出格式</h3>输出格式说明
<h2>输入输出样例</h2><pre>1 2</pre><pre>3</pre>
<div>**广告**</div>
</article>
</body></html>`;

function startFixtureServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const u = new URL(req.url, FIX_BASE);
      const key = u.pathname + (u.search || '');
      let body = FIXTURES[key];
      if (body === undefined) body = FIXTURES[u.pathname];
      if (body === undefined) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(body);
    });
    server.on('error', reject);
    server.listen(FIX_PORT, '127.0.0.1', () => resolve(server));
  });
}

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

async function freshPostkey(admin) {
  const r = await admin.get('/admin/problem_add_page.php');
  const b = await r.text();
  const m = b.match(/name="postkey" value="([^"]+)"/);
  if (!m) throw new Error('postkey not found on problem_add_page.php');
  return m[1];
}

const SCRAPER_PAGES = [
  ['uoj', `${FIX_BASE}/uoj/1`],
  ['loj', `${FIX_BASE}/loj/1`],
  ['bas', `${FIX_BASE}/bas?pid=1000`],
  ['hdu', `${FIX_BASE}/hdu?pid=1000`],
  ['pku', `${FIX_BASE}/pku?id=1000`],
  ['waterloo', `${FIX_BASE}/waterloo`],
  ['zju', `${FIX_BASE}/zju?problemCode=1001`],
  ['hustoj', `${FIX_BASE}/hustoj_en?id=1000`],
  ['hustoj', `${FIX_BASE}/hustoj_cn?id=1000`],
  ['luogu', `${FIX_BASE}/luogu/P1000`],
];

let server;
let baseProblemId = 0;
let baseContestId = 0;

test.describe('admin imports, scrapers and reports', () => {
  test.beforeAll(async () => {
    resetDatabase();
    server = await startFixtureServer();
    baseProblemId = parseInt(query('SELECT COALESCE(MAX(problem_id),0) FROM problem'), 10);
    baseContestId = parseInt(query('SELECT COALESCE(MAX(contest_id),0) FROM contest'), 10);
  });

  test.afterAll(async () => {
    if (server) await new Promise((res) => server.close(res));
    const pids = query("SELECT problem_id FROM problem WHERE title LIKE 'E2E%'").split('\n').filter(Boolean);
    for (const pid of pids) {
      const n = parseInt(pid, 10);
      try { fs.rmSync(path.join(DATA_ROOT, pid), { recursive: true, force: true }); } catch (e) {}
      exec(`DELETE FROM privilege WHERE rightstr='p${n}'`);
    }
    exec("DELETE FROM problem WHERE title LIKE 'E2E%'");
    exec(`DELETE FROM privilege WHERE rightstr LIKE 'p%' AND CAST(SUBSTRING(rightstr,2) AS UNSIGNED) > ${baseProblemId}`);
    const cids = query(`SELECT contest_id FROM contest WHERE contest_id > ${baseContestId}`).split('\n').filter(Boolean);
    for (const cid of cids) {
      const n = parseInt(cid, 10);
      exec(`DELETE FROM privilege WHERE rightstr IN ('c${n}','m${n}')`);
      exec(`DELETE FROM contest_problem WHERE contest_id=${n}`);
    }
    exec(`DELETE FROM contest WHERE contest_id > ${baseContestId}`);
    exec('DELETE FROM openai_task_queue WHERE id IN (9001,9002,9003,9004)');
  });

  test('problem_add_page_* scrapers parse local fixtures and reject bad urls', async ({ playwright }) => {
    const admin = await newCtx(playwright, 'admin');
    const teacher = await newCtx(playwright, 'teacher');

    // only administrator may use the scraper pages
    for (const [name, url] of SCRAPER_PAGES) {
      const r = await teacher.get(`/admin/problem_add_page_${name}.php?url=${encodeURIComponent(url)}`);
      const b = await r.text();
      checkNoPhp(b, `scraper teacher ${name}`);
      expect(b, `teacher blocked ${name}`).not.toContain('name=title');
    }

    // missing / non-http url
    for (const name of new Set(SCRAPER_PAGES.map((p) => p[0]))) {
      const r = await admin.get(`/admin/problem_add_page_${name}.php?url=not-a-url`);
      const b = await r.text();
      checkNoPhp(b, `scraper bad url ${name}`);
      expect(b).toContain('Please Input like');
    }

    // valid fixture url -> parsed form fields
    for (const [name, url] of SCRAPER_PAGES) {
      const r = await admin.get(`/admin/problem_add_page_${name}.php?url=${encodeURIComponent(url)}`);
      const b = await r.text();
      checkNoPhp(b, `scraper ${name}`);
      expect(r.status(), `scraper ${name} status`).toBe(200);
      expect(b, `scraper ${name} form`).toContain('name=title');
    }

    // POST url branch (one page is enough for the ?? chain)
    let r = await admin.post('/admin/problem_add_page_hdu.php', {
      form: { url: `${FIX_BASE}/hdu?pid=1000` },
    });
    let b = await r.text();
    checkNoPhp(b, 'scraper hdu post');
    expect(b).toContain('name=title');


    await admin.dispose();
    await teacher.dispose();
  });

  test('problem_add.php creates problems with and without remote_oj', async ({ playwright }) => {
    const admin = await newCtx(playwright, 'admin');

    // missing postkey rejected
    let r = await admin.post('/admin/problem_add.php', {
      form: { title: 'E2E NoKey', time_limit: '1', memory_limit: '128' },
    });
    let b = await r.text();
    checkNoPhp(b, 'problem_add no postkey');
    expect(b).toContain('post key fail');

    const baseForm = {
      title: 'E2EAdmin Basic',
      time_limit: '1',
      memory_limit: '128',
      description: 'desc,with,comma',
      input: 'in,put',
      output: 'out,put',
      sample_input: '1 2',
      sample_output: '3',
      test_input: '4 5',
      test_output: '9',
      hint: 'hint',
      source: 'e2e',
      spj: '0',
      coin: '2',
      contest_id: '',
    };

    let key = await freshPostkey(admin);
    r = await admin.post('/admin/problem_add.php', { form: { ...baseForm, postkey: key } });
    b = await r.text();
    checkNoPhp(b, 'problem_add basic');
    expect(b).toContain('added!');
    expect(parseInt(query("SELECT COUNT(*) FROM problem WHERE title='E2EAdmin Basic'"), 10)).toBe(1);

    // remote_oj luogu branch
    key = await freshPostkey(admin);
    r = await admin.post('/admin/problem_add.php', {
      form: {
        ...baseForm,
        title: 'E2EAdmin RemoteLuogu',
        source: 'https://www.luogu.com.cn/problem/P1000',
        remote_oj: 'luogu',
        remote_id: 'P1000',
        postkey: key,
      },
    });
    b = await r.text();
    checkNoPhp(b, 'problem_add remote luogu');
    expect(b).toContain('problem_add_page_luogu.php');

    // remote_oj other branch
    key = await freshPostkey(admin);
    r = await admin.post('/admin/problem_add.php', {
      form: {
        ...baseForm,
        title: 'E2EAdmin RemoteHdu',
        source: 'http://acm.hdu.edu.cn/showproblem.php?pid=1000',
        remote_oj: 'hdu',
        remote_id: '1000',
        postkey: key,
      },
    });
    b = await r.text();
    checkNoPhp(b, 'problem_add remote hdu');
    expect(b).toContain('problem_add_page_hdu.php');
    expect(parseInt(query("SELECT COUNT(*) FROM problem WHERE title='E2EAdmin RemoteHdu' AND remote_oj='hdu'"), 10)).toBe(1);

    await admin.dispose();
  });

  test('problem_add_uoj and problem_add_loj import flows', async ({ playwright }) => {
    const admin = await newCtx(playwright, 'admin');
    const baseForm = {
      time_limit: '1',
      memory_limit: '128',
      description: 'imported desc',
      input: 'imported in',
      output: 'imported out',
      sample_input: '1 2',
      sample_output: '3 3',
      test_input: '4 5',
      test_output: '9 9',
      hint: 'hint',
      source: 'e2e',
      spj: '0',
    };

    // uoj: missing postkey
    let r = await admin.post('/admin/problem_add_uoj.php', { form: { ...baseForm, title: 'E2EAdmin UOJ', url: 'http://uoj.ac/problem/1', loj_id: '1' } });
    let b = await r.text();
    checkNoPhp(b, 'uoj import no postkey');
    expect(b).toContain('post key fail');

    // uoj: zip branch
    let key = await freshPostkey(admin);
    r = await admin.post('/admin/problem_add_uoj.php', {
      form: { ...baseForm, title: 'E2EAdmin UOJ', url: 'http://uoj.ac/problem/1', loj_id: '1', postkey: key },
    });
    b = await r.text();
    checkNoPhp(b, 'uoj import zip');
    expect(b).toContain('Add more TestData now');
    expect(parseInt(query("SELECT COUNT(*) FROM problem WHERE title='E2EAdmin UOJ'"), 10)).toBe(1);

    // uoj: non-uoj url -> else branch (bzoj download url)
    key = await freshPostkey(admin);
    r = await admin.post('/admin/problem_add_uoj.php', {
      form: { ...baseForm, title: 'E2EAdmin BZOJ', url: 'http://example.org/problem/1', loj_id: '1', postkey: key },
    });
    b = await r.text();
    checkNoPhp(b, 'uoj import else');
    expect(b).toContain('Add more TestData now');

    // loj import
    key = await freshPostkey(admin);
    r = await admin.post('/admin/problem_add_loj.php', {
      form: { ...baseForm, title: 'E2EAdmin LOJ', loj_id: '1', postkey: key },
    });
    b = await r.text();
    checkNoPhp(b, 'loj import');
    expect(b).toContain('Copy from https://loj.ac/problem/');
    expect(parseInt(query("SELECT COUNT(*) FROM problem WHERE title='E2EAdmin LOJ'"), 10)).toBe(1);

    await admin.dispose();
  });

  test('contest_add copy, spid, problem2contest and create flows', async ({ playwright }) => {
    const admin = await newCtx(playwright, 'admin');
    const teacher = await newCtx(playwright, 'teacher');

    // plain form + teacher allowed
    let r = await teacher.get('/admin/contest_add.php');
    let b = await r.text();
    checkNoPhp(b, 'contest_add plain');
    expect(b).toContain('name=title');

    // copy existing contest
    r = await admin.get('/admin/contest_add.php?cid=1000');
    b = await r.text();
    checkNoPhp(b, 'contest_add copy');
    expect(b).toContain('-Copy');

    // spid preload
    r = await admin.get('/admin/contest_add.php?spid=1000');
    b = await r.text();
    checkNoPhp(b, 'contest_add spid');
    expect(b).toContain('1000,');

    // problem2contest POST branch (no postkey required here)
    r = await admin.post('/admin/contest_add.php', {
      form: { problem2contest: '1', 'pid[]': '1000', hlist: '1000,1001,abc' },
    });
    b = await r.text();
    checkNoPhp(b, 'contest_add problem2contest');
    expect(b).toContain('name=title');

    // create contest: wrong postkey
    r = await admin.post('/admin/contest_add.php', {
      form: { startdate: '2026-01-01', title: 'E2EAdmin Contest', postkey: 'WRONG' },
    });
    b = await r.text();
    checkNoPhp(b, 'contest_add bad postkey');
    expect(b).toContain('post key fail');

    // create contest with problems including nonexistent one
    const page = await admin.get('/admin/contest_add.php');
    const key = (await page.text()).match(/name="postkey" value="([^"]+)"/)[1];
    r = await admin.post('/admin/contest_add.php', {
      form: {
        postkey: key,
        title: 'E2EAdmin Contest',
        startdate: '2026-01-01',
        shour: '8',
        sminute: '0',
        enddate: '2026-01-02',
        ehour: '9',
        eminute: '30',
        private: '1',
        password: 'pw',
        description: '<p>desc</p>,x',
        'lang[]': '1',
        'contest_type[]': '0',
        subnet: '',
        cproblem: '1000,999999',
        ulist: 'testuser\nuser2',
      },
    });
    b = await r.text();
    checkNoPhp(b, 'contest_add create');
    expect(b).toContain('Add Contest');
    expect(b).toContain('Problem not exists:999999');
    const cid = parseInt(query("SELECT contest_id FROM contest WHERE title='E2EAdmin Contest' ORDER BY contest_id DESC LIMIT 1"), 10);
    expect(cid).toBeGreaterThan(0);
    expect(parseInt(query(`SELECT COUNT(*) FROM contest_problem WHERE contest_id=${cid} AND problem_id=1000`), 10)).toBe(1);
    expect(parseInt(query(`SELECT COUNT(*) FROM privilege WHERE rightstr='m${cid}' AND user_id='admin'`), 10)).toBe(1);
    expect(parseInt(query(`SELECT COUNT(*) FROM privilege WHERE rightstr='c${cid}'`), 10)).toBe(2);

    await admin.dispose();
    await teacher.dispose();
  });

  test('solution_statistics reports and aidba query rendering', async ({ playwright }) => {
    const admin = await newCtx(playwright, 'admin');
    const user2 = await newCtx(playwright, 'user2');

    // permission gate
    let r = await user2.get('/admin/solution_statistics.php');
    checkNoPhp(await r.text(), 'solution_statistics denied');

    // form page
    r = await admin.get('/admin/solution_statistics.php');
    let b = await r.text();
    checkNoPhp(b, 'solution_statistics form');
    expect(b).toContain('name=pids');

    // POST by pids + ulist
    r = await admin.post('/admin/solution_statistics.php', {
      form: { pids: '1000,1001', ulist: 'testuser\nuser2' },
    });
    b = await r.text();
    checkNoPhp(b, 'solution_statistics pids');
    expect(b).toContain('USER_ID');
    expect(b).toContain('P1000');

    // POST with cid in query string
    r = await admin.post('/admin/solution_statistics.php?cid=1000', {
      form: { pids: '1000', ulist: 'testuser' },
    });
    b = await r.text();
    checkNoPhp(b, 'solution_statistics cid');
    expect(b).toContain('USER_ID');

    // aidba page
    r = await admin.get('/admin/aidba.php');
    checkNoPhp(await r.text(), 'aidba page');

    exec("DELETE FROM openai_task_queue WHERE id IN (9001,9002,9003,9004)");
    exec(`INSERT INTO openai_task_queue (id,user_id,task_type,solution_id,problem_id,request_body,status,response_body,error_message,create_date,update_date) VALUES
      (9001,'admin','query',0,0,'{}',2,'{"choices":[{"message":{"content":"select p.problem_id, u.user_id, p.title from problem p join users u limit 2"}}]}','',NOW(),NOW()),
(9004,'admin','query',0,0,'{}',2,'{"choices":[{"message":{"content":"select problem_id from problem where problem_id=-1"}}]}','',NOW(),NOW()),
      (9002,'admin','query',0,0,'{}',2,'plain text ai answer','',NOW(),NOW()),
      (9003,'admin','query',0,0,'{}',1,'','',NOW(),NOW())`);

    // permission gate for aidba
    r = await user2.get('/admin/aidba.php');
    b = await r.text();
    checkNoPhp(b, 'aidba denied');
    expect(b).toContain('Please Login First');

    // table rendering with problem_id/user_id links
    r = await admin.get('/admin/aidba.php?id=9001');
    b = await r.text();
    checkNoPhp(b, 'aidba table');
    expect(b).toContain('id="result"');
    expect(b).toContain('problemt.php?id=');

    // non-json response_body echoes
    r = await admin.get('/admin/aidba.php?id=9002');
    b = await r.text();
    checkNoPhp(b, 'aidba raw answer');
    expect(b).toContain('plain text ai answer');

    // missing/other-user task -> empty result hint
    r = await admin.get('/admin/aidba.php?id=99999');
    b = await r.text();
    checkNoPhp(b, 'aidba missing task');
    expect(b).toContain('未找到匹配的数据');

    // task that is not finished -> no query executed
    r = await admin.get('/admin/aidba.php?id=9003');
    b = await r.text();
    checkNoPhp(b, 'aidba unfinished task');
    expect(b).toContain('未找到匹配的数据');

    // executed query returns zero rows
    r = await admin.get('/admin/aidba.php?id=9004');
    b = await r.text();
    checkNoPhp(b, 'aidba empty rows');
    expect(b).toContain('未找到匹配的数据');

    exec('DELETE FROM openai_task_queue WHERE id IN (9001,9002,9003,9004)');
    await admin.dispose();
    await user2.dispose();
  });
});
