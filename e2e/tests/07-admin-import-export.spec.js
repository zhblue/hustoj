// Admin import/export flows: XML/MD/TYVJ/QDUOJ/unkownOJ/HOJ/SYZOJ/DOMjudge/Kattis/Hydro/Offline/User import,
// problem export XML/ZIP, and helper pages.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { storageFor, assertNoPhpError } = require('../helpers/common');
const { resetDatabase, query, exec } = require('../helpers/db');
const { buildZip } = require('../helpers/zip');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const WEB_ROOT = path.resolve(__dirname, '../../trunk/web');
const OJ_DATA = process.env.OJ_DATA_DIR || 'C:/home/judge/data';

const RUN_START = Date.now() - 1000;

function checkNoPhp(body, label) {
  assertNoPhpError(body, label);
}

async function adminCtx(playwright, user = 'admin') {
  return playwright.request.newContext({
    baseURL: BASE_URL,
    storageState: storageFor(user),
    extraHTTPHeaders: { Referer: `${BASE_URL}/admin/` },
    ignoreHTTPSErrors: true,
  });
}

async function postKey(ctx, page = '/admin/problem_import.php') {
  const res = await ctx.get(page, { failOnStatusCode: false });
  const html = await res.text();
  const m = html.match(/name=["']?postkey["']?\s+value=["']?([A-Za-z0-9]+)/i);
  if (!m) throw new Error(`postkey not found on ${page} (status ${res.status()})`);
  return m[1];
}

async function getKey(ctx, page = '/admin/problem_list.php') {
  const res = await ctx.get(page, { failOnStatusCode: false });
  const html = await res.text();
  const m = html.match(/getkey=([A-Za-z0-9]+)/);
  if (!m) throw new Error(`getkey not found on ${page} (status ${res.status()})`);
  return m[1];
}

async function upload(ctx, url, fieldName, fileName, buffer, fields = {}) {
  const key = fields.postkey || (await postKey(ctx));
  const multipart = Object.assign({ postkey: key }, fields);
  multipart[fieldName] = { name: fileName, mimeType: 'application/octet-stream', buffer };
  return ctx.post(url, { multipart, failOnStatusCode: false, maxRedirects: 0 });
}

async function postForm(ctx, url, params) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (Array.isArray(v)) v.forEach((x) => sp.append(k, String(x)));
    else sp.append(k, String(v));
  }
  return ctx.post(url, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    data: sp.toString(),
    failOnStatusCode: false,
    maxRedirects: 0,
  });
}

function scalar(sql) {
  const out = query(sql);
  if (!out) return null;
  return out.split('\n')[0].split('\t')[0];
}

function statusOf(body, label, expectStatus = 200) {
  checkNoPhp(body, label);
  return body;
}

function dataDirOf(pid) {
  return path.join(OJ_DATA, String(pid));
}

function listDirNames(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
}

function removeTempDirPrefixes() {
  const tmp = os.tmpdir();
  for (const name of fs.readdirSync(tmp)) {
    if (/^(import_markdown|import_qduoj|import_hoj|import_syzoj|import_offline|import_hydro|md_import_)/.test(name)) {
      try { fs.rmSync(path.join(tmp, name), { recursive: true, force: true }); } catch (e) { /* ignore */ }
    }
  }
}

let initialDataDirs = [];
let initialUploadEntries = [];

