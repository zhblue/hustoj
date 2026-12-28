/**
 * rank-tablesorter.js
 * 排行榜（contestrank*.php）表格排序初始化，注册罚时（punish）解析器。
 * 用法：先在模板中设置 window.OJ_RANK = {pidCnt: <题目数量>, callMetal: <是否调用 metal()>}，
 * 再引用本文件。
 */
$(document).ready(function () {
  $.tablesorter.addParser({
    id: 'punish',
    is: function (s) {
      return false;
    },
    format: function (s) {
      var v = s.toLowerCase().replace(/\:/, '').replace(/\:/, '').replace(/\(-/, '.').replace(/\)/, '');
      v = parseFloat('0' + v);
      return v > 1 ? v : v + Number.MAX_VALUE - 1;
    },
    type: 'numeric'
  });
  var cfg = window.OJ_RANK || {};
  var headers = { 4: { sorter: 'punish' } };
  var pidCnt = parseInt(cfg.pidCnt || 0, 10);
  for (var i = 0; i < pidCnt; i++) {
    headers[i + 5] = { sorter: 'punish' };
  }
  $("#rank").tablesorter({ headers: headers });
  if (cfg.callMetal && typeof window.metal === 'function') {
    window.metal();
  }
});
