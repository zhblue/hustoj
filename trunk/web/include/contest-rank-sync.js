/**
 * contest-rank-sync.js
 * 榜单页（contestrank.php）：表头与数据区滚动同步、修正表头尺寸，并定时刷新页面。
 * 用法：window.OJ_CONTEST_RANK_SYNC = { cid: 123, fixHeader: true, reloadMs: 60000 };
 */
(function () {
  var cfg = window.OJ_CONTEST_RANK_SYNC || {};
  window.syncScrolls = function () {
    document.getElementById('header').scrollTop = document.getElementById('data').scrollTop;
  };
  $(document).ready(function () {
    if (cfg.fixHeader) {
      $("#data")[0].style.width = ($("#main")[0].clientWidth - 300) + "px";
      $("#tbheader")[0].style.height = ($("#main")[0].clientHeight) + "px";
      console.log("data:" + $("#data")[0].clientWidth);
      console.log("main:" + $("#main")[0].clientWidth);
    }
    if (cfg.reloadMs !== 0) {
      setTimeout(function () {
        document.location.href = '/contestrank.php?cid=' + parseInt(cfg.cid || 0, 10);
      }, cfg.reloadMs || 60000);
    }
  });
})();
