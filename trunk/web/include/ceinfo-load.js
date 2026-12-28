/**
 * ceinfo-load.js
 * 编译信息页：加载源代码到 #source 并执行语法高亮与错误解释。
 * 配置：window.OJ_CEINFO = {
 *   id: 123,
 *   highlighter: "syntaxhighlighter" | "hljs"  // 默认 syntaxhighlighter；hljs 用于 mdui 模板
 * };
 */
$(document).ready(function () {
  var cfg = window.OJ_CEINFO || {};
  $("#source").load("showsource2.php?id=" + parseInt(cfg.id || 0, 10), function (response, status, xhr) {
    if (status == "success") {
      if (cfg.highlighter === 'hljs') {
        if (typeof explain === 'function') explain();
        var code = document.getElementById('source-code');
        if (code && window.hljs && typeof hljs.highlightBlock === 'function') hljs.highlightBlock(code);
        return;
      }
      SyntaxHighlighter.config.bloggerMode = false;
      SyntaxHighlighter.config.clipboardSwf = window.OJ_HIGHLIGHT_SWF || 'highlight/scripts/clipboard.swf';
      SyntaxHighlighter.highlight();
      if (typeof explain === 'function') explain();
    }
  });
});
