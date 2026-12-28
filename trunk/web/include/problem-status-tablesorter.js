/**
 * problem-status-tablesorter.js
 * 题目状态统计页（problemstatus.php）表格排序初始化。
 * 仅当 jQuery 与 tablesorter 插件均已加载时启用（mdui 模板只有 mdui.$，无 jQuery）。
 */
(function () {
  function init() {
    if (!window.jQuery || !window.jQuery.fn || !window.jQuery.fn.tablesorter) return;
    window.jQuery('#problemstatus').tablesorter();
  }
  if (window.jQuery) {
    window.jQuery(document).ready(init);
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
