/**
 * mathjax-config.js
 * 统一配置 MathJax（需在加载 tex-chtml.js 之前引入）。
 * 用法：
 *   <script>window.OJ_MATHJAX = {typeset: true, extended: true};</script>
 *   <script src="...include/mathjax-config.js"></script>
 * 配置项：
 *   typeset  - true/false 时生成 startup.typeset，不设置则省略 startup
 *   extended - true 时额外支持 \[ \] 行间公式
 */
(function () {
  var cfg = window.OJ_MATHJAX || {};
  var inlineMath = cfg.extended
    ? [['$', '$'], ['\\(', '\\)'], ['\\[', '\\]']]
    : [['$', '$'], ['\\(', '\\)']];
  var mj = { tex: { inlineMath: inlineMath } };
  if (cfg.typeset === true || cfg.typeset === false) {
    mj.startup = { typeset: cfg.typeset };
  }
  window.MathJax = mj;
})();
