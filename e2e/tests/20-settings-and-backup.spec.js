// Settings security branches (config integrity checks, literal building, append, SaaS guard)
// and database backup success path with a temporary OJ_DATA override.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { storageFor, assertNoPhpError } = require('../helpers/common');
const { resetDatabase } = require('../helpers/db');
const { withGlobal } = require('../helpers/config');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const WEB_ROOT = path.resolve(__dirname, '../../trunk/web');
const CFG_FILE = path.join(WEB_ROOT, 'include', 'db_info.inc.php');
const OJ_DATA = process.env.OJ_DATA_DIR || 'C:/home/judge/data';
const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');

function checkNoPhp(body, label) {
  assertNoPhpError(body, label);
}

async function adminCtx(playwright) {
  return playwright.request.newContext({
    baseURL: BASE_URL,
    storageState: storageFor('admin'),
    extraHTTPHeaders: { Referer: `${BASE_URL}/` },
    ignoreHTTPSErrors: true,
  });
}

async function freshPostkey(ctx, page) {
  const res = await ctx.get(page);
  const html = await res.text();
  const m = html.match(/name=["']?postkey["']?\s+value=["']?([A-Za-z0-9]+)/i);
  if (!m) throw new Error(`postkey not found on ${page}`);
  return m[1];
}

async function postForm(ctx, url, params) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) sp.append(k, String(v));
  const res = await ctx.post(url, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    data: sp.toString(),
    failOnStatusCode: false,
  });
  const body = await res.text();
  expect(res.status()).toBeLessThan(500);
  return body;
}

async function settingsPost(ctx, params) {
  const key = await freshPostkey(ctx, '/admin/settings.php');
  return postForm(ctx, '/admin/settings.php', { postkey: key, ...params });
}

