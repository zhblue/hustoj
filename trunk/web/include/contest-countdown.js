/**
 * contest-countdown.js
 * 比赛页个人剩余时间倒计时（更新 #time_left）。
 * 用法（在模板中先用 PHP 输出配置）：
 *   window.OJ_CONTEST_COUNTDOWN = {timeLeft: <秒数>, msgLeft: "剩余", msgMinutes: "分", msgSeconds: "秒"};
 * 然后以 <script> 引用本文件。
 */
(function () {
  var cfg = window.OJ_CONTEST_COUNTDOWN || {};
  if (cfg.timeLeft === undefined || cfg.timeLeft === null) return;
  var timeLeft = parseInt(cfg.timeLeft, 10) || 0;

  function count_down() {
    timeLeft--;
    if (timeLeft > 0) {
      var notice = (cfg.msgLeft || '') + ':' + Math.floor(timeLeft / 60) +
        (cfg.msgMinutes || '') + (timeLeft % 60) + (cfg.msgSeconds || '');
      $("#time_left").html(notice);
    }
  }
  setInterval(count_down, 1000);
})();
