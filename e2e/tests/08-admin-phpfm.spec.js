// Admin PHP file manager (phpfm.php): frames, listing, CSRF/permission guards,
// file/dir actions (create/rename/delete/copy/move/chmod), archives (zip/tar/gzip/bzip),
// generate/ans2out helpers, view/download/edit/upload/config flows.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { storageFor, assertNoPhpError } = require('../helpers/common');
const { resetDatabase, query, exec } = require('../helpers/db');
const { buildZip } = require('../helpers/zip');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const WEB_ROOT = path.resolve(__dirname, '../../trunk/web');
const OJ_DATA = process.env.OJ_DATA_DIR || 'C:/home/judge/data';
const PHPFM_FILE = path.join(WEB_ROOT, 'admin', 'phpfm.php');
const URL_PATH = '/admin/phpfm.php';

const PID = 9500;
const PID2 = 9501;
const DATA = path.join(OJ_DATA, String(PID));
const DATA2 = path.join(OJ_DATA, String(PID2));
const DATA_FWD = DATA.replace(/\\/g, '/');
const DATA2_FWD = DATA2.replace(/\\/g, '/');

let CSRF = '';
let savedPhpfm = null;

function dp(...parts) {
  return path.join(DATA, ...parts);
}

function writeFile(rel, content) {
  const full = dp(rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

function mkdirp(rel) {
  fs.mkdirSync(dp(rel), { recursive: true });
}

function qs(params) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) {
    if (v === undefined || v === null) continue;
    sp.append(k, String(v));
  }
  return sp.toString();
}

function Q(extra = {}) {
  return { pid: String(PID), ...extra };
}

async function adminCtx(playwright, user = 'admin', extra = {}) {
  return playwright.request.newContext({
    baseURL: BASE_URL,
    storageState: storageFor(user),
    extraHTTPHeaders: { Referer: `${BASE_URL}/admin/` },
    ignoreHTTPSErrors: true,
    ...extra,
  });
}

async function fmGet(ctx, params, opts = {}) {
  const res = await ctx.get(`${URL_PATH}?${qs(params)}`, {
    failOnStatusCode: false,
    maxRedirects: 0,
    ...opts,
  });
  const body = await res.text();
  return { res, body, status: res.status(), headers: res.headers() };
}

async function fmPost(ctx, queryParams, form) {
  const res = await ctx.post(`${URL_PATH}?${qs(queryParams)}`, {
    form: { csrf: CSRF, ...form },
    failOnStatusCode: false,
    maxRedirects: 0,
  });
  const body = await res.text();
  return { res, body, status: res.status(), headers: res.headers() };
}

function ok(result, label) {
  expect(result.status, `${label} status`).toBe(200);
  assertNoPhpError(result.body, label);
  return result.body;
}

function hasAlert(body) {
  // PHP alert() helper prints alert('...'); followed by the closing comment
  return /alert\('[^']*'\);\s*\/\/-->/.test(body);
}

async function cookieValue(ctx, name) {
  const st = await ctx.storageState();
  const c = st.cookies.find((x) => x.name === name);
  return c ? c.value : undefined;
}

function restorePhpfm() {
  if (savedPhpfm !== null) {
    fs.writeFileSync(PHPFM_FILE, savedPhpfm);
  }
}

// Linux 上 chmod 测试可能把目录/文件改成只读甚至去掉执行位，
// 直接 rmSync 会 EACCES；这里先递归恢复权限再删。
function forceRm(target) {
  let st;
  try {
    st = fs.lstatSync(target);
  } catch (e) {
    return;
  }
  if (st.isDirectory()) {
    try { fs.chmodSync(target, 0o755); } catch (e) {}
    let names = [];
    try { names = fs.readdirSync(target); } catch (e) {}
    for (const name of names) forceRm(path.join(target, name));
    try { fs.rmSync(target, { recursive: true, force: true }); } catch (e) {}
  } else {
    try { fs.chmodSync(target, 0o644); } catch (e) {}
    try { fs.rmSync(target, { force: true }); } catch (e) {}
  }
}