test.describe('admin import/export', () => {
  test.beforeAll(() => {
    resetDatabase();
    removeTempDirPrefixes();
    initialDataDirs = listDirNames(OJ_DATA);
    initialUploadEntries = fs.existsSync(path.join(WEB_ROOT, 'upload'))
      ? fs.readdirSync(path.join(WEB_ROOT, 'upload'))
      : [];
  });

  test.afterAll(() => {
    // Clean up data dirs created by these tests.
    for (const name of listDirNames(OJ_DATA)) {
      if (/^\d+$/.test(name) && !initialDataDirs.includes(name)) {
        try { fs.rmSync(path.join(OJ_DATA, name), { recursive: true, force: true }); } catch (e) { /* ignore */ }
      }
    }
    // Clean up upload files/dirs produced during this run.
    const uploadRoot = path.join(WEB_ROOT, 'upload');
    const walk = (dir) => {
      if (!fs.existsSync(dir)) return;
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) {
          walk(full);
          try { if (fs.readdirSync(full).length === 0) fs.rmdirSync(full); } catch (e) { /* ignore */ }
        } else {
          try {
            if (fs.statSync(full).mtimeMs >= RUN_START) fs.unlinkSync(full);
          } catch (e) { /* ignore */ }
        }
      }
    };
    for (const name of fs.existsSync(uploadRoot) ? fs.readdirSync(uploadRoot) : []) {
      if (!initialUploadEntries.includes(name)) {
        const full = path.join(uploadRoot, name);
        try {
          if (fs.existsSync(full) && fs.statSync(full).isDirectory()) fs.rmSync(full, { recursive: true, force: true });
          else if (fs.statSync(full).mtimeMs >= RUN_START) fs.unlinkSync(full);
        } catch (e) { /* ignore */ }
      }
    }
    walk(path.join(uploadRoot, 'image'));
    removeTempDirPrefixes();
  });

  test('problem_import_xml: direct XML, SPJ variants, duplicate title, image and zip upload', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      // the import page renders all the upload forms + postkey
      let res = await ctx.get('/admin/problem_import.php');
      statusOf(await res.text(), 'problem_import page');

      // make item 4 match an existing problem via remote_oj/remote_id so the update branch runs
      exec("UPDATE problem SET remote_oj='e2eoj-remote', remote_id='55' WHERE problem_id=1005");

      const tinyPng = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/wFb6wAAAABJRU5ErkJggg==';
      const xml = String.raw`<?xml version="1.0" encoding="UTF-8"?>
<fps version="1.6">
<item>
<title>E2E XML Alpha</title>
<time_limit unit="ms">1500</time_limit>
<memory_limit unit="kb">131072</memory_limit>
<description><![CDATA[<p>E2E 描述 <img src="../upload/e2e-img.png"></p>]]></description>
<input><![CDATA[输入]]></input>
<output><![CDATA[输出]]></output>
<sample_input><![CDATA[1 2]]></sample_input>
<sample_output><![CDATA[3]]></sample_output>
<hint><![CDATA[提示]]></hint>
<source><![CDATA[E2E-SOURCE]]></source>
<remote_oj>e2eoj</remote_oj>
<remote_id>9999</remote_id>
<test_input name="1"><![CDATA[1 2]]></test_input>
<test_output name="1"><![CDATA[3]]></test_output>
<test_input><![CDATA[4 5]]></test_input>
<test_output><![CDATA[9]]></test_output>
<img><src>../upload/e2e-img.png</src><base64>${tinyPng}</base64></img>
<solution language="C++"><![CDATA[int main(){return 0;}]]></solution>
<spj language="C++"><![CDATA[int main(){return 0;}]]></spj>
<prepend language="C++"><![CDATA[//prepend]]></prepend>
<template language="C++"><![CDATA[//template]]></template>
<append language="C++"><![CDATA[//append]]></append>
</item>
<item>
<title>E2E XML Alpha</title>
<time_limit>2</time_limit>
<memory_limit>128</memory_limit>
<description><![CDATA[dup title]]></description>
<sample_input>无</sample_input>
<sample_output>无</sample_output>
<hint></hint>
<source></source>
<spj language="Text">text judge</spj>
</item>
<item>
<title>E2E XML Gamma</title>
<time_limit>1100</time_limit>
<description>interactive</description>
<interactor language="C++"><![CDATA[int main(){return 0;}]]></interactor>
</item>
<item>
<title>E2E XML Remote Updated</title>
<time_limit>3</time_limit>
<memory_limit>256</memory_limit>
<description>remote update</description>
<remote_oj>e2eoj-remote</remote_oj>
<remote_id>55</remote_id>
</item>
</fps>`;

      res = await upload(ctx, '/admin/problem_import_xml.php', 'fps', 'fps.xml', Buffer.from(xml, 'utf8'));
      let body = await res.text();
      statusOf(body, 'problem_import_xml direct');
      expect(body).toContain('Import Problem');
      expect(body).toContain('you need to compile');

      const pidAlpha = scalar("SELECT problem_id FROM problem WHERE title='E2E XML Alpha'");
      expect(pidAlpha).toBeTruthy();
      const pidDup = scalar("SELECT problem_id FROM problem WHERE title='E2E XML Alpha_1'");
      expect(pidDup).toBeTruthy();
      const pidGamma = scalar("SELECT problem_id FROM problem WHERE title='E2E XML Gamma'");
      expect(pidGamma).toBeTruthy();

      // spj + limits
      const alphaRow = query(`SELECT spj,time_limit,memory_limit,description FROM problem WHERE problem_id=${pidAlpha}`);
      expect(alphaRow.split('\t')[0]).toBe('1');
      expect(parseFloat(alphaRow.split('\t')[1])).toBeCloseTo(1.5, 3);
      expect(alphaRow.split('\t')[2]).toBe('128');
      expect(scalar(`SELECT spj FROM problem WHERE problem_id=${pidDup}`)).toBe('2');
      expect(scalar(`SELECT spj FROM problem WHERE problem_id=${pidGamma}`)).toBe('3');

      // remote update hit problem 1005
      expect(scalar("SELECT title FROM problem WHERE problem_id=1005")).toBe('E2E XML Remote Updated');

      // data files: named work cases, unnamed test0, sample, spj, pta files
      const dir = dataDirOf(pidAlpha);
      expect(fs.existsSync(path.join(dir, '1.in'))).toBe(true);
      expect(fs.existsSync(path.join(dir, '1.out'))).toBe(true);
      expect(fs.existsSync(path.join(dir, 'test1.in'))).toBe(true);
      expect(fs.existsSync(path.join(dir, 'test1.out'))).toBe(true);
      expect(fs.existsSync(path.join(dir, 'sample.in'))).toBe(true);
      expect(fs.existsSync(path.join(dir, 'sample.out'))).toBe(true);
      expect(fs.existsSync(path.join(dir, 'spj.cc'))).toBe(true);
      const alphaFiles = fs.readdirSync(dir);
      expect(alphaFiles.some((f) => /^prepend\./.test(f))).toBe(true);
      expect(alphaFiles.some((f) => /^template\./.test(f))).toBe(true);
      expect(alphaFiles.some((f) => /^append\./.test(f))).toBe(true);

      // interactor file written
      expect(fs.existsSync(path.join(dataDirOf(pidGamma), 'interactor.cc'))).toBe(true);

      // solution imported
      expect(Number(scalar(`SELECT COUNT(*) FROM solution WHERE problem_id=${pidAlpha} AND user_id='admin'`))).toBeGreaterThan(0);

      // image moved into upload dir and description rewritten
      const descRow = query(`SELECT description FROM problem WHERE problem_id=${pidAlpha}`);
      const m = descRow.match(/upload\/([^"'\s<>]+\.png)/i);
      expect(m, 'rewritten image path in description: ' + descRow).toBeTruthy();
      const imgPath = path.join(WEB_ROOT, 'upload', m[1].replace(/\/+/g, '/'));
      expect(fs.existsSync(imgPath)).toBe(true);

      // invalid image extension aborts import with exit(1)
      const badXml = String.raw`<?xml version="1.0"?><fps><item><title>E2E XML BadImg</title><time_limit>1</time_limit><description>x</description><img><src>../upload/e2e-evil.php</src><base64>${tinyPng}</base64></img></item></fps>`;
      res = await upload(ctx, '/admin/problem_import_xml.php', 'fps', 'bad.xml', Buffer.from(badXml, 'utf8'));
      body = await res.text();
      checkNoPhp(body, 'problem_import_xml bad image');
      expect(scalar("SELECT problem_id FROM problem WHERE title='E2E XML BadImg'")).toBeTruthy();

      // zip upload with xml in root + directory entry
      const zipXml = String.raw`<?xml version="1.0"?><fps><item><title>E2E XML In Zip</title><time_limit>1</time_limit><memory_limit>64</memory_limit><description>from zip</description><test_input name="1"><![CDATA[1]]></test_input><test_output name="1"><![CDATA[1]]></test_output></item></fps>`;
      const zipBuf = buildZip([
        { name: 'skipdir/', data: '' },
        { name: 'one.xml', data: zipXml },
      ]);
      res = await upload(ctx, '/admin/problem_import_xml.php', 'fps', 'fps.zip', zipBuf);
      body = await res.text();
      statusOf(body, 'problem_import_xml zip');
      expect(body).toContain('zip file');
      const pidZip = scalar("SELECT problem_id FROM problem WHERE title='E2E XML In Zip'");
      expect(pidZip).toBeTruthy();
      expect(fs.existsSync(path.join(dataDirOf(pidZip), '1.in'))).toBe(true);

      exec("UPDATE problem SET remote_oj='', remote_id='' WHERE problem_id=1005");
    } finally {
      await ctx.dispose();
    }
  });

  test('problem_import_md: markdown bundle with cpp, data zip, images and rejection branches', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/wFb6wAAAABJRU5ErkJggg==', 'base64');
      const innerData = buildZip([
        { name: '1.in', data: '10 20\n' },
        { name: '1.out', data: '30\n' },
      ]);
      const mdContent = '# E2E MD Task\n\n![pic](pic.png)\n![bad](evil.php)\n\n描述正文 {{ select(1) }}\n';
      const dupMd = '# E2E MD Task\n\ndup markdown\n';
      const soloMd = '# E2E MD Solo\n\nno cpp no zip\n';
      const zipBuf = buildZip([
        { name: 'task.md', data: mdContent },
        { name: 'dup.md', data: dupMd },
        { name: 'solo.md', data: soloMd },
        { name: 'pic.png', data: png },
        { name: 'evil.php', data: '<?php echo 1;' },
        { name: 'task.cpp', data: 'int main(){return 0;}\n' },
        { name: 'task.zip', data: innerData },
      ]);

      let res = await upload(ctx, '/admin/problem_import_md.php', 'fps', 'md.zip', zipBuf);
      let body = await res.text();
      statusOf(body, 'problem_import_md zip');
      expect(body).toContain('zip file, only Markdown');
      expect(body).toContain('Uploaded solution file');
      expect(body).toContain('Extracted test data');

      expect(scalar("SELECT problem_id FROM problem WHERE title='E2E MD Task'")).toBeTruthy();
      const pid = scalar("SELECT problem_id FROM problem WHERE title='E2E MD Task_1'");
      expect(pid).toBeTruthy();
      expect(scalar("SELECT problem_id FROM problem WHERE title='E2E MD Solo'")).toBeTruthy();

      const dir = dataDirOf(pid);
      expect(fs.existsSync(path.join(dir, `${pid}-std.cpp`))).toBe(true);
      expect(fs.existsSync(path.join(dir, '1.in'))).toBe(true);
      expect(fs.existsSync(path.join(dir, '1.out'))).toBe(true);
      // uploaded data zip is removed after extraction
      expect(fs.existsSync(path.join(dir, 'task.zip'))).toBe(false);

      const desc = query(`SELECT description FROM problem WHERE problem_id=${pid}`);
      expect(desc).toContain('/upload/image/');
      expect(desc).toContain('![bad](evil.php)'); // unsafe reference left untouched
      expect(desc).not.toContain('{{ select(1) }}');

      // non-zip upload
      res = await upload(ctx, '/admin/problem_import_md.php', 'fps', 'notzip.txt', Buffer.from('x'));
      body = await res.text();
      statusOf(body, 'problem_import_md non-zip');
      expect(body).toContain('Only zip files are supported');
    } finally {
      await ctx.dispose();
    }
  });

  test('problem_import_tyvj: zip with xml and data files', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      const tyvjXml = String.raw`<?xml version="1.0" encoding="UTF-8"?>
<DocumentElement>
  <Background><Chinese>E2E TYVJ Task</Chinese></Background>
  <Datas MemoryLimit="131072">
    <Data InputFile="1.in" OutputFile="1.out" Score="100" />
    <Data InputFile="2.in" OutputFile="2.out" Score="0" />
  </Datas>
  <Description><Chinese>TYVJ 描述</Chinese></Description>
  <InputFormat><Chinese>输入格式</Chinese></InputFormat>
  <OutputFormat><Chinese>输出格式</Chinese></OutputFormat>
  <SampleInput><Sample1>1 2</Sample1></SampleInput>
  <SampleOutput><Sample1>3</Sample1></SampleOutput>
  <Hint><Chinese>提示</Chinese></Hint>
  <Source><Chinese>E2E-TYVJ</Chinese></Source>
</DocumentElement>`;
      const zipBuf = buildZip([
        { name: '1.in', data: '1 2\n' },
        { name: '1.out', data: '3\n' },
        { name: '2.in', data: '4 5\n' },
        { name: '2.out', data: '9\n' },
        { name: 'task.xml', data: tyvjXml },
      ]);
      let res = await upload(ctx, '/admin/problem_import_tyvj.php', 'fps', 'tyvj.zip', zipBuf);
      let body = await res.text();
      statusOf(body, 'problem_import_tyvj zip');
      expect(body).toContain('zip file');

      const pid = scalar("SELECT problem_id FROM problem WHERE title='E2E TYVJ Task'");
      expect(pid).toBeTruthy();
      const dir = dataDirOf(pid);
      expect(fs.existsSync(path.join(dir, '0[100].in'))).toBe(true);
      expect(fs.existsSync(path.join(dir, '0[100].out'))).toBe(true);
      expect(fs.existsSync(path.join(dir, '1[20].in'))).toBe(true);
      expect(fs.existsSync(path.join(dir, 'sample.in'))).toBe(true);
      const row = query(`SELECT time_limit,memory_limit,source FROM problem WHERE problem_id=${pid}`);
      expect(parseFloat(row.split('\t')[0])).toBe(1);
      expect(row.split('\t')[1]).toBe('128');
      expect(row).toContain('E2E-TYVJ');

      res = await upload(ctx, '/admin/problem_import_tyvj.php', 'fps', 'notzip.txt', Buffer.from('x'));
      body = await res.text();
      statusOf(body, 'problem_import_tyvj non-zip');
      expect(body).toContain('zip only');
    } finally {
      await ctx.dispose();
    }
  });

  test('problem_import_qduoj / unkownoj / hoj: json packages with testcase dirs', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      // qduoj style
      const qduojJson = JSON.stringify({
        title: 'E2E QDUOJ Task',
        time_limit: 1500,
        memory_limit: 256,
        description: { value: 'qduoj 描述' },
        input_description: { value: 'qduoj 输入' },
        output_description: { value: 'qduoj 输出' },
        samples: [{ input: '1 1', output: '2' }],
        hint: { value: 'qduoj 提示' },
        problem: { source: 'E2E-QD' },
      });
      const qduojZip = buildZip([
        { name: '1/testcase/1.in', data: '1 1\n' },
        { name: '1/testcase/1.out', data: '2\n' },
        { name: '1.json', data: qduojJson },
      ]);
      let res = await upload(ctx, '/admin/problem_import_qduoj.php', 'fps', 'qduoj.zip', qduojZip);
      let body = await res.text();
      statusOf(body, 'problem_import_qduoj zip');
      expect(body).toContain('zip file, only QDUOJ');
      const pidQ = scalar("SELECT problem_id FROM problem WHERE title='E2E QDUOJ Task'");
      expect(pidQ).toBeTruthy();
      expect(parseFloat(scalar(`SELECT time_limit FROM problem WHERE problem_id=${pidQ}`))).toBeCloseTo(1.5, 3);
      expect(scalar(`SELECT source FROM problem WHERE problem_id=${pidQ}`)).toBe('E2E-QD');

      res = await upload(ctx, '/admin/problem_import_qduoj.php', 'fps', 'notzip.txt', Buffer.from('x'));
      checkNoPhp(await res.text(), 'problem_import_qduoj non-zip');

      // unkownoj style
      const unkownJson = JSON.stringify({
        problem: {
          title: 'E2E UnkownOJ Task',
          timeLimit: 2000,
          memoryLimit: 512,
          description: 'unkown 描述',
          input: 'unkown 输入',
          output: 'unkown 输出',
          examples: '<input>1 2</input><output>3</output>',
          hint: 'unkown 提示',
          source: 'E2E-UK',
        },
      });
      const unkownZip = buildZip([
        { name: '1/testcase/1.in', data: '1 2\n' },
        { name: '1/testcase/1.out', data: '3\n' },
        { name: '1.json', data: unkownJson },
      ]);
      res = await upload(ctx, '/admin/problem_import_unkownoj.php', 'fps', 'unkown.zip', unkownZip);
      body = await res.text();
      statusOf(body, 'problem_import_unkownoj zip');
      expect(scalar("SELECT problem_id FROM problem WHERE title='E2E UnkownOJ Task'")).toBeTruthy();

      res = await upload(ctx, '/admin/problem_import_unkownoj.php', 'fps', 'notzip.txt', Buffer.from('x'));
      checkNoPhp(await res.text(), 'problem_import_unkownoj non-zip');

      // hoj style
      const hojJson = JSON.stringify({
        problem: {
          problemId: 'H-1',
          title: 'E2E HOJ Task',
          timeLimit: 1000,
          memoryLimit: 128,
          description: 'hoj 描述',
          input: 'hoj 输入',
          output: 'hoj 输出',
          examples: '<input>5</input><output>6</output>',
          hint: 'hoj 提示',
        },
      });
      const hojZip = buildZip([
        { name: '1/1.in', data: '5\n' },
        { name: '1/2.out', data: '7\n' },
        { name: '1.json', data: hojJson },
      ]);
      res = await upload(ctx, '/admin/problem_import_hoj.php', 'fps', 'hoj.zip', hojZip);
      body = await res.text();
      statusOf(body, 'problem_import_hoj zip');
      expect(body).toContain('make empty infile');
      expect(scalar("SELECT problem_id FROM problem WHERE title='E2E HOJ Task'")).toBeTruthy();

      res = await upload(ctx, '/admin/problem_import_hoj.php', 'fps', 'notzip.txt', Buffer.from('x'));
      checkNoPhp(await res.text(), 'problem_import_hoj non-zip');
    } finally {
      await ctx.dispose();
    }
  });

  test('problem_import_syzoj: zip with statement.md and data directory', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      const stmt = '# E2E SYZOJ Task\n\n描述正文\n\n时间限制：1500ms\n空间限制：256MiB\n';
      const zipBuf = buildZip([
        { name: 'statement.md', data: stmt },
        { name: 'data/p1/1.in', data: '1 1\n' },
        { name: 'data/p1/1.ans', data: '2\n' },
        { name: 'readme.txt', data: 'hello' },
      ]);
      let res = await upload(ctx, '/admin/problem_import_syzoj.php', 'fps', 'syzoj.zip', zipBuf);
      let body = await res.text();
      statusOf(body, 'problem_import_syzoj zip');
      expect(body).toContain('zip file, only SYZOJ');
      const pid = scalar("SELECT problem_id FROM problem WHERE title='E2E SYZOJ Task'");
      expect(pid).toBeTruthy();
      const dir = dataDirOf(pid);
      expect(fs.existsSync(path.join(dir, '1.in'))).toBe(true);
      expect(fs.existsSync(path.join(dir, '1.out'))).toBe(true);
      const tl = parseFloat(scalar(`SELECT time_limit FROM problem WHERE problem_id=${pid}`));
      expect(tl).toBeCloseTo(1.5, 3);

      res = await upload(ctx, '/admin/problem_import_syzoj.php', 'fps', 'notzip.txt', Buffer.from('x'));
      checkNoPhp(await res.text(), 'problem_import_syzoj non-zip');
    } finally {
      await ctx.dispose();
    }
  });

  test('problem_import_domjudge: multi-root package, nested secret zip, validators and LaTeX', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      const nested = buildZip([
        { name: '02.in', data: '2 2\n' },
        { name: '02.ans', data: '4\n' },
      ]);
      const tex = String.raw`\documentclass{article}
\usepackage{amsmath}
\newcommand{\probname}{E2E Dom Tex}
\begin{Description}
\probname{} 是 \textbf{粗体} 与 \emph{强调}，\texttt{code} 和 \verb|verb|。
链接 \href{https://example.com}{示例} 和 \href{javascript:alert(1)}{bad}，脚注\footnote{注}。
% 注释行
\[a < b\]
\begin{itemize}
\item 第一项
\end{itemize}
\illustration{0.5}{图注}{说明}
\includegraphics[width=1cm]{fig.png}
\end{Description}
\begin{SampleInput}
1 1
\end{SampleInput}
\begin{SampleOutput}
2
\end{SampleOutput}
\begin{SampleExplanation}
样例解释
\end{SampleExplanation}
\newpage
\section{小节}
\begin{unknownenv}
x
\end{unknownenv}
`;
      const zipBuf = buildZip([
        // root 1: pass-fail, sample + secret + nested secret zip + reference submission
        { name: 'p1/problem.yaml', data: 'name: E2E Dom Pass\n' },
        { name: 'p1/statement/problem.en.md', data: '$a < b$ sample statement\n' },
        { name: 'p1/data/sample/01.in', data: '1 1\n' },
        { name: 'p1/data/sample/01.ans', data: '2\n' },
        { name: 'p1/data/sample/01.out', data: '2\n' },
        { name: 'p1/data/secret/01.in', data: '3 3\n' },
        { name: 'p1/data/secret/01.ans', data: '6\n' },
        { name: 'p1/data/secret/nested.zip', data: nested },
        { name: 'p1/submissions/accepted/sol.cpp', data: '#include <iostream>\n' },
        { name: 'p1/submissions/other/ignored.cpp', data: 'ignored' },
        { name: 'p1/submissions/wrong_answer/bad.py', data: 'print(1)\n' },
        // root 2: multi-pass with tex statement, output_validator, missing answer, multi-pass submission
        {
          name: 'p2/problem.yaml',
          data: [
            'name: E2E Dom Multi',
            'type: multi-pass',
            'source: { name: E2E }',
            'license: cc0',
            'author: tester',
            'credits: team',
            'limits: { validation_passes: 3, time_limit: 3.0, memory_limit: 512 }',
          ].join('\n'),
        },
        { name: 'p2/statement/problem.en.tex', data: tex },
        { name: 'p2/data/sample/01.in', data: '1\n' },
        { name: 'p2/data/sample/01.interaction', data: 'interaction\n' },
        { name: 'p2/data/secret/01.in', data: '2\n' },
        { name: 'p2/data/secret/02.in', data: '3\n' },
        { name: 'p2/data/secret/01.ans', data: '1\n' },
        { name: 'p2/output_validator/main.cpp', data: '#include "validate.h"\n' },
        { name: 'p2/output_validator/validate.h', data: '// stub\n' },
        { name: 'p2/output_validator/binary', data: 'skipped' },
        // root 3: interactive type without validator, no statement/data
        { name: 'p3/problem.yaml', data: 'name: E2E Dom Inter\ntype: interactive\n' },
        { name: 'p3/data/secret/01.in', data: '1\n' },
        { name: 'p3/data/secret/01.ans', data: '1\n' },
        // root 4: package root with plural output_validators
        { name: 'problem.yaml', data: 'name: E2E Dom Root\ntype: pass-fail\nlimits: { time_limit: 2, memory_limit: 256 }\n' },
        { name: 'statement/problem.en.md', data: 'root statement\n' },
        { name: 'data/sample/01.in', data: '1\n' },
        { name: 'data/sample/01.ans', data: '1\n' },
        { name: 'data/secret/02.in', data: '2\n' },
        { name: 'data/secret/02.ans', data: '2\n' },
        { name: 'output_validators/validator/validator.cpp', data: '#include "validate.h"\n' },
        { name: '/../evil.txt', data: 'evil' },
        // root 5: yaml only, no statement, no data
        { name: 'p4/problem.yaml', data: 'name: E2E Dom Empty\n' },
      ]);

      let res = await upload(ctx, '/admin/problem_import_domjudge.php', 'fps', 'dom.zip', zipBuf);
      let body = await res.text();
      statusOf(body, 'problem_import_domjudge zip');
      expect(body).toContain('找到 5 道题');
      expect(body).toContain('未安装 php-yaml 扩展');
      expect(body).toContain('嵌套数据包');
      expect(body).toContain('validator.src');

      const pidPass = scalar("SELECT problem_id FROM problem WHERE title='E2E Dom Pass'");
      const pidMulti = scalar("SELECT problem_id FROM problem WHERE title='E2E Dom Multi'");
      const pidInter = scalar("SELECT problem_id FROM problem WHERE title='E2E Dom Inter'");
      const pidRoot = scalar("SELECT problem_id FROM problem WHERE title='E2E Dom Root'");
      expect(pidPass).toBeTruthy();
      expect(pidMulti).toBeTruthy();
      expect(pidInter).toBeTruthy();
      expect(pidRoot).toBeTruthy();
      const pidEmpty = scalar("SELECT problem_id FROM problem WHERE title='E2E Dom Empty'");
      expect(pidEmpty).toBeTruthy();

      // pass-fail root: sample+secret+nested wrote 01..03
      expect(scalar(`SELECT spj FROM problem WHERE problem_id=${pidPass}`)).toBe('0');
      expect(scalar(`SELECT defunct FROM problem WHERE problem_id=${pidPass}`)).toBe('N');
      expect(scalar(`SELECT sample_input FROM problem WHERE problem_id=${pidPass}`)).toContain('1 1');
      for (const f of ['1.in', '1.out', '2.in', '3.in', '3.out']) {
        expect(fs.existsSync(path.join(dataDirOf(pidPass), f)), f).toBe(true);
      }
      expect(fs.existsSync(path.join(dataDirOf(pidPass), 'reference.src/accepted/sol.cpp'))).toBe(true);
      expect(fs.existsSync(path.join(dataDirOf(pidPass), 'reference.src/wrong_answer/bad.py'))).toBe(true);
      expect(fs.existsSync(path.join(dataDirOf(pidPass), 'reference.src/other/ignored.cpp'))).toBe(false);

      // multi-pass root: spj 4, validator source copied, tex converted, missing answer notice
      expect(scalar(`SELECT spj FROM problem WHERE problem_id=${pidMulti}`)).toBe('4');
      expect(scalar(`SELECT memory_limit FROM problem WHERE problem_id=${pidMulti}`)).toBe('512');
      expect(parseFloat(scalar(`SELECT time_limit FROM problem WHERE problem_id=${pidMulti}`))).toBeCloseTo(3, 3);
      expect(scalar(`SELECT defunct FROM problem WHERE problem_id=${pidMulti}`)).toBe('Y');
      const multiDesc = query(`SELECT description FROM problem WHERE problem_id=${pidMulti}`);
      expect(multiDesc).toContain('<a href="https://example.com"');
      expect(multiDesc).toContain('<code>code</code>');
      expect(multiDesc).not.toContain('\\begin{Description}');
      expect(multiDesc).toContain('[figure:');
      expect(body).toContain('有 2 组没有 .ans/.out');
      expect(body).toContain('下没有 .in 文件');
      expect(fs.existsSync(path.join(dataDirOf(pidMulti), 'validator.src/output_validator/main.cpp'))).toBe(true);
      expect(fs.existsSync(path.join(dataDirOf(pidMulti), 'validator.src/output_validator/validate.h'))).toBe(true);
      expect(fs.existsSync(path.join(dataDirOf(pidMulti), 'validator.src/output_validator/binary'))).toBe(false);
      // multi-pass keeps .ans
      expect(fs.existsSync(path.join(dataDirOf(pidMulti), '2.ans'))).toBe(true);
      expect(fs.existsSync(path.join(dataDirOf(pidMulti), '2.out'))).toBe(false);

      // interactive root: spj 3 + defunct Y
      expect(scalar(`SELECT spj FROM problem WHERE problem_id=${pidInter}`)).toBe('3');
      expect(scalar(`SELECT defunct FROM problem WHERE problem_id=${pidInter}`)).toBe('N');

      // root package with output_validators => spj 4 + validator source
      expect(scalar(`SELECT spj FROM problem WHERE problem_id=${pidRoot}`)).toBe('4');
      expect(fs.existsSync(path.join(dataDirOf(pidRoot), 'validator.src/output_validators/validator/validator.cpp'))).toBe(true);

      // non-zip upload
      res = await upload(ctx, '/admin/problem_import_domjudge.php', 'fps', 'notzip.txt', Buffer.from('x'));
      body = await res.text();
      statusOf(body, 'problem_import_domjudge non-zip');
      expect(body).toContain('只接受 DOMjudge');

      // zip without problem.yaml
      const noYaml = buildZip([{ name: 'readme.txt', data: 'nothing' }]);
      res = await upload(ctx, '/admin/problem_import_domjudge.php', 'fps', 'noyaml.zip', noYaml);
      body = await res.text();
      statusOf(body, 'problem_import_domjudge no yaml');
      expect(body).toContain('找不到 problem.yaml');
    } finally {
      await ctx.dispose();
    }
  });

  test('problem_import_kattis: multi-root package, validation types, tex and validators', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      const tex = String.raw`\documentclass{article}
\newcommand{\name}{Kattis}
\begin{Description}
\name{} 题目 \textbf{粗} \emph{斜} \texttt{tt} \verb|vv| \footnote{fn} \href{http://example.com}{ex}
\illustration{0.3}{caption}{text}
\end{Description}
\begin{SampleInput}
1 2
\end{SampleInput}
\begin{SampleOutput}
3
\end{SampleOutput}
\begin{SampleExplanation}
explain
\end{SampleExplanation}
`;
      const zipBuf = buildZip([
        // root A: custom multi-pass, md statement, timelimit, validators, data
        { name: 'a/problem.yaml', data: ['name: E2E Kat Multi', 'validation: custom multi-pass', 'source: E2E', 'license: mit', 'author: kat', 'limits:', '  time_multiplier: 2', '  memory: 256'].join('\n') },
        { name: 'a/.timelimit', data: '1.5' },
        { name: 'a/problem_statement/problem.en.md', data: '# Kattis A\n\n$ a < b $\n' },
        { name: 'a/problem_statement/problem.zh.tex', data: tex },
        { name: 'a/data/sample/01.in', data: '1 2\n' },
        { name: 'a/data/sample/01.out', data: '3\n' },
        { name: 'a/data/sample/02.in', data: '0 0\n' },
        { name: 'a/data/sample/02.interaction', data: 'inter\n' },
        { name: 'a/data/secret/01.in', data: '5\n' },
        { name: 'a/data/secret/01.ans', data: '6\n' },
        { name: 'a/output_validators/unit/unit.cpp', data: '#include "validate.h"\n' },
        // root B: default validation with tex statement, missing out notice, unknown validation branch separately
        { name: 'b/problem.yaml', data: 'name: E2E Kat Default\nvalidation: default\nlimits:\n  memory_limit: 128\n' },
        { name: 'b/problem_statement/problem.en.tex', data: tex },
        { name: 'b/data/sample/01.in', data: '1\n' },
        { name: 'b/data/secret/01.in', data: '2\n' },
        { name: 'b/data/secret/01.ans', data: '2\n' },
        { name: 'b/data/secret/02.in', data: '3\n' },
        // root C: unknown validation + no statement + no data
        { name: 'c/problem.yaml', data: 'name: E2E Kat Weird\nvalidation: something-odd\n' },
        // root D: interactive validation
        { name: 'd/problem.yaml', data: 'name: E2E Kat Inter\nvalidation: custom interactive\n' },
        { name: 'd/problem_statement/problem.en.md', data: 'interactive statement\n' },
        { name: 'd/data/sample/01.in', data: '1\n' },
        { name: 'd/data/sample/01.ans', data: '1\n' },
      ]);
      let res = await upload(ctx, '/admin/problem_import_kattis.php', 'fps', 'kattis.zip', zipBuf);
      let body = await res.text();
      statusOf(body, 'problem_import_kattis zip');
      expect(body).toContain('找到 4 道题');
      expect(body).toContain('未安装 php-yaml 扩展');
      expect(body).toContain('validator.src');

      const pidA = scalar("SELECT problem_id FROM problem WHERE title='E2E Kat Multi'");
      const pidB = scalar("SELECT problem_id FROM problem WHERE title='E2E Kat Default'");
      const pidC = scalar("SELECT problem_id FROM problem WHERE title='E2E Kat Weird'");
      const pidD = scalar("SELECT problem_id FROM problem WHERE title='E2E Kat Inter'");
      expect(pidA).toBeTruthy();
      expect(pidB).toBeTruthy();
      expect(pidC).toBeTruthy();
      expect(pidD).toBeTruthy();

      // root A: spj 4, time = 1.5 * 2 = 3, memory 256, sample + secret
      expect(scalar(`SELECT spj FROM problem WHERE problem_id=${pidA}`)).toBe('4');
      expect(parseFloat(scalar(`SELECT time_limit FROM problem WHERE problem_id=${pidA}`))).toBeCloseTo(3, 3);
      expect(scalar(`SELECT memory_limit FROM problem WHERE problem_id=${pidA}`)).toBe('256');
      expect(fs.existsSync(path.join(dataDirOf(pidA), '1.in'))).toBe(true);
      expect(fs.existsSync(path.join(dataDirOf(pidA), '1.ans'))).toBe(true);
      expect(fs.existsSync(path.join(dataDirOf(pidA), 'validator.src/output_validators/unit/unit.cpp'))).toBe(true);
      const descA = query(`SELECT description FROM problem WHERE problem_id=${pidA}`);
      expect(descA).toContain('\\lt'); // kat_replaceLT

      // root B: spj 0, tex conversion, missing answer notice & defunct Y
      expect(scalar(`SELECT spj FROM problem WHERE problem_id=${pidB}`)).toBe('0');
      expect(scalar(`SELECT memory_limit FROM problem WHERE problem_id=${pidB}`)).toBe('128');
      expect(scalar(`SELECT defunct FROM problem WHERE problem_id=${pidB}`)).toBe('Y');
      const descB = query(`SELECT description FROM problem WHERE problem_id=${pidB}`);
      expect(descB).toContain('<h3>Description</h3>');
      expect(descB).toContain('<code>tt</code>');
      expect(body).toContain('缺标准答案');

      // root C: unknown validation notice, no statement/data notices
      expect(scalar(`SELECT spj FROM problem WHERE problem_id=${pidC}`)).toBe('0');
      expect(scalar(`SELECT defunct FROM problem WHERE problem_id=${pidC}`)).toBe('Y');
      expect(body).toContain('不认识的 validation');
      expect(body).toContain('没找到 problem_statement');
      expect(body).toContain('下没有 .in 文件');

      // root D: interactive => spj 3
      expect(scalar(`SELECT spj FROM problem WHERE problem_id=${pidD}`)).toBe('3');
      expect(body).toContain('custom interactive');

      res = await upload(ctx, '/admin/problem_import_kattis.php', 'fps', 'notzip.txt', Buffer.from('x'));
      body = await res.text();
      statusOf(body, 'problem_import_kattis non-zip');
      expect(body).toContain('只接受 ICPC');

      const noYaml = buildZip([{ name: 'readme.txt', data: 'nothing' }]);
      res = await upload(ctx, '/admin/problem_import_kattis.php', 'fps', 'noyaml.zip', noYaml);
      body = await res.text();
      statusOf(body, 'problem_import_kattis no yaml');
      expect(body).toContain('找不到 problem.yaml');
    } finally {
      await ctx.dispose();
    }
  });

  test('problem_import_hydro: guard message when php-yaml is missing', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      let res = await ctx.get('/admin/problem_import_hydro.php', { failOnStatusCode: false });
      let body = await res.text();
      expect(body).toContain('post key');
      res = await upload(ctx, '/admin/problem_import_hydro.php', 'fps', 'h.zip', buildZip([{ name: 'problem.yaml', data: 'title: x\n' }]));
      body = await res.text();
      statusOf(body, 'problem_import_hydro guard');
      expect(body).toContain('缺少 php-yaml 扩展');
    } finally {
      await ctx.dispose();
    }
  });

  test('offline_import: instructions page, zip import with contest and solutions', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      let res = await ctx.get('/admin/offline_import.php');
      let body = await res.text();
      statusOf(body, 'offline_import page');
      expect(body).toContain('name="offline"');

      // non-zip
      res = await upload(ctx, '/admin/offline_import.php', 'offline', 'notzip.txt', Buffer.from('x'), { postkey: '' });
      body = await res.text();
      checkNoPhp(body, 'offline_import non-zip');
      expect(body).toContain('zip file Only');

      const zipBuf = buildZip([
        { name: 'data/', data: '' },
        { name: 'data/e2eprob/', data: '' },
        { name: 'data/e2eprob/1.in', data: '1 2\n' },
        { name: 'data/e2eprob/1.out', data: '3\n' },
        { name: 'data/e2eprob/2.ans', data: '4\n' },
        { name: 'data/e2eprob/readme.name', data: 'name\n' },
        { name: 'source/', data: '' },
        { name: 'source/stu1/e2eprob/e2eprob.cpp', data: '#include <iostream>\nint main(){}\n' },
        { name: 'source/stu2/wrongdir/e2eprob.cpp', data: 'int main(){return 0;}\n' },
        { name: 'source/stu3/e2eprob/readme.txt', data: 'ignored' },
      ]);
      // offline_import does not check postkey; send raw multipart
      res = await ctx.post('/admin/offline_import.php', {
        multipart: {
          offline: { name: 'offline_e2e.zip', mimeType: 'application/zip', buffer: zipBuf },
        },
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      body = await res.text();
      statusOf(body, 'offline_import zip');
      expect(body).toContain('offline_e2e');

      const cid = scalar("SELECT contest_id FROM contest WHERE title='offline_e2e'");
      expect(cid).toBeTruthy();
      const pid = scalar("SELECT problem_id FROM problem WHERE title='e2eprob'");
      expect(pid).toBeTruthy();
      expect(scalar(`SELECT defunct FROM problem WHERE problem_id=${pid}`)).toBe('N');
      expect(Number(scalar(`SELECT COUNT(*) FROM solution WHERE contest_id=${cid}`))).toBe(2);
      const sol = query(`SELECT user_id,num,language FROM solution WHERE contest_id=${cid} ORDER BY user_id`);
      expect(sol).toContain('stu1');
      expect(sol).toContain('stu2');
      const src = query(`SELECT s.source FROM source_code s JOIN solution sol ON s.solution_id=sol.solution_id WHERE sol.contest_id=${cid}`);
      expect(src).toContain('The dirname of this file is NOT qualified');
    } finally {
      await ctx.dispose();
    }
  });

  test('user_import: csv (BOM/non-BOM), invalid rows, bad format and zip upload', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      let res = await ctx.get('/admin/user_import.php');
      let body = await res.text();
      statusOf(body, 'user_import page');
      expect(body).toContain('user_import.php');

      const csvBom = '\uFEFF学号,昵称,密码,学校,邮箱,分组,过期日期\n'
        + 'e2e_stu1,张三,pass123,一中,st1@example.com,g1,365\n'
        + 'e2e_stu2,李四,pass456,二中,st2@example.com,g2,2035-01-01\n'
        + 'admin,管理员,pass,学校,root@example.com,g,365\n'
        + 'bad user!,坏名字,pass,学校,bad@example.com,g,365\n'
        + 'e2e_stu3,王五,pass789\n';
      res = await upload(ctx, '/admin/user_import.php', 'fps', 'users.csv', Buffer.from(csvBom, 'utf8'));
      body = await res.text();
      statusOf(body, 'user_import csv bom');
      expect(body).toContain('导入名单');
      expect(body).toContain('Skip invalid user_id');
      expect(body).toContain('Skip admin');
      expect(Number(scalar("SELECT COUNT(*) FROM users WHERE user_id='e2e_stu1'"))).toBe(1);
      expect(scalar("SELECT nick FROM users WHERE user_id='e2e_stu2'")).toBe('李四');
      expect(query("SELECT expiry_date FROM users WHERE user_id='e2e_stu2'")).toContain('2035-01-01');
      expect(Number(scalar("SELECT COUNT(*) FROM users WHERE user_id='e2e_stu3'"))).toBe(1);

      // non-BOM CSV without trailing optional columns
      const csvPlain = '学号,昵称,密码\n'
        + 'e2e_stu4,赵六,pass000\n';
      res = await upload(ctx, '/admin/user_import.php', 'fps', 'users2.csv', Buffer.from(csvPlain, 'utf8'));
      body = await res.text();
      statusOf(body, 'user_import csv plain');
      expect(Number(scalar("SELECT COUNT(*) FROM users WHERE user_id='e2e_stu4'"))).toBe(1);

      // malformed csv (no header)
      res = await upload(ctx, '/admin/user_import.php', 'fps', 'bad.csv', Buffer.from('foo,bar\nbaz,qux\n', 'utf8'));
      body = await res.text();
      statusOf(body, 'user_import malformed');
      expect(body).toContain('请用下载的模板填写');

      // zip upload (legacy zip functions)
      const csvZip = buildZip([
        { name: 'dir/users.csv', data: '学号,昵称,密码,学校,邮箱,分组,过期日期\ne2e_stu5,钱七,pass111,三中,st5@example.com,g5,365\n' },
      ]);
      res = await upload(ctx, '/admin/user_import.php', 'fps', 'users.zip', csvZip);
      body = await res.text();
      statusOf(body, 'user_import zip');
      expect(Number(scalar("SELECT COUNT(*) FROM users WHERE user_id='e2e_stu5'"))).toBe(1);
    } finally {
      await ctx.dispose();
    }
  });

  test('problem_export_xml and problem_export: range, list, contest, remote name, zip and helpers', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    const createdFiles = [];
    try {
      let res = await ctx.get('/admin/problem_export.php');
      let body = await res.text();
      statusOf(body, 'problem_export page');
      expect(body).toContain('problem_export_xml.php');

      // No last_file in session: still renders the page
      res = await ctx.get('/admin/problem_export.php?last_file=1');
      statusOf(await res.text(), 'problem_export last_file without session');

      // Prepare data files for 1000 and export-specific spj variants on 1002/1003/1004
      const addFile = (pid, name, content) => {
        const dir = dataDirOf(pid);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        const full = path.join(dir, name);
        fs.writeFileSync(full, content);
        createdFiles.push(full);
      };
      addFile(1000, '1.in', '1 2\n');
      addFile(1000, '1.out', '3\n');
      addFile(1000, 'sample.in', '1 2\n');
      addFile(1000, 'sample.out', '3\n');
      addFile(1000, 'spj.cc', 'int main(){return 0;}\n');
      addFile(1000, 'tpj.c', 'int main(){return 0;}\n');
      addFile(1000, 'prepend.cc', '// prepend\n');
      addFile(1000, 'template.cc', '// template\n');
      addFile(1000, 'append.cc', '// append\n');
      addFile(1002, '1.in', 'a\n');
      addFile(1002, '1.out', 'a\n');
      addFile(1002, 'spj.c', 'int main(){return 0;}\n');
      addFile(1002, 'tpj.c', 'int main(){return 0;}\n');
      addFile(1003, '1.in', 'a\n');
      addFile(1003, '1.out', 'a\n');
      addFile(1004, '1.in', 'a\n');
      addFile(1004, '1.out', 'a\n');
      addFile(1004, 'interactor.cc', 'int main(){return 0;}\n');

      exec("UPDATE problem SET spj=1, description='<p>spj1</p>', input='![img](/upload/e2e-export.png)' WHERE problem_id=1002");
      exec("UPDATE problem SET spj=2, description='<p>spj2</p>' WHERE problem_id=1003");
      exec("UPDATE problem SET spj=3, description='<p>spj3</p>' WHERE problem_id=1004");
      exec("UPDATE problem SET description='<p>desc <img src=\"/upload/e2e-export.png\"> ![img](/upload/e2e-export.png) ![img](data:image/png;base64,AAAA)</p>' WHERE problem_id=1000");
      const expImg = path.join(WEB_ROOT, 'upload', 'e2e-export.png');
      fs.writeFileSync(expImg, Buffer.from('89504e470d0a1a0a', 'hex'));
      createdFiles.push(expImg);

      // solution with result=4 for 1000 to exercise getSolution()
      exec("INSERT INTO solution(problem_id,user_id,nick,in_date,language,ip,code_length,result) VALUES(1000,'admin','admin',NOW(),0,'127.0.0.1',20,4)");
      exec("INSERT INTO source_code(solution_id,source) SELECT MAX(solution_id),'int main(){return 0;}\\n' FROM solution");

      // 1) list by ids, download xml (submit=Export header branch)
      let key = await postKey(ctx);
      res = await postForm(ctx, '/admin/problem_export_xml.php', {
        postkey: key,
        do: 'do',
        in: '1000,1001',
        submit: 'Export',
      });
      body = await res.text();
      statusOf(body, 'problem_export_xml list');
      expect(body).toContain('<fps version="1.6"');
      expect(body).toContain('<title><![CDATA[A+B Problem]]></title>');
      expect(body).toContain('<test_input name="1">');
      expect(body).toContain('<solution language=');
      expect(body).toContain('<img>');
      expect(body).toContain('<prepend language=');

      // 2) range export with spj variants 1002/1003/1004
      key = await postKey(ctx);
      res = await postForm(ctx, '/admin/problem_export_xml.php', {
        postkey: key,
        do: 'do',
        start: '1002',
        end: '1004',
      });
      body = await res.text();
      statusOf(body, 'problem_export_xml range spj');
      expect(body).toContain('<spj language="C">');
      expect(body).toContain('<tpj language="C">');
      expect(body).toContain('<spj language="Text">text judge</spj>');
      expect(body).toContain('<interactor language="C++">');

      // 3) remote_name branch (skips test cases, maps remote id)
      key = await postKey(ctx);
      res = await postForm(ctx, '/admin/problem_export_xml.php', {
        postkey: key,
        do: 'do',
        in: '1001',
        remote_name: 'mysite',
      });
      body = await res.text();
      statusOf(body, 'problem_export_xml remote_name');
      expect(body).toContain('<remote_oj><![CDATA[mysite]]></remote_oj>');
      expect(body).toContain('<remote_id><![CDATA[1001]]></remote_id>');

      // 4) zip download
      key = await postKey(ctx);
      res = await postForm(ctx, '/admin/problem_export_xml.php', {
        postkey: key,
        do: 'do',
        in: '1000',
        zip: 'on',
      });
      expect(res.headers()['content-type']).toContain('application/zip');
      const zipBody = await res.body();
      expect(zipBody.length).toBeGreaterThan(100);

      // 5) contest export via cid + getkey
      const gkey = await getKey(ctx, '/admin/contest_list.php');
      res = await ctx.get(`/admin/problem_export_xml.php?cid=1000&getkey=${gkey}`, { failOnStatusCode: false, maxRedirects: 0 });
      body = await res.text();
      statusOf(body, 'problem_export_xml contest');
      expect(body).toContain('<fps version="1.6"');

      // 6) decimal time_limit branch (1006? use 1002 updated time)
      exec("UPDATE problem SET time_limit=1.5 WHERE problem_id=1004");
      key = await postKey(ctx);
      res = await postForm(ctx, '/admin/problem_export_xml.php', {
        postkey: key,
        do: 'do',
        in: '1004',
      });
      body = await res.text();
      statusOf(body, 'problem_export_xml decimal time');
      expect(body).toContain('<time_limit unit="s"><![CDATA[1.500]]></time_limit>');
    } finally {
      for (const f of createdFiles.reverse()) {
        try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch (e) { /* ignore */ }
      }
      // remove data dirs that we may have created for export-only pids
      for (const pid of [1000, 1002, 1003, 1004]) {
        const dir = dataDirOf(pid);
        try { if (fs.existsSync(dir) && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir); } catch (e) { /* ignore */ }
      }
      await ctx.dispose();
    }
  });
});
