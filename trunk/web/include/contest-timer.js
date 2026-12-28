/**
 * contest-timer.js
 * 比赛页顶部进度条（#timer-progress）按服务器时间初始化并每 5 秒刷新。
 * 用法：先在模板中设置 window.OJ_CONTEST_TIMER = {start: <开始时间戳>, total: <总时长秒>}，
 * 再引用本文件。
 */
(function () {
  var cfg = window.OJ_CONTEST_TIMER || {};
  var start = parseInt(cfg.start || 0, 10);
  var total = parseInt(cfg.total || 0, 10);

  function update() {
    $('#timer-progress').progress({
      value: Date.now() / 1000 - start,
      total: total
    });
  }

  $(function () {
    update();
    setInterval(update, 5000);
  });
})();