test.describe('admin phpfm', () => {
  test.beforeAll(() => {
    resetDatabase();
    exec("INSERT INTO problem (problem_id,title) VALUES (9500,'PHPFM E2E'),(9501,'PHPFM E2E 2');");
    savedPhpfm = fs.readFileSync(PHPFM_FILE);

    for (const dir of [DATA, DATA2]) {
      forceRm(dir);
    }
    fs.mkdirSync(DATA, { recursive: true });
    fs.mkdirSync(DATA2, { recursive: true });

    // Basic test data
    writeFile('1.in', '1 2\n');
    writeFile('1.out', '3\n');
    writeFile('sample.in', '1 1\n');
    writeFile('sample.out', '2\n');
    writeFile('readme.txt', 'hello pfm\n');
    writeFile('Main.c', 'int main(){return 0;}\n');
    writeFile('Main.cc', '#include <cstdio>\nint main(){return 0;}\n');
    writeFile('Gen.py', 'print("ok")\n');
    writeFile('judge.conf', 'time_limit=1\n');
    writeFile('template.cc', '// template\n');
    writeFile('prepend.cc', '// prepend\n');
    writeFile('append.cc', '// append\n');
    writeFile('TaskA.a[20].in', 'task in\n');
    writeFile('TaskA.a[20].out', 'task out\n');
    writeFile('simple.in', 's in\n');
    writeFile('simple.out', 's out\n');
    writeFile('run.sh', 'echo hi\n');
    writeFile('image.png', Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'));
    writeFile('测试 1.in', 'zhongwen\n');

    mkdirp('sub/nested');
    writeFile('sub/a.in', 'a in\n');
    writeFile('sub/a.out', 'a out\n');
    writeFile('sub/inner.txt', 'sub inner\n');
    writeFile('sub/nested/x.in', 'nested in\n');

    mkdirp('emptydir');
    mkdirp('ai_dir');
    writeFile('ai_dir/Gen.py', '');
    mkdirp('gen_dir');
    writeFile('gen_dir/placeholder.txt', 'empty for generate\n');
    mkdirp('sort_dir');

    fs.writeFileSync(path.join(DATA2, 'only.in'), 'only\n');
  });

  test.afterAll(() => {
    restorePhpfm();
    for (const dir of [DATA, DATA2]) {
      forceRm(dir);
    }
    try {
      exec('DELETE FROM problem WHERE problem_id IN (9500,9501); DELETE FROM solution WHERE problem_id=-9500;');
    } catch (e) { /* ignore */ }
  });

  test.beforeEach(async () => {
    const st = JSON.parse(fs.readFileSync(storageFor('admin'), 'utf8'));
    const sess = st.cookies.find((c) => c.name === 'PHPSESSID');
    CSRF = crypto.createHmac('sha256', sess.value).update('hustoj-phpfm-csrf').digest('hex');
  });

  test('frameset, frame=1, frame=2 tree and cookie toggles', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      let r = await fmGet(ctx, Q());
      let body = ok(r, 'frameset default');
      expect(body).toContain('frameset');
      expect(body).toContain('phpfm.php?frame=1');
      expect(body).toContain('phpfm.php?frame=2');
      expect(body).toContain('phpfm.php?frame=3');

      r = await fmGet(ctx, Q({ frame: '1' }));
      body = ok(r, 'frame=1');
      expect(body.trim()).toBe('');

      // tree for a directory without subdirectories (no-subdir branch)
      r = await fmGet(ctx, { pid: String(PID2), frame: '2' });
      body = ok(r, 'frame=2 no subdirs');
      expect(body).toContain('go_dir');
      expect(body).toContain('9501');

      // tree with subdirectories + setflag
      r = await fmGet(ctx, Q({ frame: '2', setflag: '1' }));
      body = ok(r, 'frame=2 setflag');
      expect(body).toContain('var flag = true');
      expect(body).toContain('go_dir');

      r = await fmGet(ctx, Q({ frame: '2', setflag: '0' }));
      body = ok(r, 'frame=2 no setflag');
      expect(body).toContain('var flag = false');

      // expand/collapse a directory through ec_dir cookie
      r = await fmGet(ctx, Q({ frame: '2', ec_dir: 'sub' }));
      ok(r, 'frame=2 expand');
      let ec = await cookieValue(ctx, 'expanded_dir_list');
      expect(decodeURIComponent(ec || '')).toContain(':sub');

      r = await fmGet(ctx, Q({ frame: '2', ec_dir: 'sub' }));
      ok(r, 'frame=2 collapse');
      ec = await cookieValue(ctx, 'expanded_dir_list');
      expect(decodeURIComponent(ec || '')).not.toContain(':sub');

      // set_fm_current_root parameter
      r = await fmGet(ctx, Q({ frame: '2', set_fm_current_root: 'C:/' }));
      ok(r, 'frame=2 set_fm_current_root');
    } finally {
      await ctx.dispose();
    }
  });

  test('frame3 listing: files, categories, sorting, current_dir variants and errors', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      let r = await fmGet(ctx, Q({ frame: '3' }));
      let body = ok(r, 'frame3 root');
      expect(body).toContain('readme.txt');
      expect(body).toContain('1.in');
      expect(body).toContain('TaskA.a[20].in');
      expect(body).toContain('标准C++程序');
      expect(body).toContain('输入数据生成器Python脚本');
      expect(body).toContain('定制化判题参数');
      expect(body).toContain('答案模版');
      expect(body).toContain('前继附加源码');
      expect(body).toContain('后继附加源码');
      expect(body).toContain('分值20');
      expect(body).toContain('子任务:TaskA');
      expect(body).toContain('or_by=1D');

      // every sort order branch
      for (const or of ['1A', '1D', '2A', '2D', '3A', '3D', '4A', '4D', '5A', '5D', '6A', '6D', '7A', '7D']) {
        r = await fmGet(ctx, Q({ frame: '3', or_by: or }));
        ok(r, `frame3 sort ${or}`);
      }
      // cookie-driven order (no or_by param)
      r = await fmGet(ctx, Q({ frame: '3' }));
      ok(r, 'frame3 cookie order');
      expect(await cookieValue(ctx, 'order_dir_list_by')).toBe('7D');

      // subdirectory listing (relative)
      r = await fmGet(ctx, Q({ frame: '3', current_dir: 'sub' }));
      body = ok(r, 'frame3 subdir relative');
      expect(body).toContain('a.in');
      expect(body).toContain('a.out');

      // legacy numeric current_dir equal to pid
      r = await fmGet(ctx, Q({ frame: '3', current_dir: String(PID) }));
      body = ok(r, 'frame3 legacy current_dir');
      expect(body).toContain('readme.txt');

      // absolute current_dir (root and sub)
      r = await fmGet(ctx, Q({ frame: '3', current_dir: DATA_FWD }));
      body = ok(r, 'frame3 absolute root');
      expect(body).toContain('readme.txt');
      r = await fmGet(ctx, Q({ frame: '3', current_dir: `${DATA_FWD}/sub` }));
      body = ok(r, 'frame3 absolute sub');
      expect(body).toContain('a.in');

      // invalid / escaping current_dir is ignored -> root listing
      r = await fmGet(ctx, Q({ frame: '3', current_dir: '../..' }));
      body = ok(r, 'frame3 invalid dir');
      expect(body).toContain('readme.txt');

      // empty directory branch
      r = await fmGet(ctx, Q({ frame: '3', current_dir: 'emptydir' }));
      body = ok(r, 'frame3 empty dir');
      expect(body).toMatch(/空目录|Empty directory/);

      // missing problem data directory
      r = await fmGet(ctx, { pid: '9999', frame: '3' });
      expect(r.status).toBe(404);
      expect(r.body).toContain('Problem data directory not found');

      // unrecognized action in frame3 and action=10 skip listing
      r = await fmGet(ctx, Q({ frame: '3', action: '99' }));
      body = ok(r, 'frame3 unknown action');
      expect(body).toContain('readme.txt');

      r = await fmPost(ctx, Q({ frame: '3' }), { action: '10' });
      body = ok(r, 'frame3 action=10');
      expect(body).not.toContain('form_action');
    } finally {
      await ctx.dispose();
    }
  });

  test('frame3 guards: CSRF, permissions, non-existent dir and logout', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    const teacherCtx = await adminCtx(playwright, 'teacher');
    const userCtx = await adminCtx(playwright, 'testuser');
    const anon = await playwright.request.newContext({ baseURL: BASE_URL });
    try {
      let body;
      // missing CSRF on POST (headers are already sent by frame3, body carries the error)
      let r = await ctx.post(URL_PATH, {
        form: { pid: String(PID), frame: '3', action: '1', cmd_arg: 'nocsrf_dir' },
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      let text = await r.text();
      expect(text).toContain('Invalid CSRF token');
      expect(fs.existsSync(dp('nocsrf_dir'))).toBe(false);

      // wrong CSRF
      r = await ctx.post(URL_PATH, {
        form: { pid: String(PID), frame: '3', action: '1', cmd_arg: 'badcsrf_dir', csrf: 'deadbeef' },
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      text = await r.text();
      expect(text).toContain('Invalid CSRF token');
      expect(fs.existsSync(dp('badcsrf_dir'))).toBe(false);

      // missing CSRF on GET action (ANY)
      r = await fmGet(ctx, Q({ frame: '3', action: '8', cmd_arg: 'readme.txt' }));
      expect(r.body).toContain('Invalid CSRF token');
      expect(fs.existsSync(dp('readme.txt'))).toBe(true);

      // GET with csrf succeeds for action that allows ANY
      r = await fmGet(ctx, Q({ frame: '3', action: '1', cmd_arg: 'csrf_get_dir', csrf: CSRF }));
      ok(r, 'action=1 GET csrf');
      expect(fs.existsSync(dp('csrf_get_dir'))).toBe(true);

      // POST-only endpoints reject GET with 405
      r = await fmGet(ctx, Q({ action: '1' }));
      expect(r.status).toBe(405);
      expect(r.body).toContain('Method Not Allowed');

      r = await fmGet(ctx, Q({ action: '2', config_action: '2' }));
      expect(r.status).toBe(405);

      r = await fmGet(ctx, Q({ action: '7', filename: 'readme.txt', save_file: '1' }));
      expect(r.status).toBe(405);

      // POST logout with csrf redirects
      r = await fmPost(ctx, Q(), { action: '1' });
      expect(r.status).toBe(302);
      expect(r.headers['location'] || '').toContain('index.php');

      // teacher: problem_editor passes gate, but no p9500 permission
      r = await fmGet(teacherCtx, Q({ frame: '3' }));
      body = ok(r, 'teacher no privilege');
      expect(body).toContain('No Privilege');
      // testuser: no phpfm gate privileges
      r = await fmGet(userCtx, Q());
      expect(r.status).toBe(403);
      expect(r.body).toContain('Forbidden');

      // anonymous
      r = await anon.get(`${URL_PATH}?${qs(Q())}`, { failOnStatusCode: false });
      expect(r.status()).toBe(403);
    } finally {
      await ctx.dispose();
      await teacherCtx.dispose();
      await userCtx.dispose();
      await anon.dispose();
    }
  });

  test('frame3 create dir/file, IO names and rename actions', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      // action=1 create dir + duplicate + invalid + empty
      let r = await fmPost(ctx, Q({ frame: '3' }), { action: '1', cmd_arg: 'e2e_created_dir' });
      let body = ok(r, 'create dir');
      expect(fs.existsSync(dp('e2e_created_dir'))).toBe(true);
      expect(body).toContain('frame2');

      r = await fmPost(ctx, Q({ frame: '3' }), { action: '1', cmd_arg: 'e2e_created_dir' });
      body = ok(r, 'create dir duplicate');
      expect(hasAlert(body)).toBe(true);

      r = await fmPost(ctx, Q({ frame: '3' }), { action: '1', cmd_arg: '../escape_dir' });
      ok(r, 'create dir invalid');
      expect(fs.existsSync(path.join(OJ_DATA, 'escape_dir'))).toBe(false);

      r = await fmPost(ctx, Q({ frame: '3' }), { action: '1', cmd_arg: '' });
      ok(r, 'create dir empty');

      // action=2 create file + duplicate + invalid + existing dir name
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '2', cmd_arg: 'e2e_created.txt' });
      ok(r, 'create file');
      expect(fs.existsSync(dp('e2e_created.txt'))).toBe(true);

      r = await fmPost(ctx, Q({ frame: '3' }), { action: '2', cmd_arg: 'e2e_created.txt' });
      body = ok(r, 'create file duplicate');
      expect(hasAlert(body)).toBe(true);

      r = await fmPost(ctx, Q({ frame: '3' }), { action: '2', cmd_arg: 'bad/name.txt' });
      ok(r, 'create file invalid');
      expect(fs.existsSync(dp('bad'))).toBe(false);

      r = await fmPost(ctx, Q({ frame: '3' }), { action: '2', cmd_arg: '' });
      ok(r, 'create file empty');

      // action=21 IO filename (falls through to 22)
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '21', cmd_arg: 'probname' });
      ok(r, 'create IO filename');
      expect(fs.readFileSync(dp('input.name'), 'utf8')).toBe('probname.in\n');
      expect(fs.readFileSync(dp('output.name'), 'utf8')).toBe('probname.out\n');
      expect(fs.readFileSync(dp('solution.name'), 'utf8')).toBe('probname.cpp\n');

      r = await fmPost(ctx, Q({ frame: '3' }), { action: '21', cmd_arg: 'bad name' });
      ok(r, 'create IO filename invalid');
      expect(fs.readFileSync(dp('input.name'), 'utf8')).toBe('probname.in\n');

      r = await fmPost(ctx, Q({ frame: '3' }), { action: '21', cmd_arg: 'withcpp.cpp' });
      ok(r, 'create IO filename cpp');
      expect(fs.readFileSync(dp('input.name'), 'utf8')).toBe('withcpp.cpp.in\n');
      expect(fs.readFileSync(dp('solution.name'), 'utf8')).toBe('withcpp.cpp\n');

      // action=22 solution filename
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '22', cmd_arg: 'mysol' });
      ok(r, 'create solution filename');
      expect(fs.readFileSync(dp('solution.name'), 'utf8')).toBe('mysol.cpp\n');

      r = await fmPost(ctx, Q({ frame: '3' }), { action: '22', cmd_arg: 'bad/name' });
      ok(r, 'create solution filename invalid');
      expect(fs.readFileSync(dp('solution.name'), 'utf8')).toBe('mysol.cpp\n');

      r = await fmPost(ctx, Q({ frame: '3' }), { action: '22', cmd_arg: '' });
      ok(r, 'create solution filename empty');

      // action=3 rename file
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '3', old_name: 'e2e_created.txt', new_name: 'e2e_renamed.txt' });
      ok(r, 'rename file');
      expect(fs.existsSync(dp('e2e_created.txt'))).toBe(false);
      expect(fs.existsSync(dp('e2e_renamed.txt'))).toBe(true);

      // target exists
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '3', old_name: 'e2e_renamed.txt', new_name: '1.in' });
      body = ok(r, 'rename target exists');
      expect(hasAlert(body)).toBe(true);
      expect(fs.existsSync(dp('e2e_renamed.txt'))).toBe(true);

      // missing old file -> invalid path alert
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '3', old_name: 'ghost_file.in', new_name: 'ghost_new.in' });
      body = ok(r, 'rename missing');
      expect(hasAlert(body)).toBe(true);

      // invalid names ignored
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '3', old_name: '../x', new_name: 'y' });
      ok(r, 'rename invalid old');
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '3', old_name: 'e2e_renamed.txt', new_name: '../y' });
      ok(r, 'rename invalid new');
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '3', old_name: '', new_name: '' });
      ok(r, 'rename empty');

      // rename a directory triggers reloadframe
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '3', old_name: 'e2e_created_dir', new_name: 'e2e_created_dir2' });
      body = ok(r, 'rename dir');
      expect(body).toContain('frame2');
      expect(fs.existsSync(dp('e2e_created_dir2'))).toBe(true);
    } finally {
      await ctx.dispose();
    }
  });

  test('frame3 copy, move, chmod, selected delete and single delete actions', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      writeFile('cp_src.in', 'copy me\n');
      mkdirp('cp_dir');
      writeFile('cp_dir/inner.txt', 'inner copy\n');

      // action=5 copy file + dir to sub
      let r = await fmPost(ctx, Q({ frame: '3' }), {
        action: '5',
        dir_dest: `${DATA_FWD}/sub`,
        selected_file_list: 'cp_src.in',
        selected_dir_list: 'cp_dir',
      });
      ok(r, 'copy selected');
      expect(fs.existsSync(dp('sub/cp_src.in'))).toBe(true);
      expect(fs.existsSync(dp('sub/cp_dir/inner.txt'))).toBe(true);

      // copy to same dir does nothing
      r = await fmPost(ctx, Q({ frame: '3' }), {
        action: '5',
        dir_dest: DATA_FWD,
        selected_file_list: 'cp_src.in',
      });
      ok(r, 'copy same dir');

      // copy without destination / without selection
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '5', dir_dest: '', selected_file_list: 'cp_src.in' });
      ok(r, 'copy empty dest');
      r = await fmPost(ctx, Q({ frame: '3' }), {
        action: '5',
        dir_dest: `${DATA_FWD}/sub`,
        selected_file_list: '',
        selected_dir_list: '',
      });
      ok(r, 'copy empty selection');

      // action=6 move file + dir
      writeFile('mv_src.in', 'move me\n');
      mkdirp('mv_dir');
      writeFile('mv_dir/m.txt', 'm\n');
      r = await fmPost(ctx, Q({ frame: '3' }), {
        action: '6',
        dir_dest: `${DATA_FWD}/sub`,
        selected_file_list: 'mv_src.in',
        selected_dir_list: 'mv_dir',
      });
      ok(r, 'move selected');
      expect(fs.existsSync(dp('mv_src.in'))).toBe(false);
      expect(fs.existsSync(dp('sub/mv_src.in'))).toBe(true);
      expect(fs.existsSync(dp('sub/mv_dir/m.txt'))).toBe(true);

      // move to same dir / no dest
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '6', dir_dest: DATA_FWD, selected_file_list: '1.in' });
      ok(r, 'move same dir');
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '6', dir_dest: '', selected_file_list: '1.in' });
      ok(r, 'move empty dest');

      // action=9 chmod (both leading 0 and 1 branches, file + dir selections)
      // 用一个专用目录测试 chmod：Linux 上目录被改成 0644 后会失去执行位，
      // 不能再把 sub 这样的公共目录改坏，否则后续上传/清理都会 EACCES。
      mkdirp('chmod_dir');
      r = await fmPost(ctx, Q({ frame: '3' }), {
        action: '9',
        chmod_arg: '0644',
        selected_file_list: '1.in<|*|>1.out',
      });
      ok(r, 'chmod 0644');
      r = await fmPost(ctx, Q({ frame: '3' }), {
        action: '9',
        chmod_arg: '1644',
        selected_file_list: '1.in',
        selected_dir_list: 'chmod_dir',
      });
      ok(r, 'chmod 1644');
      forceRm(dp('chmod_dir'));
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '9', chmod_arg: '644', selected_file_list: '1.in' });
      ok(r, 'chmod wrong length');

      // action=4 delete selected files + dir
      writeFile('del1.in', 'd1\n');
      writeFile('del2.in', 'd2\n');
      mkdirp('del_dir');
      writeFile('del_dir/x.txt', 'x\n');
      r = await fmPost(ctx, Q({ frame: '3' }), {
        action: '4',
        selected_file_list: 'del1.in<|*|> del2.in',
        selected_dir_list: 'del_dir',
      });
      let body = ok(r, 'delete selected');
      expect(fs.existsSync(dp('del1.in'))).toBe(false);
      expect(fs.existsSync(dp('del2.in'))).toBe(false);
      expect(fs.existsSync(dp('del_dir'))).toBe(false);
      expect(body).toContain('frame2');

      // delete failing target alerts
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '4', selected_file_list: 'missing.in' });
      body = ok(r, 'delete missing selected');
      expect(hasAlert(body)).toBe(true);

      // action=8 single delete file/dir/missing/escape
      writeFile('single.txt', 'single\n');
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '8', cmd_arg: 'single.txt' });
      ok(r, 'delete single file');
      expect(fs.existsSync(dp('single.txt'))).toBe(false);

      mkdirp('single_dir');
      writeFile('single_dir/f.txt', 'f\n');
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '8', cmd_arg: 'single_dir' });
      body = ok(r, 'delete single dir');
      expect(body).toContain('frame2');
      expect(fs.existsSync(dp('single_dir'))).toBe(false);

      r = await fmPost(ctx, Q({ frame: '3' }), { action: '8', cmd_arg: 'missing_single.txt' });
      body = ok(r, 'delete single missing');
      expect(hasAlert(body)).toBe(true);

      r = await fmPost(ctx, Q({ frame: '3' }), { action: '8', cmd_arg: '../escape.txt' });
      body = ok(r, 'delete single invalid');
      expect(hasAlert(body)).toBe(true);
    } finally {
      await ctx.dispose();
    }
  });

  test('frame3 archives (zip/tar/gzip/bzip), ans2out and generate', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      writeFile('arc_a.in', 'arc a\n');
      writeFile('arc_b.out', 'arc b\n');
      mkdirp('arc_dir');
      writeFile('arc_dir/inside.in', 'inside\n');
      writeFile('arc_dir/inside.out', 'inside out\n');

      // action=71 compress to zip/tar/gzip/bzip
      let r = await fmPost(ctx, Q({ frame: '3' }), {
        action: '71',
        cmd_arg: 'pack.zip',
        selected_file_list: 'arc_a.in<|*|>arc_b.out',
        selected_dir_list: 'arc_dir',
      });
      ok(r, 'compress zip');
      expect(fs.existsSync(dp('pack.zip'))).toBe(true);
      expect(fs.statSync(dp('pack.zip')).size).toBeGreaterThan(0);

      r = await fmPost(ctx, Q({ frame: '3' }), { action: '71', cmd_arg: 'pack.tar', selected_file_list: 'arc_a.in' });
      ok(r, 'compress tar');
      expect(fs.existsSync(dp('pack.tar'))).toBe(true);

      r = await fmPost(ctx, Q({ frame: '3' }), { action: '71', cmd_arg: 'pack.gzip', selected_file_list: 'arc_a.in' });
      ok(r, 'compress gzip');
      expect(fs.existsSync(dp('pack.gzip'))).toBe(true);

      r = await fmPost(ctx, Q({ frame: '3' }), { action: '71', cmd_arg: 'pack.bzip', selected_file_list: 'arc_a.in' });
      ok(r, 'compress bzip');
      // bz2 extension is optional; when missing the request is a clean no-op
      expect(fs.existsSync(dp('pack.bzip'))).toBe(false);

      // unknown archive extension -> nothing created, empty selection ok
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '71', cmd_arg: 'pack.txt', selected_file_list: 'arc_a.in' });
      ok(r, 'compress unknown ext');
      expect(fs.existsSync(dp('pack.txt'))).toBe(false);

      r = await fmPost(ctx, Q({ frame: '3' }), { action: '71', cmd_arg: 'pack_empty.zip' });
      ok(r, 'compress empty selection');

      // action=72 decompress zip with flattening, filtering, ans2out and CRLF normalization
      const zipBuf = buildZip([
        { name: 'x1.in', data: '1 2\n' },
        { name: 'x2.out', data: '3\n' },
        { name: 'in/sample.txt', data: 'in sample\n' },
        { name: 'out/case.txt', data: 'out case\n' },
        { name: 'y.ans', data: 'ans\n' },
        { name: 'win.in', data: 'a\r\nb\r\n' },
        { name: 'sub/very/deep.in', data: 'deep\n' },
        { name: 'raw.txt', data: 'raw\n' },
        { name: 'evil.php', data: '<?php echo 1;' },
        { name: '../escape.in', data: 'escape\n' },
        { name: 'empty.in', data: '' },
        { name: 'folder/', data: '' },
        { name: 'dup.in', data: 'first\n' },
        { name: 'dup.in', data: 'second\n' },
      ]);
      fs.writeFileSync(dp('ex_zip.zip'), zipBuf);
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '72', cmd_arg: 'ex_zip.zip' });
      let body = ok(r, 'decompress zip');
      expect(body).toContain('frame2.location.href');
      expect(fs.existsSync(dp('x1.in'))).toBe(true);
      expect(fs.existsSync(dp('x2.out'))).toBe(true);
      expect(fs.existsSync(dp('in_sample.in'))).toBe(true);
      expect(fs.existsSync(dp('out_case.out'))).toBe(true);
      expect(fs.existsSync(dp('y.out'))).toBe(true);
      expect(fs.existsSync(dp('y.ans'))).toBe(false);
      expect(fs.readFileSync(dp('win.in'), 'utf8')).toBe('a\nb\n');
      expect(fs.existsSync(dp('sub_very_deep.in'))).toBe(true);
      expect(fs.existsSync(dp('raw.txt'))).toBe(false);
      expect(fs.existsSync(dp('evil.php'))).toBe(false);
      expect(fs.existsSync(dp('escape.in'))).toBe(false);
      expect(fs.existsSync(dp('empty.in'))).toBe(false);
      expect(fs.existsSync(dp('folder'))).toBe(false);
      expect(fs.existsSync(dp('dup.in'))).toBe(true);
      expect(fs.readFileSync(dp('dup.in'), 'utf8')).toBe('first\n');

      // decompress tar/gzip/bzip archives into separate directories
      const moveArchive = (src, dirName) => {
        mkdirp(dirName);
        fs.copyFileSync(dp(src), dp(dirName, src));
      };
      moveArchive('pack.tar', 'ex_tar');
      r = await fmPost(ctx, Q({ frame: '3', current_dir: 'ex_tar' }), { action: '72', cmd_arg: 'pack.tar' });
      ok(r, 'decompress tar');
      expect(fs.existsSync(dp('ex_tar/arc_a.in'))).toBe(true);

      moveArchive('pack.gzip', 'ex_gz');
      r = await fmPost(ctx, Q({ frame: '3', current_dir: 'ex_gz' }), { action: '72', cmd_arg: 'pack.gzip' });
      ok(r, 'decompress gzip');
      expect(fs.existsSync(dp('ex_gz/arc_a.in'))).toBe(true);

      // bzip branch is skipped cleanly when bz2 is unavailable
      fs.writeFileSync(dp('ex_dummy.bzip'), 'dummy');
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '72', cmd_arg: 'ex_dummy.bzip' });
      ok(r, 'decompress bzip');
      fs.rmSync(dp('ex_dummy.bzip'), { force: true });

      // archive with unsupported suffix exists -> only normalize + reload
      mkdirp('ex_dat');
      fs.writeFileSync(dp('ex_dat/plain.tar'), 'not really tar\n');
      r = await fmPost(ctx, Q({ frame: '3', current_dir: 'ex_dat' }), { action: '72', cmd_arg: 'plain.tar' });
      ok(r, 'decompress plain tar file');

      // missing archive / empty arg
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '72', cmd_arg: 'no_such.zip' });
      ok(r, 'decompress missing archive');
      r = await fmPost(ctx, Q({ frame: '3' }), { action: '72', cmd_arg: '' });
      ok(r, 'decompress empty arg');

      // ans2out GET flow with zero padding, .ans conversion and missing .out error
      writeFile('sort_dir/t9.ans', 'ans content\n');
      writeFile('sort_dir/q1.in', 'q1 in\n');
      writeFile('sort_dir/q1.out', 'q1 out\n');
      writeFile('sort_dir/r2.in', 'r2 in\n');
      r = await fmGet(ctx, Q({ frame: '3', current_dir: 'sort_dir', ans2out: '1', csrf: CSRF }));
      body = ok(r, 'ans2out');
      expect(fs.existsSync(dp('sort_dir/t9.out'))).toBe(true);
      expect(fs.existsSync(dp('sort_dir/t9.ans'))).toBe(false);
      expect(fs.existsSync(dp('sort_dir/q01.in'))).toBe(true);
      expect(fs.existsSync(dp('sort_dir/q01.out'))).toBe(true);
      expect(fs.existsSync(dp('sort_dir/r02.in'))).toBe(true);
      expect(body).toContain('Error renaming file: r2.in');

      // generate: missing csrf -> 403
      r = await fmGet(ctx, Q({ frame: '3', generate: '1' }));
      expect(r.status).toBe(403);

      // generate on root (has Main.cc) -> inserts solution and triggers judge
      r = await fmGet(ctx, Q({ frame: '3', generate: '1', csrf: CSRF }));
      body = ok(r, 'generate pending');
      expect(body).toMatch(/pending\d+<img src='\.\.\/image\/loader\.gif'>/);
      const pendingId = (body.match(/pending(\d+)/) || [])[1];
      expect(pendingId).toBeTruthy();
      const sol = query(`SELECT problem_id, language, result FROM solution WHERE solution_id=${Number(pendingId)}`);
      expect(sol).toBe(`-${PID}\t6\t1`);

      // generate on empty-of-scripts dir -> creates Gen.py + Main.cc
      r = await fmGet(ctx, Q({ frame: '3', current_dir: 'gen_dir', generate: '1', csrf: CSRF }));
      body = ok(r, 'generate auto files');
      expect(body).toContain('未找到Main.c或Main.cc');
      expect(fs.existsSync(dp('gen_dir/Gen.py'))).toBe(true);
      expect(fs.existsSync(dp('gen_dir/Main.cc'))).toBe(true);
    } finally {
      await ctx.dispose();
    }
  });

  test('view, download and edit_file_form flows', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      // view without passthru -> redirect script
      let r = await fmGet(ctx, Q({ action: '4', filename: 'readme.txt' }));
      let body = ok(r, 'view link');
      expect(body).toContain('document.location.href');
      expect(body).toContain('passthru=1');

      // view passthru by extension
      let res = await ctx.get(`${URL_PATH}?${qs(Q({ action: '4', filename: 'readme.txt', passthru: '1' }))}`, { failOnStatusCode: false });
      expect(res.status()).toBe(200);
      expect(res.headers()['content-type'] || '').toContain('text/plain');
      expect(await res.text()).toBe('hello pfm\n');

      res = await ctx.get(`${URL_PATH}?${qs(Q({ action: '4', filename: 'image.png', passthru: '1' }))}`, { failOnStatusCode: false });
      expect(res.status()).toBe(200);
      expect(res.headers()['content-type'] || '').toContain('image/png');

      writeFile('blob.zip', buildZip([{ name: 'a.in', data: 'x\n' }]));
      res = await ctx.get(`${URL_PATH}?${qs(Q({ action: '4', filename: 'blob.zip', passthru: '1' }))}`, { failOnStatusCode: false });
      expect(res.status()).toBe(200);
      expect(res.headers()['content-type'] || '').toContain('application/zip');

      writeFile('blob.dat', 'data\n');
      res = await ctx.get(`${URL_PATH}?${qs(Q({ action: '4', filename: 'blob.dat', passthru: '1' }))}`, { failOnStatusCode: false });
      expect(res.status()).toBe(200);
      expect(res.headers()['content-type'] || '').toContain('text/plain');

      // view missing file (passthru) -> alert + close script
      r = await fmGet(ctx, Q({ action: '4', filename: 'ghost_view.txt', passthru: '1' }));
      body = ok(r, 'view missing');
      expect(hasAlert(body)).toBe(true);

      // view invalid filename
      r = await fmGet(ctx, Q({ action: '4', filename: '..', passthru: '1' }));
      expect(r.status).toBe(400);
      expect(r.body).toContain('Invalid filename');

      // download normal file
      res = await ctx.get(`${URL_PATH}?${qs(Q({ action: '3', filename: 'readme.txt' }))}`, { failOnStatusCode: false });
      expect(res.status()).toBe(200);
      expect(res.headers()['content-type'] || '').toContain('application/save');
      expect(res.headers()['content-disposition'] || '').toContain('attachment');
      expect(await res.text()).toBe('hello pfm\n');

      // download Chinese filename triggers RFC 6266 filename* fallback
      res = await ctx.get(`${URL_PATH}?${qs(Q({ action: '3', filename: '测试 1.in' }))}`, { failOnStatusCode: false });
      expect(res.status()).toBe(200);
      expect(res.headers()['content-disposition'] || '').toContain("filename*=UTF-8''");

      // download invalid / missing
      r = await fmGet(ctx, Q({ action: '3', filename: '..' }));
      expect(r.status).toBe(400);
      expect(r.body).toContain('Invalid filename');
      r = await fmGet(ctx, Q({ action: '3', filename: 'ghost_dl.txt' }));
      body = ok(r, 'download missing');
      expect(hasAlert(body)).toBe(true);

      // edit form GET normal and AI-enabled files
      r = await fmGet(ctx, Q({ action: '7', filename: 'readme.txt' }));
      body = ok(r, 'edit form');
      expect(body).toContain('name=\'file_data\'');
      expect(body).toContain('hello pfm');
      expect(body).not.toContain('AI一下');

      r = await fmGet(ctx, Q({ action: '7', filename: '1.in' }));
      body = ok(r, 'edit form in');
      expect(body).toContain('AI一下');

      r = await fmGet(ctx, Q({ action: '7', filename: 'Gen.py', current_dir: 'ai_dir' }));
      body = ok(r, 'edit form empty Gen.py');
      expect(body).toContain('AI一下');
      expect(body).toContain('ai_gen("Gen.py")');

      r = await fmGet(ctx, Q({ action: '7', filename: 'Main.cc' }));
      body = ok(r, 'edit form Main');
      expect(body).toContain('ai_gen("Main.cc")');

      // edit invalid / missing / too large
      r = await fmGet(ctx, Q({ action: '7', filename: '..' }));
      expect(r.status).toBe(400);
      expect(r.body).toContain('文件名无效');
      r = await fmGet(ctx, Q({ action: '7', filename: '' }));
      expect(r.status).toBe(400);
      r = await fmGet(ctx, Q({ action: '7', filename: 'ghost_edit.txt' }));
      expect(r.status).toBe(400);
      expect(r.body).toContain('文件访问失败');

      // save: POST + CSRF, CRLF normalized
      r = await fmPost(ctx, Q({ action: '7', filename: 'readme.txt' }), {
        action: '7',
        filename: 'readme.txt',
        save_file: '1',
        file_data: 'line1\r\nline2\r\n',
      });
      body = ok(r, 'edit save');
      expect(fs.readFileSync(dp('readme.txt'), 'utf8')).toBe('line1\nline2\n');

      // save without csrf -> 403
      r = await ctx.post(`${URL_PATH}?${qs(Q({ action: '7', filename: 'readme.txt' }))}`, {
        form: { pid: String(PID), action: '7', filename: 'readme.txt', save_file: '1', file_data: 'nope' },
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      expect(r.status()).toBe(403);

      // save new file creates it
      r = await fmPost(ctx, Q({ action: '7', filename: 'new_edit.txt' }), {
        action: '7',
        filename: 'new_edit.txt',
        save_file: '1',
        file_data: 'created by edit',
      });
      ok(r, 'edit save new');
      expect(fs.readFileSync(dp('new_edit.txt'), 'utf8')).toBe('created by edit');

      // save oversized file -> 413
      r = await fmPost(ctx, Q({ action: '7', filename: 'new_edit.txt' }), {
        action: '7',
        filename: 'new_edit.txt',
        save_file: '1',
        file_data: 'x'.repeat(5 * 1024 * 1024 + 100),
      });
      expect(r.status).toBe(413);
      expect(r.body).toContain('文件太大');
    } finally {
      await ctx.dispose();
    }
  });

  test('upload_form and save_upload branches', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      // GET renders upload form
      let r = await fmGet(ctx, Q({ action: '10' }));
      let body = ok(r, 'upload form');
      expect(body).toContain('upload_form');
      expect(body).toContain('files[]');

      // POST upload without csrf -> 403
      let res = await ctx.post(`${URL_PATH}?${qs(Q())}`, {
        multipart: { pid: String(PID), action: '10', 'files[]': { name: 'nocsrf.in', mimeType: 'application/octet-stream', buffer: Buffer.from('x') } },
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      expect(res.status()).toBe(403);

      const uploadOne = async (name, content, fields = {}) => {
        const multipart = { pid: String(PID), action: '10', csrf: CSRF, ...fields };
        multipart['files[]'] = { name, mimeType: 'application/octet-stream', buffer: Buffer.from(content) };
        const resp = await ctx.post(URL_PATH, { multipart, failOnStatusCode: false, maxRedirects: 0 });
        const text = await resp.text();
        assertNoPhpError(text, `upload ${name}`);
        return { status: resp.status(), body: text };
      };

      // new file
      let up = await uploadOne('up_new.in', 'up new\n');
      expect(up.status).toBe(200);
      expect(fs.existsSync(dp('up_new.in'))).toBe(true);
      expect(up.body).toMatch(/FileSent|发送文件/);

      // overwrite existing
      up = await uploadOne('up_new.in', 'overwritten\n');
      expect(up.body).toMatch(/FileOverw|覆盖|overwritten/i);
      expect(fs.readFileSync(dp('up_new.in'), 'utf8')).toBe('overwritten\n');

      // cpp warning branch (valid name, .cpp)
      up = await uploadOne('up_warn.cpp', 'int main(){}\n');
      expect(up.body).toContain('提示：');
      expect(fs.existsSync(dp('up_warn.cpp'))).toBe(true);

      // invalid extensions
      up = await uploadOne('evil.exe', 'nope');
      expect(up.body).toMatch(/InvExt|非法扩展名/);
      expect(fs.existsSync(dp('evil.exe'))).toBe(false);

      up = await uploadOne('evil.php', '<?php');
      expect(fs.existsSync(dp('evil.php'))).toBe(false);

      up = await uploadOne('badname.', 'x');
      expect(up.body).toMatch(/InvExt|非法扩展名/);

      up = await uploadOne('noextension', 'x');
      expect(up.body).toMatch(/InvExt|非法扩展名/);

      // unicode + space names are allowed
      up = await uploadOne('上传 1.in', 'unicode\n');
      expect(fs.existsSync(dp('上传 1.in'))).toBe(true);
      up = await uploadOne('hello world.in', 'spaced\n');
      expect(fs.existsSync(dp('hello world.in'))).toBe(true);

      // upload into subdirectory via dir_dest
      up = await uploadOne('into_sub.in', 'sub\n', { dir_dest: `${DATA_FWD}/sub` });
      expect(fs.existsSync(dp('sub/into_sub.in'))).toBe(true);

      // fechar=1 closes window
      up = await uploadOne('closed.in', 'close\n', { fechar: '1' });
      expect(up.body).toContain('window.close()');
      expect(fs.existsSync(dp('closed.in'))).toBe(true);

      // empty filename -> FileIgnored (raw multipart)
      const boundary = '----e2epfm' + Date.now();
      const raw = [
        `--${boundary}`,
        'Content-Disposition: form-data; name="pid"',
        '',
        String(PID),
        `--${boundary}`,
        'Content-Disposition: form-data; name="action"',
        '',
        '10',
        `--${boundary}`,
        'Content-Disposition: form-data; name="csrf"',
        '',
        CSRF,
        `--${boundary}`,
        'Content-Disposition: form-data; name="files[]"; filename=""',
        'Content-Type: application/octet-stream',
        '',
        '',
        `--${boundary}--`,
        '',
      ].join('\r\n');
      res = await ctx.post(`${URL_PATH}?${qs(Q())}`, {
        headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
        data: raw,
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      const emptyNameBody = await res.text();
      assertNoPhpError(emptyNameBody, 'upload empty filename');
      expect(emptyNameBody).toMatch(/FileIgnored|忽略/);

      // multipart POST without any files renders the form again
      res = await ctx.post(`${URL_PATH}?${qs(Q())}`, {
        multipart: { pid: String(PID), action: '10', csrf: CSRF },
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      body = await res.text();
      assertNoPhpError(body, 'upload no files');
      expect(body).toContain('upload_form');
    } finally {
      await ctx.dispose();
    }
  });

  test('session toggles (resolveIDs) and error_reporting levels', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      // resolveIDs toggle on (reads /etc/passwd; hidden warning on Windows is fine)
      let r = await fmGet(ctx, Q({ frame: '3', set_resolveIDs: '1', csrf: CSRF }));
      ok(r, 'resolveIDs on');
      expect(await cookieValue(ctx, 'resolveIDs')).toBe('1');

      // toggle back off with cookie=1
      r = await fmGet(ctx, Q({ frame: '3', set_resolveIDs: '1', csrf: CSRF }));
      ok(r, 'resolveIDs off');
      expect(await cookieValue(ctx, 'resolveIDs')).toBe('0');

      // error_reporting cookie levels 0/1/2 via newerror parameter on save config? Use config file restore in config test;
      // here just exercise the switch through query config? error_reporting comes from cfg->load, so leave to config test.
    } finally {
      await ctx.dispose();
    }
  });

  test('config_form and saved configuration', async ({ playwright }) => {
    const ctx = await adminCtx(playwright);
    try {
      let r = await fmGet(ctx, Q({ action: '2' }));
      let body = ok(r, 'config form');
      expect(body).toContain('name=newlang');
      expect(body).toContain('name=newerror');
      expect(body).toContain('name=newfm_root');
      expect(body).toContain('config_form');

      // config_action=1 (check update placeholder) renders the form
      r = await fmGet(ctx, Q({ action: '2', config_action: '1' }));
      ok(r, 'config action 1');

      // config_action=2/3 GET -> 405
      r = await fmGet(ctx, Q({ action: '2', config_action: '2' }));
      expect(r.status).toBe(405);
      r = await fmGet(ctx, Q({ action: '2', config_action: '3' }));
      expect(r.status).toBe(405);

      // missing csrf POST -> 403
      r = await ctx.post(`${URL_PATH}?${qs(Q({ action: '2' }))}`, {
        form: { pid: String(PID), action: '2', config_action: '2', newlang: 'cn', newerror: '1', newfm_root: '' },
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      expect(r.status()).toBe(403);

      // save same values -> no reload branch (still renders the form)
      r = await fmPost(ctx, Q({ action: '2' }), {
        action: '2',
        config_action: '2',
        newlang: 'cn',
        newerror: '1',
        newfm_root: '',
      });
      body = ok(r, 'config save same');
      expect(body).toContain('newlang');

      // save different values -> reload branches (lang, error_reporting, fm_root)
      r = await fmPost(ctx, Q({ action: '2' }), {
        action: '2',
        config_action: '2',
        newlang: 'fr1',
        newerror: '2',
        newfm_root: 'C:/',
      });
      body = ok(r, 'config save changed');
      expect(body).toContain('newlang');

      // saved values are active on the next request (fm_root branch, error_reporting branch)
      r = await fmGet(ctx, Q({ frame: '3' }));
      expect(r.status).toBe(200);
      expect(r.body).toContain('readme.txt');

      // restore original config file content for remaining tests/runs
      restorePhpfm();

      // after restore, config responses are clean again
      r = await fmGet(ctx, Q({ action: '2' }));
      ok(r, 'config form after restore');
    } finally {
      restorePhpfm();
      await ctx.dispose();
    }
  });
});
