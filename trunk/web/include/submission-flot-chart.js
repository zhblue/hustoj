/**
 * submission-flot-chart.js
 * 旧版首页 / 用户信息页 / 比赛统计页的提交与通过数折线柱状图（jQuery Flot）。
 * 用法：先在模板中设置 window.OJ_SUBMISSION_FLOT = {
 *   total: [[时间戳, 提交数], ...], ac: [[时间戳, 通过数], ...],
 *   labelSubmit: "提交", labelAc: "通过"
 * }，再引用本文件。
 */
(function () {
  var cfg = window.OJ_SUBMISSION_FLOT || {};
  $(function () {
    $.plot($("#submission"), [
      { label: cfg.labelSubmit || "", data: cfg.total || [], lines: { show: true } },
      { label: cfg.labelAc || "", data: cfg.ac || [], bars: { show: true } }
    ], {
      xaxis: {
        mode: "time"
      },
      grid: {
        backgroundColor: { colors: ["#fff", "#333"] }
      }
    });
  });
})();
