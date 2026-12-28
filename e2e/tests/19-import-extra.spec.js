// Extra importer branches: TYVJ images/solutions/duplicate/remote/PTA files,
// XML SPJ/TPJ language variants + broken/unsafe zips, offline import existing title + GBK source.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { storageFor, assertNoPhpError } = require('../helpers/common');
const { resetDatabase, query, exec } = require('../helpers/db');
const { buildZip } = require('../helpers/zip');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const WEB_ROOT = path.resolve(__dirname, '../../trunk/web');
const OJ_DATA = process.env.OJ_DATA_DIR || 'C:/home/judge/data';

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
  if (!m) throw new Error(`postkey not found on ${page}`);
  return m[1];
}

async function upload(ctx, url, fieldName, fileName, buffer) {
  const key = await postKey(ctx);
  const multipart = { postkey: key };
  multipart[fieldName] = { name: fileName, mimeType: 'application/octet-stream', buffer };
  return ctx.post(url, { multipart, failOnStatusCode: false, maxRedirects: 0 });
}

function scalar(sql) {
  const out = query(sql);
  if (!out) return null;
  return out.split('\n')[0].split('\t')[0];
}

function listDirNames(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
}

function walkUploadFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkUploadFiles(full, out);
    else out.push(full);
  }
  return out;
}