test.describe('settings and backup extra branches', () => {
  test.beforeAll(() => resetDatabase());

  test('settings: assignment parsing forms, injection block, literal types, expression guard, append and SaaS guard', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    const original = fs.readFileSync(CFG_FILE, 'utf8');
    try {
      // 1) assignment located right after open tag / after semicolon / skipped after if()
      let modified = original.replace(/^<\?php\s*/, '<?php\n$OJ_HOME = "./";\n$e2eInit = 1; $OJ_NAME = "HUSTOJ";\nif (true) $OJ_BEIAN = "X";\n');
      fs.writeFileSync(CFG_FILE, modified);
      let body = await postForm(ctx, '/admin/settings.php', { cfg_OJ_NAME: 'HUSTOJ' });
      checkNoPhp(body, 'settings parse forms');

      // 2) injected content after assignment statement blocks auto-save
      const injected = original.replace(/^<\?php\s*/, '<?php\nstatic $OJ_E2E_A="a"; # hash comment\nstatic $OJ_E2E_B="b"; /* block comment */\nstatic $OJ_E2E_C="c"; $e2eX=1;\n');
      fs.writeFileSync(CFG_FILE, injected);
      body = await settingsPost(ctx, { cfg_OJ_BEIAN: 'E2E-SHOULD-BLOCK' });
      checkNoPhp(body, 'settings injected');
      expect(body).toContain('检测到配置文件存在可疑内容');
      expect(fs.readFileSync(CFG_FILE, 'utf8')).toBe(injected);

      // 3) literal value forms: true / numeric / empty / bool checkbox
      fs.writeFileSync(CFG_FILE, original);
      body = await settingsPost(ctx, { cfg_OJ_BEIAN: 'true' });
      checkNoPhp(body, 'settings literal true');
      expect(fs.readFileSync(CFG_FILE, 'utf8')).toContain('$OJ_BEIAN=true;');
      body = await settingsPost(ctx, { cfg_OJ_BEIAN: '12345' });
      checkNoPhp(body, 'settings literal number');
      expect(fs.readFileSync(CFG_FILE, 'utf8')).toContain('$OJ_BEIAN=12345;');
      body = await settingsPost(ctx, { cfg_OJ_BEIAN: '' });
      checkNoPhp(body, 'settings literal empty');
      expect(fs.readFileSync(CFG_FILE, 'utf8')).toContain('$OJ_BEIAN=false;');
      body = await settingsPost(ctx, { cfg_OJ_BLOCKLY: 'true' });
      checkNoPhp(body, 'settings bool checkbox');
      expect(fs.readFileSync(CFG_FILE, 'utf8')).toContain('$OJ_BLOCKLY=true;');

      // 4) current value is an expression -> refused with safety error
      fs.writeFileSync(CFG_FILE, original);
      const exprCfg = original.replace(/static\s+(\$OJ_BEIAN=)[^;]+;/, "$1date('Y');");
      expect(exprCfg).not.toBe(original);
      fs.writeFileSync(CFG_FILE, exprCfg);
      body = await settingsPost(ctx, { cfg_OJ_BEIAN: 'E2E-NOPE' });
      checkNoPhp(body, 'settings expr guard');
      expect(body).toContain('未通过安全校验');
      expect(fs.readFileSync(CFG_FILE, 'utf8')).toContain("$OJ_BEIAN=date('Y');");

      // 5) variable absent from config -> append branch
      fs.writeFileSync(CFG_FILE, original);
      const absent = original.replace(/static\s+\$OJ_BEIAN=[^;]+;\s*/, '');
      expect(absent).not.toBe(original);
      fs.writeFileSync(CFG_FILE, absent);
      body = await settingsPost(ctx, { cfg_OJ_BEIAN: 'E2E-APPENDED' });
      checkNoPhp(body, 'settings append');
      expect(body).toContain('保存成功');
      expect(fs.readFileSync(CFG_FILE, 'utf8')).toContain("static $OJ_BEIAN='E2E-APPENDED';");

      // 6) SaaS mode hides SMTP_PASS and ignores posted value (domain must match SaaS main domain)
      const saasConf = path.join(WEB_ROOT, 'SaaS', 'my.hustoj.com.php');
      if (!fs.existsSync(path.dirname(saasConf))) fs.mkdirSync(path.dirname(saasConf), { recursive: true });
      fs.writeFileSync(saasConf, '<?php\n');
      fs.writeFileSync(CFG_FILE, original.replace(/static\s+\$OJ_SaaS_ENABLE=false;/, 'static $OJ_SaaS_ENABLE=true;'));
      const saasCtx = await playwright.request.newContext({
        baseURL: BASE_URL,
        extraHTTPHeaders: { Host: 'my.hustoj.com', Referer: `${BASE_URL}/` },
        ignoreHTTPSErrors: true,
      });
      try {
        await saasCtx.get('/loginpage.php');
        let loginRes = await saasCtx.post('/login.php', {
          form: { user_id: 'admin', password: md5('root123'), submit: '1' },
          failOnStatusCode: false,
        });
        checkNoPhp(await loginRes.text(), 'settings saas login');
        body = await saasCtx.get('/admin/settings.php').then((r) => r.text());
        checkNoPhp(body, 'settings saas get');
        expect(body).toContain('SaaS 模式已开启');
        const key = await freshPostkey(saasCtx, '/admin/settings.php');
        body = await postForm(saasCtx, '/admin/settings.php', { postkey: key, cfg_SMTP_PASS: 'hacked-smtp' });
        checkNoPhp(body, 'settings saas post');
        expect(fs.readFileSync(CFG_FILE, 'utf8')).not.toContain('hacked-smtp');
      } finally {
        await saasCtx.dispose();
        try {
          if (fs.existsSync(saasConf)) fs.unlinkSync(saasConf);
          const saasDir = path.dirname(saasConf);
          if (fs.existsSync(saasDir) && fs.readdirSync(saasDir).length === 0) fs.rmdirSync(saasDir);
        } catch (e) {}
      }
    } finally {
      fs.writeFileSync(CFG_FILE, original);
      const bak = CFG_FILE + '.bak.php';
      if (fs.existsSync(bak)) fs.unlinkSync(bak);
      await ctx.dispose();
    }
  });

  test('backup: success path creates sql dump and zip with data and upload dirs', async ({ playwright }) => {
    test.setTimeout(180000);
    const ctx = await adminCtx(playwright);
    const before = new Set(fs.existsSync(path.join(OJ_DATA, '0')) ? fs.readdirSync(path.join(OJ_DATA, '0')) : []);
    try {
      const dataPhp = OJ_DATA.replace(/\\/g, '/').replace(/'/g, "\\'");
      await withGlobal(`$OJ_DATA='${dataPhp}';`, async () => {
        const res = await ctx.post('/admin/backup.php', {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          data: 'do=1',
          timeout: 120000,
          failOnStatusCode: false,
        });
        const body = await res.text();
        checkNoPhp(body, 'backup success');
        expect(res.status()).toBe(200);
        expect(body).toContain('Backup Finished!');
      });
      // new backup zip + sql created in data/0
      const after = fs.readdirSync(path.join(OJ_DATA, '0'));
      const created = after.filter((f) => !before.has(f));
      expect(created.some((f) => /^backup_.*\.zip$/.test(f)), created.join(',')).toBe(true);
      const zipName = created.find((f) => /^backup_.*\.zip$/.test(f));
      expect(fs.statSync(path.join(OJ_DATA, '0', zipName)).size).toBeGreaterThan(100);
      // cleanup generated files
      for (const f of created) {
        try { fs.unlinkSync(path.join(OJ_DATA, '0', f)); } catch (e) { /* ignore */ }
      }
    } finally {
      await ctx.dispose();
    }
  });
});
