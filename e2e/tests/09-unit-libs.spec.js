// Unit tests (via temporary HTTP harness) for HUSTOJ include libraries:
// bbcode, base64, curl helpers, logger, backup, iplocation, my_func and simple_html_dom.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const WEB = path.resolve(__dirname, '..', '..', 'trunk', 'web');
const HARNESS = path.resolve(__dirname, '..', 'harness');
const DEST = path.join(WEB, '__e2e');
const UNIT = '/__e2e/unit.php';
const DOM = '/__e2e/dom.php';

function copyHarness() {
  fs.mkdirSync(DEST, { recursive: true });
  for (const f of fs.readdirSync(HARNESS)) {
    const src = path.join(HARNESS, f);
    if (fs.statSync(src).isFile()) fs.copyFileSync(src, path.join(DEST, f));
  }
}
function removeHarness() {
  try { fs.rmSync(DEST, { recursive: true, force: true }); } catch (e) {}
}

async function getJson(playwright, url) {
  const ctx = await playwright.request.newContext({ baseURL: BASE_URL, timeout: 30000 });
  try {
    const res = await ctx.get(url, { failOnStatusCode: false });
    const txt = await res.text();
    expect(res.status(), `${url} body: ${txt.slice(0, 400)}`).toBe(200);
    try {
      return JSON.parse(txt);
    } catch (e) {
      throw new Error(`${url} returned non-JSON: ${txt.slice(0, 600)}`);
    }
  } finally {
    await ctx.dispose();
  }
}

