/**
 * printer-view.js
 * 打印队列页语法高亮入口 draw()。
 * 配置：window.OJ_HIGHLIGHT_SWF = "highlight/scripts/clipboard.swf";
 */
function draw() {
  SyntaxHighlighter.config.bloggerMode = false;
  SyntaxHighlighter.config.clipboardSwf = window.OJ_HIGHLIGHT_SWF || 'highlight/scripts/clipboard.swf';
  SyntaxHighlighter.highlight();
}
