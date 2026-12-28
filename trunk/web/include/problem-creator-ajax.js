/**
 * problem-creator-ajax.js
 * 题目页异步加载出题人信息（#creator）。
 * 用法：先在模板中设置 window.OJ_PROBLEM_CREATOR = {id: <题目编号>}，再引用本文件。
 */
$(document).ready(function () {
  var cfg = window.OJ_PROBLEM_CREATOR || {};
  if (cfg.id === undefined) return;
  $("#creator").load("problem-ajax.php?pid=" + parseInt(cfg.id || 0, 10));
});