test.describe('importer extra branches', () => {
  let initialDataDirs = [];
  let initialUploadFiles = [];
  const createdPids = [];

  test.beforeAll(() => {
    resetDatabase();
    initialDataDirs = listDirNames(OJ_DATA);
    initialUploadFiles = new Set(walkUploadFiles(path.join(WEB_ROOT, 'upload')));
  });

  test.afterAll(() => {
    for (const name of listDirNames(OJ_DATA)) {
      if (/^\d+$/.test(name) && !initialDataDirs.includes(name)) {
        try { fs.rmSync(path.join(OJ_DATA, name), { recursive: true, force: true }); } catch (e) { /* ignore */ }
      }
    }
    const uploadRoot = path.join(WEB_ROOT, 'upload');
    for (const f of walkUploadFiles(uploadRoot)) {
      if (!initialUploadFiles.has(f)) {
        try { fs.unlinkSync(f); } catch (e) { /* ignore */ }
      }
    }
    // prune empty dirs under upload
    const prune = (dir) => {
      if (!fs.existsSync(dir)) return;
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        if (ent.isDirectory()) {
          const full = path.join(dir, ent.name);
          prune(full);
          try { if (fs.readdirSync(full).length === 0) fs.rmdirSync(full); } catch (e) { /* ignore */ }
        }
      }
    };
    prune(uploadRoot);
    if (createdPids.length) {
      const ids = createdPids.filter(Boolean).join(',');
      exec(`DELETE FROM source_code WHERE solution_id IN (SELECT solution_id FROM solution WHERE problem_id IN (${ids})); DELETE FROM source_code_user WHERE solution_id IN (SELECT solution_id FROM solution WHERE problem_id IN (${ids})); DELETE FROM solution WHERE problem_id IN (${ids}); DELETE FROM privilege WHERE rightstr IN (${createdPids.filter(Boolean).map((p) => `'p${p}'`).join(',')}); DELETE FROM problem WHERE problem_id IN (${ids});`);
    }
  });

  test('tyvj: duplicate titles, remote update, image rewrite, solutions and PTA files', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      const tinyPng = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/wFb6wAAAABJRU5ErkJggg==';
      const xml1 = String.raw`<?xml version="1.0" encoding="UTF-8"?>
<DocumentElement>
  <Background><Chinese>E2E TYVJ Adv</Chinese></Background>
  <Datas MemoryLimit="262144">
    <Data InputFile="1.in" OutputFile="1.out" Score="100" />
  </Datas>
  <Description><Chinese><![CDATA[<p>图片: ../upload/tyvjpic.png</p>]]></Chinese></Description>
  <InputFormat><Chinese>输入</Chinese></InputFormat>
  <OutputFormat><Chinese>输出</Chinese></OutputFormat>
  <SampleInput><Sample1>1 2</Sample1></SampleInput>
  <SampleOutput><Sample1>3</Sample1></SampleOutput>
  <Hint><Chinese>提示</Chinese></Hint>
  <Source><Chinese>E2E-TYVJ-ADV</Chinese></Source>
  <img><src><Chinese>../upload/tyvjpic.png</Chinese></src><base64><Chinese>${tinyPng}</Chinese></base64></img>
  <solution language="C++"><![CDATA[int main(){return 0;}]]></solution>
  <solution language="cc"><![CDATA[int main(){return 1;}]]></solution>
  <prepend language="C++"><![CDATA[// prepend]]></prepend>
  <template language="C++"><![CDATA[// template]]></template>
  <append language="C++"><![CDATA[// append]]></append>
</DocumentElement>`;
      const xmlDup = String.raw`<?xml version="1.0" encoding="UTF-8"?>
<DocumentElement>
  <Background><Chinese>E2E TYVJ Adv</Chinese></Background>
  <Datas MemoryLimit="131072">
    <Data InputFile="2.in" OutputFile="2.out" Score="100" />
  </Datas>
  <Description><Chinese>dup tyvj</Chinese></Description>
  <InputFormat><Chinese>in</Chinese></InputFormat>
  <OutputFormat><Chinese>out</Chinese></OutputFormat>
  <SampleInput><Sample1>1</Sample1></SampleInput>
  <SampleOutput><Sample1>1</Sample1></SampleOutput>
  <Hint><Chinese>h</Chinese></Hint>
  <Source><Chinese>E2E-TYVJ-DUP</Chinese></Source>
</DocumentElement>`;
      const xmlRemote = String.raw`<?xml version="1.0" encoding="UTF-8"?>
<DocumentElement>
  <Background><Chinese>E2E TYVJ Remote Updated</Chinese></Background>
  <Datas MemoryLimit="131072">
    <Data InputFile="3.in" OutputFile="3.out" Score="100" />
  </Datas>
  <Description><Chinese>remote updated</Chinese></Description>
  <InputFormat><Chinese>in</Chinese></InputFormat>
  <OutputFormat><Chinese>out</Chinese></OutputFormat>
  <SampleInput><Sample1>1</Sample1></SampleInput>
  <SampleOutput><Sample1>1</Sample1></SampleOutput>
  <Hint><Chinese>h</Chinese></Hint>
  <Source><Chinese>E2E-TYVJ-REMOTE</Chinese></Source>
  <remote_oj><Chinese>e2etyvj</Chinese></remote_oj>
  <remote_id><Chinese>77</Chinese></remote_id>
</DocumentElement>`;
      exec("UPDATE problem SET remote_oj='e2etyvj', remote_id='77' WHERE problem_id=1005");
      const zipBuf = buildZip([
        { name: '1.in', data: '1 2\n' },
        { name: '1.out', data: '3\n' },
        { name: '2.in', data: '1 1\n' },
        { name: '2.out', data: '2\n' },
        { name: '3.in', data: '3 3\n' },
        { name: '3.out', data: '6\n' },
        { name: 'one.xml', data: xml1 },
        { name: 'two.xml', data: xmlDup },
        { name: 'three.xml', data: xmlRemote },
      ]);
      const res = await upload(ctx, '/admin/problem_import_tyvj.php', 'fps', 'tyvj_adv.zip', zipBuf);
      const body = await res.text();
      checkNoPhp(body, 'tyvj adv');
      expect(body).toContain('zip file');

      const pid = scalar("SELECT problem_id FROM problem WHERE title='E2E TYVJ Adv'");
      expect(pid).toBeTruthy();
      createdPids.push(pid);
      const pidDup = scalar("SELECT problem_id FROM problem WHERE title='E2E TYVJ Adv_1'");
      expect(pidDup).toBeTruthy();
      createdPids.push(pidDup);

      // remote update branch
      expect(scalar("SELECT title FROM problem WHERE problem_id=1005")).toBe('E2E TYVJ Remote Updated');
      expect(Number(scalar("SELECT COUNT(*) FROM problem WHERE title='E2E TYVJ Remote Updated'"))).toBe(1);

      // solutions imported
      expect(Number(scalar(`SELECT COUNT(*) FROM solution WHERE problem_id=${pid}`))).toBe(2);
      // PTA files written
      const dir = path.join(OJ_DATA, String(pid));
      for (const f of ['prepend.cc', 'template.cc', 'append.cc']) {
        expect(fs.existsSync(path.join(dir, f)), f).toBe(true);
      }
      // image rewritten into upload directory and file saved
      const desc = query(`SELECT description FROM problem WHERE problem_id=${pid}`);
      const m = desc.match(/upload\/([^"'\s<>]+\.png)/i);
      expect(m, desc).toBeTruthy();
      expect(fs.existsSync(path.join(WEB_ROOT, 'upload', m[1]))).toBe(true);
    } finally {
      exec("UPDATE problem SET remote_oj='', remote_id='' WHERE problem_id=1005");
      await ctx.dispose();
    }
  });

  test('xml: spj/tpj C and C++ variants, broken zip, unsafe entry', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      const xml = String.raw`<?xml version="1.0" encoding="UTF-8"?>
<fps version="1.6">
<item>
<title>E2E XML SpjC</title>
<time_limit>1</time_limit><memory_limit>64</memory_limit>
<description>spj c</description>
<spj language="C"><![CDATA[int main(){return 0;}]]></spj>
<test_input name="1"><![CDATA[1]]></test_input>
<test_output name="1"><![CDATA[1]]></test_output>
</item>
<item>
<title>E2E XML TpjCpp</title>
<time_limit>1</time_limit><memory_limit>64</memory_limit>
<description>tpj cpp</description>
<spj language="C++"><![CDATA[int main(){return 0;}]]></spj>
<tpj language="C++"><![CDATA[// tpj cpp]]></tpj>
</item>
<item>
<title>E2E XML TpjC</title>
<time_limit>1</time_limit><memory_limit>64</memory_limit>
<description>tpj c</description>
<spj language="C++"><![CDATA[int main(){return 0;}]]></spj>
<tpj language="C"><![CDATA[// tpj c]]></tpj>
</item>
</fps>`;
      let res = await upload(ctx, '/admin/problem_import_xml.php', 'fps', 'variants.xml', Buffer.from(xml, 'utf8'));
      let body = await res.text();
      checkNoPhp(body, 'xml spj/tpj');
      expect(body).toContain('you need to compile');

      const pidSpjC = scalar("SELECT problem_id FROM problem WHERE title='E2E XML SpjC'");
      const pidTpjCpp = scalar("SELECT problem_id FROM problem WHERE title='E2E XML TpjCpp'");
      const pidTpjC = scalar("SELECT problem_id FROM problem WHERE title='E2E XML TpjC'");
      expect(pidSpjC && pidTpjCpp && pidTpjC).toBeTruthy();
      createdPids.push(pidSpjC, pidTpjCpp, pidTpjC);
      const dSpjC = path.join(OJ_DATA, String(pidSpjC));
      expect(fs.existsSync(path.join(dSpjC, 'spj.c'))).toBe(true);
      const dTpjCpp = path.join(OJ_DATA, String(pidTpjCpp));
      expect(fs.existsSync(path.join(dTpjCpp, 'spj.cc'))).toBe(true);
      expect(fs.existsSync(path.join(dTpjCpp, 'tpj.cc'))).toBe(true);
      const dTpjC = path.join(OJ_DATA, String(pidTpjC));
      expect(fs.existsSync(path.join(dTpjC, 'spj.cc'))).toBe(true);
      expect(fs.existsSync(path.join(dTpjC, 'tpj.c'))).toBe(true);

      // corrupt zip => open failure message
      res = await upload(ctx, '/admin/problem_import_xml.php', 'fps', 'bad.zip', Buffer.from('not a zip at all'));
      body = await res.text();
      checkNoPhp(body, 'xml bad zip');
      expect(body).toContain('Failed to open zip file');

      // zip with unsafe traversal entry should be skipped
      const unsafeZip = buildZip([
        { name: '../evil.xml', data: xml },
        { name: 'safe.xml', data: String.raw`<?xml version="1.0"?><fps><item><title>E2E XML Safe Zip</title><time_limit>1</time_limit><memory_limit>64</memory_limit><description>safe zip</description></item></fps>` },
      ]);
      res = await upload(ctx, '/admin/problem_import_xml.php', 'fps', 'unsafe.zip', unsafeZip);
      body = await res.text();
      checkNoPhp(body, 'xml unsafe zip');
      const pidSafe = scalar("SELECT problem_id FROM problem WHERE title='E2E XML Safe Zip'");
      expect(pidSafe).toBeTruthy();
      createdPids.push(pidSafe);
    } finally {
      await ctx.dispose();
    }
  });

  test('offline_import: existing problem title lookup and GBK source conversion', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      const gbkCpp = Buffer.concat([
        Buffer.from('// '),
        Buffer.from([0xd6, 0xd0, 0xce, 0xc4]), // GBK 中文
        Buffer.from('\n#include <iostream>\nint main(){return 0;}\n'),
      ]);
      const zipBuf = buildZip([
        { name: 'data/', data: '' },
        { name: 'data/e2eoffb/', data: '' },
        { name: 'data/e2eoffb/1.in', data: '1 2\n' },
        { name: 'data/e2eoffb/1.out', data: '3\n' },
        { name: 'source/', data: '' },
        { name: 'source/e2estu1/e2eoffb/e2eoffb.cpp', data: gbkCpp },
        // existing problem title (seeded 1000 = A+B Problem) referenced by source dir
        { name: 'source/e2estu2/A+B Problem/A+B Problem.cpp', data: 'int main(){return 0;}\n' },
      ]);
      const res = await ctx.post('/admin/offline_import.php', {
        multipart: { offline: { name: 'e2eoffb.zip', mimeType: 'application/zip', buffer: zipBuf } },
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      const body = await res.text();
      checkNoPhp(body, 'offline_extra');
      expect(body).toContain('e2eoffb');

      const cid = scalar("SELECT contest_id FROM contest WHERE title='e2eoffb'");
      expect(cid).toBeTruthy();
      const pid = scalar("SELECT problem_id FROM problem WHERE title='e2eoffb'");
      expect(pid).toBeTruthy();
      createdPids.push(pid);
      // existing title mapped to seeded problem 1000
      expect(Number(scalar(`SELECT COUNT(*) FROM contest_problem WHERE contest_id=${cid} AND problem_id=1000`))).toBe(1);
      // GBK solution stored as UTF-8
      const src = query(`SELECT sc.source FROM source_code sc JOIN solution s ON sc.solution_id=s.solution_id WHERE s.contest_id=${cid} AND s.user_id='e2estu1'`);
      expect(src).toContain('中文');

      // cleanup contest/link rows created by offline import
      exec(`DELETE FROM solution WHERE contest_id=${cid}; DELETE FROM contest_problem WHERE contest_id=${cid}; DELETE FROM contest WHERE contest_id=${cid};`);
    } finally {
      await ctx.dispose();
    }
  });
});