test.describe('include library unit harness', () => {
  test.beforeAll(() => copyHarness());
  test.afterAll(() => removeHarness());

  test('bbcode_to_html covers all tag types and dividers', async ({ playwright }) => {
    const r = await getJson(playwright, `${UNIT}?case=bbcode`);
    expect(r.tags).toContain('<b>');
    expect(r.tags).toContain('<u>');
    expect(r.tags).toContain('<sup>');
    expect(r.list).toContain('<ul><li>a</li></ul>');
    expect(r.list).toContain('[li]outside[/li]');
    expect(r.table).toContain('<td>a</td>');
    expect(r.table).toContain('<th>b</th>');
    expect(r.table).toContain('[tr]x[/tr]');
    expect(r.font).toContain('font-size: 12');
    expect(r.font).toContain('color: red');
    expect(r.font).toContain('font-size: 3;color: blue');
    expect(r.font).toContain('[font]none[/font]');
    expect(r.code).toContain('brush:c++');
    expect(r.code).toContain('class="brush:python"');
    expect(r.code_unclosed).toContain('[code]never closed');
    expect(r.md).toContain('<div class="md" ># hi</div>');
    expect(r.md).toContain('[md]unclosed');
    expect(r.plist).toContain('problemset.php?list=1000,1001');
    expect(r.plist).toContain('panel-title');
    expect(r.plist).toContain('[plist]unclosed');
    expect(r.a).toContain('<a href="http://x">http://x</a>');
    expect(r.a).toContain('<a href="http://y">title</a>');
    expect(r.a).toContain('[a]unclosed');
    expect(r.img).toContain('<img src="a.png">');
    expect(r.img).toContain('width="10"');
    expect(r.img).toContain('height="20"');
    expect(r.img).toContain('[img]unclosed');
    expect(r.unknown).toContain('[foo]');
    expect(r.mixed).toContain('</b>');
    expect(r.encode).toContain('<b>a & b</b>');
    expect(r.filterDIV_unbalanced).toContain('<div>a<span>b</div>');
    expect(r.filterDIV_balanced).toBe('<div>a</div>');
    expect(r.bbcode_filterdiv).toContain('<div>a');
  });

  test('base64 decode64 round-trip and padding branches', async ({ playwright }) => {
    const r = await getJson(playwright, `${UNIT}?case=base64`);
    expect(r.hello).toBe('hello');
    expect(r.a).toBe('a');
    expect(r.ab).toBe('ab');
    expect(r.abc).toBe('abc');
    expect(r['longer text 12345!']).toBe('longer text 12345!');
    expect(r.badlen).toBe('');
    expect(typeof r.empty).toBe('string');
  });

  test('curl helper functions execute all option setup paths', async ({ playwright }) => {
    const r = await getJson(playwright, `${UNIT}?case=curl`);
    expect(r.part1).toBe('hello world');
    expect(r.part2).toBe('AAA<start>hello world<end>BBB');
    expect(r.partmb1).toBe('hello world');
    expect(r.partmb2).toBe('>hello world');
    expect(r.dom1).toBe('example.com');
    expect(r.dom2).toBe(false);
    expect(r.dom3).toBe(false);
    expect(r.dom4).toBe('example.org');
    expect(r.get_false).toBe(true);
    expect(r.post_false).toBe(true);
    expect(r.post_enc_false).toBe(true);
  });

  test('logger writes formatted lines for every enabled flag set', async ({ playwright }) => {
    const r = await getJson(playwright, `${UNIT}?case=logger`);
    expect(r.has_world).toBe(true);
    expect(r.has_trace).toBe(true);
    expect(r.has_off).toBe(false);
    expect(r.log).toContain('info');
    expect(r.log).toContain('warn');
    expect(r.log).toContain('custom');
    expect(r.log).toContain('tester @ 203.0.113.9');
    expect(r.log).toContain('http://');
    expect(r.log).toContain('case=logger');
    expect(r.log).toContain('--- plain message');
    expect(r.log).not.toContain('should not appear');
  });

  test('DatabaseTool backup/restore error and success branches', async ({ playwright }) => {
    const r = await getJson(playwright, `${UNIT}?case=backup`);
    expect(r.bad_error, JSON.stringify(r)).toBeTruthy();
    expect(r.empty_backup).toBe(false);
    expect(r.empty_error).toBe('数据库中没有表!');
    expect(r.backup_ok).toBe(true);
    expect(r.backup_out).toContain('Backup Finished!');
    expect(r.backup_file_size).toBeGreaterThan(100);
    expect(r.backup_has_news).toBe(true);
    expect(r.backup_has_ddl).toBe(true);
    expect(r.restore_missing).toBe(false);
    expect(r.restore_missing_err).toBe('SQL文件不存在!');
    expect(r.restore_bad).toBe(false);
    expect(r.restore_bad_err).toBeTruthy();
    expect(r.restore_good).toBe(true);
    expect(r.restore_good_out).toContain('还原成功');
    expect(r.backup_unwritable).toBe(false);
    expect(r.backup_unwritable_err).toBe('无法写入目标文件');
  });

  test('IpLocation parses synthetic QQWry database redirect variants', async ({ playwright }) => {
    const r = await getJson(playwright, `${UNIT}?case=iploc`);
    expect(r.ip1).toBe('CN0');
    expect(r.ip2).toBe('CN1AREA1');
    expect(r.ip3).toBe('CN2AREA2');
    expect(typeof r.ip4).toBe('string');
    expect(r.missing).toBe('not found!');
  });

  test('my_func helpers, validators, detection and db-backed helpers', async ({ playwright }) => {
    const r = await getJson(playwright, `${UNIT}?case=myfunc`);
    expect(r.escape).toBe('&lt;vector&gt; &lt;stdio.h&gt; <not_a_header>');
    expect(r.normalize).toBe('a bc');
    expect(r.zip_ok.replace(/\\/g, '/')).toMatch(/a\/b\.txt$/);
    expect(r.zip_errors.length).toBe(10);
    expect(r.zip_errors[0]).toBe('Invalid ZIP entry name');
    expect(r.zip_errors[3]).toBe('Absolute ZIP path is not allowed');
    expect(r.zip_errors[9]).toContain('Base directory does not exist');
    expect(r.loc).toEqual(['X504A', 'X504B', 'X506', '校园无线', 'X406', 'X410', '校园网10.99.1.1', '8.8.8.8']);
    expect(r.times['60']).toContain('1 分');
    expect(r.times['3661']).toContain('1 小时 01 分 01 秒');
    expect(r.times['3661000']).toContain('42天');
    expect(r.simple).toEqual([true, false, false]);
    expect(r.subnet).toEqual([true, false, true]);
    expect(r.locked_false).toEqual([false, false]);
    expect(r.locked_true).toEqual([1093, 1093]);
    expect(r.sa_nonexist).toBe(false);
    expect(r.sa_own).toBe(true);
    expect(r.sa_other).toBe(false);
    expect(r.sa_contest).toBe(true);
    expect(r.sa_admin).toBe(true);
    expect(r.sa_sb).toBe(true);
    expect(r.subnet_contest).toEqual([true, false, true, null]);
    expect(r.mapped).toEqual(['xx人智', 'ab电科', '']);
    expect(r.aaiw_len).toBeGreaterThan(30);
    expect(r.dates[0]).toBe(1);
    expect(r.dates[1]).toBe(0);
    expect(r.dates[2]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // malicious detection
    expect(r.mal_empty).toEqual([]);
    expect(r.mal_scratch).toEqual([]);
    expect(r.mal_shebang_pause).toEqual([]);
    expect(r.mal_allow.length).toBeGreaterThan(0);
    expect(r.mal_include_path.length).toBe(2);
    expect(r.mal_reboot.length).toBeGreaterThan(0);
    expect(r.mal_asm.length).toBe(2);
    expect(r.mal_sys_c.length).toBe(1);
    expect(r.mal_java.length).toBe(1);
    expect(r.mal_py.length).toBe(1);
    expect(r.mal_net.length).toBe(1);
    expect(r.mal_fork.length).toBe(1);
    expect(r.mal_fs.length).toBe(1);
    expect(r.mal_unknown_lang).toEqual([]);
    expect(r.mal_medium_two.length).toBe(2);
    expect(r.mal_medium_one).toEqual([]);
    expect(r.mal_medium_threshold1.length).toBe(1);
    expect(r.mal_many).toBeGreaterThan(0);
    expect(r.mal_long_line.length).toBeGreaterThan(0);
    expect(r.mal_long_line[0]).toContain('...');
    expect(r.mal_disabled).toEqual([]);
    expect(r.bad_words).toEqual([false, true]);
    expect(r.starred_cached).toBe(true);
    expect(r.starred_invalid).toBe(false);
    expect(r.pwcheck_ok).toBe(true);
    expect(r.pwcheck_bad).toBe(false);
    expect(r.pwgen_md5).toBe(true);
    expect(r.pwcheck_old_ok).toBe(true);
    expect(r.pwcheck_old_md5).toBe(true);
    expect(r.pwcheck_old_bad).toBe(false);
    expect(r.oldpw).toEqual([true, false, false]);
    expect(r.valid_names).toEqual([true, true, false, false, true]);
    expect(r.sec2str).toBe('01:01:01');
    expect(r.running).toEqual([true, false]);
    expect(r.check_ac[0]).toContain('success');
    expect(r.check_ac[1]).toContain('danger');
    expect(r.check_ac[2]).toBe('');
    expect(r.check_ac[3]).toContain('default');
    expect(r.check_ac[4]).toBe('');
    expect(r.rxs).toContain('<x>');
    expect(r.rxs).not.toContain('<script>');
    expect(r.rxs_entity).toContain('<x>');
    expect(r.checkmail_has).toContain('(1)');
    expect(r.checkmail_none).toBe('');
    expect(r.udp).toBe(true);
    expect(r.rand).toBeGreaterThanOrEqual(0);
    expect(r.token_len).toBe(8);
    expect(r.token_len0).toBe(0);
  });

  test('my_func source_available subnet and lock branches', async ({ playwright }) => {
    const r = await getJson(playwright, `${UNIT}?case=myfunc_extra`);
    expect(r).toEqual({ sa_type: false, sa_type2: true, sa_othercid: true, sa_locked: false, sa_pid0: false });
  });

  test('exportToExcel streams CSV rows and flushes batches', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL, timeout: 30000 });
    try {
      const res = await ctx.get(`${UNIT}?case=excel`);
      expect(res.status()).toBe(200);
      const txt = await res.text();
      expect(txt.charCodeAt(0)).toBe(0xFEFF);
      expect(txt).toContain('col1,col2');
      expect(txt).toContain('v0,x0');
      expect(txt).toContain('v1001,x1001');
    } finally {
      await ctx.dispose();
    }
  });

  test('simple_html_dom parses documents, selectors, nodes and edge cases', async ({ playwright }) => {
    const r = await getJson(playwright, DOM);
    expect(r.ok, r.exception || '').toBe(true);
    expect(r.loaded).toBe(true);
    expect(r.counts['p.p1']).toBe(1);
    expect(r.counts['#main']).toBe(1);
    expect(r.counts['ul>li']).toBe(3);
    expect(r.counts['p+p']).toBe(2);
    expect(r.counts['p~ul']).toBe(1);
    expect(r.counts['div, span']).toBeGreaterThan(3);
    expect(r.counts['img']).toBe(3);
    expect(r.counts['td']).toBe(2);
    expect(r.counts['h1']).toBe(0);
    expect(r.indexed[0]).toBe('one');
    expect(r.indexed[1]).toBe('two');
    expect(r.indexed[2]).toBe('b');
    expect(r.indexed[3]).toBe(null);
    expect(r.no_result).toBe(null);
    expect(r.node.tag).toBe('p');
    expect(r.node.plaintext).toContain('Hello World');
    expect(r.node.has_child).toBe(true);
    expect(r.node.attr_class).toBe('p1');
    expect(r.node.has_attr).toBe(true);
    expect(r.node.node_name).toBe('p');
    expect(r.node.first_child).toBe('b');
    expect(r.node.next_sib).toBe('p');
    expect(r.node.parent_tag).toBe('div');
    expect(r.node.ancestor_body).toBe('body');
    expect(r.node.ancestor_none).toBe(null);
    expect(r.node.hasChildNodes).toBe(true);
    expect(r.node.children_oob).toBe(null);
    expect(r.img.src).toBe('a.png');
    expect(r.img.size).toEqual({ height: '20', width: '10' });
    expect(r.img.size2).toEqual({ height: '40', width: '30' });
    expect(r.img.size3).toEqual({ height: -1, width: -1 });
    expect(r.img.nonimg_size).toBe(false);
    expect(r.text_span).toBe('span');
    expect(r.script_text).toBe('');
    expect(r.style_text).toBe('');
    expect(r.script_text_empty).toBe('');
    expect(r.style_text_empty).toBe('');
    expect(r.dom_api.byId).toBe('div');
    expect(r.dom_api.byTag).toBe('ul');
    expect(r.dom_api.byTagsIdx).toBe('one');
    expect(r.dom_api.childNodes).toBeGreaterThan(0);
    expect(r.dump_len).toBeGreaterThan(100);
    expect(r.dump_node_len).toBeGreaterThan(20);
    expect(r.save.size).toBeGreaterThan(100);
    expect(r.save.match).toBe(true);
    expect(r.save.file).toBe(true);
    expect(r.from_file).toBe(true);
    expect(r.smarty).toContain('{$smarty.var}');
    expect(r.mod.class_after_set).toBe('a c');
    expect(r.mod.has_c).toBe(true);
    expect(r.mod.add_class).toBe('a c d');
    expect(r.mod.remove_class).toBe('c d');
    expect(r.mod.set_attr).toBe('1');
    expect(r.mod.remove_attr).toBe('noattr');
    expect(r.mod.isset_class).toBe(true);
    expect(r.mod.isset_none).toBe(false);
    expect(r.mod.unset_class).toBe(false);
    expect(r.text_node).toBe('text');
    expect(r.after_remove_child).toBe(1);
    expect(r.after_remove).toBe(0);
    expect(r.root.tag).toBe('root');
    expect(r.root.has_child).toBe(true);
    expect(r.callback.calls).toBe(true);
    expect(r.callback.has_attr).toBe(true);
    expect(r.edge_ok).toBe(true);
    expect(r.edge.td).toBe(4);
    expect(r.edge.li).toBe(2);
    expect(r.edge.input.checked).toBe(true);
    expect(r.edge.json).toBe('{"a":"b"}');
    expect(r.edge.div_nq).toBe('noquote');
    expect(r.edge.custom).toBe('custom');
    expect(r.edge.textarea).toContain('<b>inside</b>');
    expect(r.edge.script_raw).toContain('document.write');
    expect(r.edge.style_raw).toContain('color: red');
    expect(r.edge.outer_len).toBeGreaterThan(500);
    expect(r.stripRN).toContain('line1');
    expect(r.no_force_close).toBe(2);
    expect(r.gbk).toBe('中文测试');
    expect(r.iso).toContain('caf');
    expect(r.bom).toBe('bom');
    expect(r.is_utf8).toEqual([true, false, false, true]);
    expect(r.empty_dom).toBe(true);
    expect(r.empty_str).toBe(false);
    expect(r.get_display_no_attr).toEqual({ height: -1, width: -1 });
    expect(r.cleared).toBe(true);
    expect(r.root_outer).toBe(true);
  });

  test('pdo, online and misc include branches', async ({ playwright }) => {
    const pdo = await getJson(playwright, `${UNIT}?case=pdo_extra`);
    expect(pdo.rdo_insert_ro).toBe(-1);
    expect(pdo.rdo_update_ro).toBe(-1);
    expect(pdo.rdo_select).toBe(true);
    expect(pdo.rdo_insert).toBe(-1);
    expect(pdo.rdo_update).toBe(-1);
    expect(pdo.rdo_inserted).toBe(false);
    expect(pdo.rdo_slow).toBe(-1);
    expect(pdo.pdo_sel_fail).toEqual([]);
    expect(pdo.pdo_upd_fail).toBe(-1);
    expect(pdo.rdo_sel_fail).toEqual([]);
    expect(pdo.rdo_upd_fail).toBe(-1);
    expect(pdo.pdo_sel_fail_admin).toEqual([]);
    expect(pdo.pdo_upd_fail_admin).toBe(-1);
    expect(pdo.rdo_sel_fail_admin).toEqual([]);
    expect(pdo.rdo_upd_fail_admin).toBe(-1);
    expect(pdo.echo_len).toBeGreaterThan(0);
    expect(pdo.warns).toBeGreaterThanOrEqual(1);

    const online = await getJson(playwright, `${UNIT}?case=online_extra`);
    expect(online.rec).toBe(true);
    expect(online.rec_missing).toBe(false);
    expect(online.all).toBe(true);

    const misc = await getJson(playwright, `${UNIT}?case=misc_extra`);
    expect(misc.ftl.length).toBe(3);
  });
});
