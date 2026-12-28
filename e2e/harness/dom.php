<?php
/**
 * Test-only unit harness for include/simple_html_dom.php (excluded from coverage reports).
 */
ini_set('display_errors', '0');
error_reporting(E_ALL);
require_once dirname(__DIR__) . '/include/simple_html_dom.php';

function jout($data)
{
    if (!headers_sent()) header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PARTIAL_OUTPUT_ON_ERROR);
    exit(0);
}

$res = array();
try {
    $html = <<<'HTML'
<!DOCTYPE html>
<!-- a comment -->
<html>
<head>
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
<meta charset="UTF-8">
<title>DOM Test</title>
<style>p { color: blue; }</style>
<script>var s = "<div>not a tag</div>";</script>
</head>
<body class="body-class" data-role='main' data-plain=pl ain disabled>
<div id="main" class="alpha beta gamma" style="width: 100px; height: 50px">
  <p class="p1" data-v="foo bar baz">Hello <b>World</b> &amp; &lt;tag&gt; &#65;</p>
  <p class="p2" id="p2-id">Second <span>inline</span></p>
  <ul class="list"><li>one</li><li>two</li><li>three</li></ul>
  <ol><li>a</li><li>b</li></ol>
  <table id="tbl"><tr><th>H1</th><th>H2</th></tr><tr><td>c1</td><td>c2</td></tr></table>
  <img id="img1" src="a.png" width="10" height="20" alt="pic">
  <img id="img2" src="b.png" style="width: 30px; height: 40px;">
  <img id="img3" src="c.png" style="width: badpx; height: auto;">
  <a id="lnk" href="http://x/y?a=1&b=2" data-flags="one-two three">link</a>
  <pre class="sio">pre text</pre>
  <code class="lang-plain">int x;</code>
  <div class="wrap"><div class="inner">deep <span>span</span></div></div>
  <form><input type="text" value="v" checked><input type="checkbox" disabled></form>
  <br><br/>
  <p>unclosed one<p>unclosed two
</div>
</body>
</html>
HTML;

    $dom = str_get_html($html);
    $res['loaded'] = ($dom !== false);
    $res['root_tag'] = get_class($dom->root);
    $res['dom_string_len'] = strlen((string)$dom);
    $res['dom_get'] = array(
        'inner' => strlen($dom->innertext) > 0,
        'outer' => strlen($dom->outertext) > 0,
        'plain' => strlen($dom->plaintext) > 0,
        'charset' => $dom->charset,
        'target_charset' => $dom->target_charset,
    );

    // find(): selector syntax matrix
    $sels = array(
        'div' => 'div', 'p.p1' => 'p.p1', '#main' => '#main', 'div#main' => 'div#main',
        'div.alpha' => 'div.alpha', 'div.alpha.beta' => 'div.alpha.beta',
        'p[class]' => 'p[class]', 'p[data-v="foo bar baz"]' => 'p[data-v="foo bar baz"]',
        'p[data-v=foo bar baz]' => 'p[data-v=foo bar baz]',
        'a[href^=http]' => 'a[href^=http]', 'a[href$=2]' => 'a[href$=2]', 'a[href*=x/y]' => 'a[href*=x/y]',
        'a[data-flags~=three]' => 'a[data-flags~=three]',
        'img[width=10][height=20]' => 'img[width=10][height=20]',
        'img[width!=10]' => 'img[width!=10]',
        'div[id|=main]' => 'div[id|=main]',
        'p[data-v="FOO BAR BAZ" i]' => 'p[data-v="FOO BAR BAZ" i]',
        'ul>li' => 'ul>li', 'div p' => 'div p', 'p+p' => 'p+p', 'p~ul' => 'p~ul',
        'div > p.p1' => 'div > p.p1', 'div, span' => 'div, span',
        'li:first' => 'li', 'text' => 'text', '*' => '*',
        'img' => 'img', 'input' => 'input', 'td' => 'td', 'th' => 'th',
        'h1' => 'h1', 'script' => 'script', 'style' => 'style', 'iframe' => 'iframe',
    );
    $counts = array();
    foreach ($sels as $label => $sel) {
        $r = $dom->find($sel);
        $counts[$label] = is_array($r) ? count($r) : -1;
    }
    $res['counts'] = $counts;
    // specific selector edge: [!id] inverted attribute, lowercase option
    $res['inverted_attr'] = is_array($dom->find('p[!id]')) ? count($dom->find('p[!id]')) : -1;
    $res['upper_find'] = is_array($dom->find('DIV', null, true)) ? count($dom->find('DIV', null, true)) : -1;
    $res['indexed'] = array(
        $dom->find('li', 0) ? $dom->find('li', 0)->plaintext : null,
        $dom->find('li', 1) ? $dom->find('li', 1)->plaintext : null,
        $dom->find('li', -1) ? $dom->find('li', -1)->plaintext : null,
        $dom->find('li', 99),
    );
    $res['no_result'] = $dom->find('nonexistent-tag-xyz', 0);

    // node properties / magic
    $p1 = $dom->find('p.p1', 0);
    $res['node'] = array(
        'tag' => $p1->tag,
        'plaintext' => $p1->plaintext,
        'innertext' => $p1->innertext,
        'outertext_snip' => substr($p1->outertext, 0, 10),
        'text' => $p1->text(),
        'xmltext' => $p1->xmltext(),
        'has_child' => $p1->has_child(),
        'get_class' => $p1->class,
        'attr_class' => $p1->getAttribute('class'),
        'has_attr' => $p1->hasAttribute('data-v'),
        'node_name' => $p1->nodeName(),
        'children_count' => count($p1->children()),
        'first_child' => $p1->first_child() ? $p1->first_child()->tag : null,
        'last_child' => $p1->last_child() ? $p1->last_child()->tag : null,
        'next_sib' => $p1->next_sibling() ? $p1->next_sibling()->tag : null,
        'prev_sib' => $p1->prev_sibling(),
        'parent_tag' => $p1->parent() ? $p1->parent()->tag : null,
        'ancestor_body' => $p1->find_ancestor_tag('body') ? $p1->find_ancestor_tag('body')->tag : null,
        'ancestor_none' => $p1->find_ancestor_tag('nosuchtag'),
        'parent_node' => $p1->parentNode() ? $p1->parentNode()->tag : null,
        'child_nodes' => count($p1->childNodes()),
        'firstChild' => $p1->firstChild() ? $p1->firstChild()->tag : null,
        'lastChild' => $p1->lastChild() ? $p1->lastChild()->tag : null,
        'nextSibling' => $p1->nextSibling() ? $p1->nextSibling()->tag : null,
        'previousSibling' => $p1->previousSibling(),
        'hasChildNodes' => $p1->hasChildNodes(),
        'children_idx' => $p1->children(0) ? $p1->children(0)->tag : null,
        'children_oob' => $p1->children(50),
        'all_attributes' => $p1->getAllAttributes(),
    );
    $img1 = $dom->find('#img1', 0);
    $res['img'] = array(
        'src' => $img1->src,
        'size' => $img1->get_display_size(),
        'size2' => $dom->find('#img2', 0)->get_display_size(),
        'size3' => $dom->find('#img3', 0)->get_display_size(),
        'nonimg_size' => $p1->get_display_size(),
    );
    $res['text_span'] = $dom->find('span', 1) ? $dom->find('span', 1)->text() : null;
    $res['script_text'] = $dom->find('script', 0) ? $dom->find('script', 0)->text() : null;
    $res['style_text'] = $dom->find('style', 0) ? $dom->find('style', 0)->text() : null;
    $tmpComments = $dom->find('comment');
    $res['comment_count'] = is_array($tmpComments) ? count($tmpComments) : -1;
    $res['body_plain'] = substr($dom->find('body', 0)->plaintext, 0, 20);

    // DOM-level helpers
    $res['dom_api'] = array(
        'byId' => $dom->getElementById('main') ? $dom->getElementById('main')->tag : null,
        'byIds' => is_array($dom->getElementsById('main')) ? count($dom->getElementsById('main')) : -1,
        'byTag' => $dom->getElementByTagName('ul') ? $dom->getElementByTagName('ul')->tag : null,
        'byTags' => is_array($dom->getElementsByTagName('li')) ? count($dom->getElementsByTagName('li')) : -1,
        'byTagsIdx' => $dom->getElementsByTagName('li', 0) ? $dom->getElementsByTagName('li', 0)->plaintext : null,
        'childNodes' => count($dom->childNodes()),
        'firstChild' => $dom->firstChild() ? $dom->firstChild()->tag : null,
        'lastChild' => $dom->lastChild() ? $dom->lastChild()->tag : null,
    );

    // dump output (captured)
    ob_start();
    $dom->dump(true);
    $dom->dump(false);
    $res['dump_len'] = strlen(ob_get_clean());
    ob_start();
    $p1->dump_node(true);
    $p1->dump_node(false);
    $res['dump_node_len'] = strlen(ob_get_clean());

    // save to file
    $tmpDir = rtrim(sys_get_temp_dir(), '/\\');
    $saveFile = $tmpDir . DIRECTORY_SEPARATOR . 'e2e_dom_save_' . getmypid() . '.html';
    $saved = $dom->save($saveFile);
    $res['save'] = array('size' => filesize($saveFile), 'match' => strlen($saved) > 0, 'file' => strlen(file_get_contents($saveFile)) > 0);
    // constructor with file path and http-like absolute path detection is_file branch
    $domFromFile = new simple_html_dom($saveFile);
    $res['from_file'] = (strlen($domFromFile->plaintext) > 0);
    @unlink($saveFile);

    // load() direct + options (Smarty as text)
    $d2 = new simple_html_dom();
    $d2->load('<div class="x">{$smarty.var} and {if 1}a{/if}</div>', true, true, DEFAULT_BR_TEXT, DEFAULT_SPAN_TEXT, HDOM_SMARTY_AS_TEXT);
    $res['smarty'] = substr($d2->plaintext, 0, 30);
    // menu / html5 / uppercase etc
    $d3 = str_get_html('<DIV CLASS="Up">MiXeD <SPAN>Tag</SPAN></DIV>', false);
    $res['nolowercase'] = $d3->find('DIV', 0) ? $d3->find('DIV', 0)->class : null;

    // modifications on a separate document
    $d4 = str_get_html('<div id="box"><p class="a b">one</p><p>two</p></div>');
    $box = $d4->find('#box', 0);
    $pA = $d4->find('p', 0);
    $pA->class = 'a c';
    $pA->setAttribute('data-x', '1');
    $res['mod'] = array(
        'class_after_set' => $pA->class,
        'has_c' => $pA->hasClass('c'),
        'add_class' => ($pA->addClass('d') ? $pA->class : $pA->class),
        'remove_class' => ($pA->removeClass('a') ? $pA->class : $pA->class),
        'remove_class_one' => ($pA->removeClass('b') ? $pA->class : $pA->class),
        'set_attr' => $pA->getAttribute('data-x'),
        'remove_attr' => $pA->removeAttribute('data-x') ? $pA->hasAttribute('data-x') : 'noattr',
        'isset_class' => isset($pA->class),
        'isset_none' => isset($pA->nosuchattr),
    );
    unset($pA->class);
    $res['mod']['unset_class'] = $pA->class;
    // appendChild / createElement / createTextNode
    $newEl = $d4->createElement('span', 'newspan');
    $box->appendChild($newEl);
    $res['append_child'] = count($d4->find('span'));
    $textNode = $d4->createTextNode('plain text');
    $res['text_node'] = is_object($textNode) ? $textNode->tag : null;
    // removeChild & remove
    $box->removeChild($pA);
    $res['after_remove_child'] = count($d4->find('p'));
    $pTwo = $d4->find('p', 0);
    if ($pTwo) $pTwo->remove();
    $res['after_remove'] = count($d4->find('p'));
    // clone-like: root->makeup / children methods on document root
    $root = $d4->root;
    $res['root'] = array(
        'tag' => $root->tag,
        'has_child' => $root->has_child(),
        'children' => count($root->children()),
        'first_child' => $root->first_child() ? $root->first_child()->tag : null,
        'last_child' => $root->last_child() ? $root->last_child()->tag : null,
    );

    // callback on outertext
    $d5 = str_get_html('<div><p>cb</p></div>');
    $cbCalls = 0;
    $d5->set_callback(function ($node) use (&$cbCalls) {
        $cbCalls++;
        if ($node->tag === 'p') $node->attr['data-cb'] = '1';
    });
    $cbOut = $d5->find('p', 0)->outertext;
    $d5->remove_callback();
    $res['callback'] = array('calls' => $cbCalls > 0, 'has_attr' => strpos($cbOut, 'data-cb') !== false);

    // parser edge cases
    $edge = <<<'HTML'
<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 4.01//EN">
<!--[if IE]><p>IE only</p><![endif]-->
<![CDATA[ cdata <b>raw</b> ]]>
<?xml version="1.0"?>
<?php echo "<p>php</p>"; ?>
<HTML><BODY BGCOLOR=white>
<TABLE BORDER=1><TR><TD>a<TD>b<TR><TD>c<TD>d</TABLE>
<P>para one<P>para two
<UL><LI>i1<LI>i2</UL>
<DL><DT>t<DD>d</DL>
<SELECT><OPTION>o1<OPTION>o2</SELECT>
<PRE>  pre
  text  </PRE>
<CODE>code &amp; stuff</CODE>
<SCRIPT type="text/javascript">if (a < b && c > d) { document.write("</p>"); }</SCRIPT>
<STYLE>/* <div> */ a { color: red }</STYLE>
<INPUT TYPE=text NAME=x VALUE="a > b" CHECKED>
<IMG SRC='single.png' ALT='it\'s'>
<DIV CLASS=noquote id=nq>no quotes</DIV>
<SPAN data-json='{"a":"b"}'>json attr</SPAN>
<B>bold <I>italic</B> after</I>
</div>
</SPAN>
<DIV>stray end above</DIV>
<P ALIGN = center>spaces around eq</P>
<A HREF="http://example.com/?a=1&amp;b=2" TITLE="t">link &lt;x&gt;</A>
<textarea>text <b>inside</b></textarea>
<iframe src="x.html"><p>fallback</p></iframe>
<custom-tag some-attr="val">custom</custom-tag>
<DIV></DIV>
</BODY></HTML>
HTML;
    $de = str_get_html($edge);
    $res['edge_ok'] = ($de !== false);
    $res['edge'] = array(
        'td' => is_array($de->find('td')) ? count($de->find('td')) : -1,
        'li' => is_array($de->find('li')) ? count($de->find('li')) : -1,
        'input' => $de->find('input', 0) ? $de->find('input', 0)->attr : null,
        'img' => $de->find('img', 0) ? $de->find('img', 0)->outertext : null,
        'json' => $de->find('span', 0) ? $de->find('span', 0)->{'data-json'} : null,
        'div_nq' => $de->find('div', 0) ? $de->find('div', 0)->class : null,
        'custom' => $de->find('custom-tag', 0) ? $de->find('custom-tag', 0)->plaintext : null,
        'textarea' => $de->find('textarea', 0) ? $de->find('textarea', 0)->innertext : null,
        'script_raw' => $de->find('script', 0) ? $de->find('script', 0)->innertext : null,
        'style_raw' => $de->find('style', 0) ? $de->find('style', 0)->innertext : null,
        'outer_len' => strlen($de->outertext),
        'plain_len' => strlen($de->plaintext),
    );
    // stripRN=false document with CRLF
    $drn = str_get_html("<div>\r\nline1\r\nline2\n</div>", true, true, 'UTF-8', false);
    $res['stripRN'] = substr($drn->find('div', 0)->innertext, 0, 20);
    // forceTagsClosed=false
    $dno = new simple_html_dom('<p>one<p>two', true, false);
    $res['no_force_close'] = count($dno->find('p'));

    // GBK charset conversion (meta charset detection + iconv)
    $gbk = "<html><head><meta http-equiv=\"Content-Type\" content=\"text/html; charset=gb2312\"></head><body><p>"
        . iconv('UTF-8', 'GB2312', '中文测试') . "</p></body></html>";
    $dgbk = str_get_html($gbk);
    $res['gbk'] = $dgbk->find('p', 0) ? $dgbk->find('p', 0)->plaintext : null;
    // ISO-8859-1 fallback when meta http-equiv has no charset
    $diso = str_get_html("<html><head><meta http-equiv=\"Content-Type\" content=\"text/html\"></head><body><p>caf\xe9</p></body></html>");
    $res['iso'] = $diso ? substr($diso->find('p', 0)->plaintext, 0, 10) : null;
    // content charset via simple_html_dom default target
    $dutf = str_get_html("<p>\xef\xbb\xbfbom</p>", true, true, 'UTF-8');
    $res['bom'] = $dutf->find('p', 0) ? $dutf->find('p', 0)->plaintext : null;

    // utf8 detection helper
    $res['is_utf8'] = array(
        simple_html_dom_node::is_utf8('héllo'),
        simple_html_dom_node::is_utf8("caf\xe9"),
        simple_html_dom_node::is_utf8("\xfe\xff"),
        simple_html_dom_node::is_utf8("\xe4\xb8\xad"),
    );

    // empty/invalid input
    $dempty = new simple_html_dom();
    $res['empty_dom'] = !isset($dempty->root);
    $res['empty_str'] = str_get_html('');
    $res['get_display_no_attr'] = $dom->find('img', 2) ? $dom->find('img', 2)->get_display_size() : null;

    // clear()
    $dclear = str_get_html('<div>clear me</div>');
    $dclear->clear();
    $res['cleared'] = true;

    // text() for comment / unknown / script / style
    $node_script = $dom->find('script', 0);
    $res['script_text_empty'] = $node_script ? $node_script->text() : null;
    $res['style_text_empty'] = $dom->find('style', 0) ? $dom->find('style', 0)->text() : null;

    // innertext on root / outertext on root
    $res['root_outer'] = strlen($dom->root->outertext) > 0;

    // ---- extra edge branches (round 2) ----
    $res['extra'] = array();
    try {
        $res['extra']['file_get_html_false'] = @file_get_html('/nonexistent_e2e_file.html');
    } catch (Throwable $e) {
        $res['extra']['file_get_html_false'] = 'exc';
    }
    ob_start();
    dump_html_tree($p1);
    $res['extra']['dump_tree'] = strlen(ob_get_clean()) > 0;
    $res['extra']['node_string'] = strlen((string)$p1) > 0;
    $rootNode = $dom->root;
    $textNode = $dom->find('text', 0);
    $res['extra']['null_nav'] = array(
        $rootNode->prev_sibling() === null,
        $rootNode->next_sibling() === null,
        $rootNode->parent() === null,
        $textNode ? ($textNode->first_child() === null) : null,
        $textNode ? ($textNode->last_child() === null) : null,
        $textNode ? ($textNode->children(0) === null) : null,
        $p1->children(1) ? $p1->children(1)->tag : null,
        $p1->children(-1) ? $p1->children(-1)->tag : null,
    );
    $dset = str_get_html('<div id="s"><p class="a">hello</p><br></div>');
    $sp = $dset->find('p', 0);
    $sp->innertext = 'NEW';
    $res['extra']['inner_set'] = $sp->innertext;
    $sp->outertext = '<p>OUT</p>';
    $res['extra']['outer_set'] = $sp->outertext;
    $sbr = $dset->find('br', 0);
    $sbr->innertext = 'br-inner';
    $res['extra']['br_outer'] = $sbr->outertext;
    $dtext = str_get_html('<div>textnode</div>');
    $tnode = $dtext->find('text', 0);
    if ($tnode) {
        $tnode->innertext = 'T2';
        $res['extra']['text_inner_set'] = $tnode->innertext;
    }
    $res['extra']['num_attr'] = is_array($dom->find('p[0]')) ? count($dom->find('p[0]')) : -1;
    $res['extra']['lower_class'] = is_array($dom->find('P.P1', null, true)) ? count($dom->find('P.P1', null, true)) : -1;
    $res['extra']['void_desc'] = is_array($dom->find('img div')) ? count($dom->find('img div')) : -1;
    $res['extra']['plaintext_sel'] = is_array($dom->find('p[plaintext*=World]')) ? count($dom->find('p[plaintext*=World]')) : -1;
    $res['extra']['star_attr'] = is_array($dom->find('p[data-v*=foo]')) ? count($dom->find('p[data-v*=foo]')) : -1;
    $dc = str_get_html('<div><span>plain</span><b class="x">b</b></div>');
    $plain = $dc->find('span', 0);
    $b = $dc->find('b', 0);
    try { $plain->addClass(123); } catch (Throwable $e) {}
    try { $plain->hasClass(123); } catch (Throwable $e) {}
    try { $plain->removeClass(); } catch (Throwable $e) {}
    try { $b->addClass('x y'); } catch (Throwable $e) {}
    try { $b->removeClass('x y'); } catch (Throwable $e) {}
    $plain->addClass('p1');
    $res['extra']['class_ops'] = array($plain->class, $b->hasAttribute('class'));
    $drm = str_get_html('<div id="o"><span><b>x</b></span></div>');
    $o = $drm->find('#o', 0);
    $sp2 = $drm->find('span', 0);
    $o->removeChild($sp2);
    $res['extra']['remove_child_nested'] = count($drm->find('span'));
    $res['extra']['node_get'] = array(
        $p1->getElementById('main') ? $p1->getElementById('main')->tag : null,
        is_array($p1->getElementsById('main')) ? count($p1->getElementsById('main')) : -1,
        $p1->getElementByTagName('b') ? $p1->getElementByTagName('b')->tag : null,
        is_array($p1->getElementsByTagName('b')) ? count($p1->getElementsByTagName('b')) : -1,
    );
    $tmpSave = $tmpDir . DIRECTORY_SEPARATOR . 'e2e_node_save.html';
    $res['extra']['node_save'] = strlen($p1->save($tmpSave)) > 0 && file_exists($tmpSave);
    @unlink($tmpSave);
    $res['extra']['is_utf8_bad'] = simple_html_dom_node::is_utf8("\x80\x80");
    $dload = new simple_html_dom();
    $res['extra']['load_file_false'] = @$dload->load_file('/nonexistent_e2e_load.html');
    try {
        $dload2 = new simple_html_dom();
        @$dload2->loadFile('/nonexistent_e2e_load2.html');
        $res['extra']['loadFile'] = 'ok';
    } catch (Throwable $e) {
        $res['extra']['loadFile'] = get_class($e);
    }
    $res['extra']['end_space'] = str_get_html('<div>x</div >') !== false;
    $res['extra']['bad_tag1'] = str_get_html('<html#doc>x</html#doc>') !== false;
    $res['extra']['bad_tag2'] = str_get_html('<x$>y</x$>') !== false;
    $res['extra']['nested_lt'] = str_get_html('<div <span>x</span></div>') !== false;
    $res['extra']['self_break'] = str_get_html('<div a=1 / b>z</div>') !== false;
    $res['extra']['endless_lt'] = str_get_html('<div abc') !== false;
    $res['extra']['double_lt'] = str_get_html('<<html><p>x</p>') !== false;
    $dcp = @str_get_html("<p>\x81</p>");
    $res['extra']['cp1251'] = $dcp ? $dcp->find('p', 0)->plaintext : null;
    $dnoise = str_get_html('<p>a<?php echo 1; ?>b</p>');
    $res['extra']['search_noise'] = is_string($dnoise->search_noise('<?php')) ? 'str' : gettype($dnoise->search_noise('<?php'));
    $res['extra']['dom_unknown_prop'] = $dom->nosuchprop ?? null;

    if (!function_exists('get_last_retrieve_url_contents_content_type')) {
        function get_last_retrieve_url_contents_content_type() { return 'text/html; charset=UTF-8'; }
    }
    $dct = str_get_html('<p>ct</p>');
    $res['extra']['content_type_charset'] = $dct ? $dct->charset : null;

    if (!class_exists('E2EDebug')) {
        class E2EDebug {
            public $n = 0;
            function debug_log($level, ...$args) { $this->n++; }
            function debug_log_entry($level) { $this->n++; }
        }
    }
    $GLOBALS['debug_object'] = new E2EDebug();
    $ddbg = str_get_html('<div class="a"><p>dbg</p></div>');
    $ddbg->find('p', 0);
    $ddbg->find('div p');
    $ddbg->find('p.a');
    ob_start();
    $ddbg->dump();
    ob_end_clean();
    $res['extra']['debug_calls'] = $GLOBALS['debug_object']->n;
    unset($GLOBALS['debug_object']);

    $res['ok'] = true;
} catch (Throwable $e) {
    $res['ok'] = false;
    $res['exception'] = get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine();
}
jout($res);
