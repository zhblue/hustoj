/**
 * weekly-submission-chart.js
 * 首页近 7 天提交 / 通过数柱状图（Chart.js 2.x，画布 #myChart）。
 * 用法：先在模板中设置 window.OJ_WEEKLY_CHART = {
 *   labels: ["2026-01-01", ...],   // 近 7 天日期（由旧到新）
 *   submit: [12, 30, ...],         // 每天提交数
 *   ac: [5, 10, ...],              // 每天通过数
 *   labelSubmit: "提交", labelAc: "正确",
 *   submitColor: "#2185d0", acColor: "#4caf50"
 * }，再引用本文件。
 */
(function () {
  var cfg = window.OJ_WEEKLY_CHART || {};
  var ctx = document.getElementById("myChart").getContext('2d');
  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: cfg.labels || [],
      datasets: [{
        label: cfg.labelSubmit || '提交',
        data: cfg.submit || [],
        backgroundColor: cfg.submitColor || '#2185d0',
        borderColor: cfg.submitColor || '#2185d0',
        borderWidth: 1
      }, {
        label: cfg.labelAc || '正确',
        data: cfg.ac || [],
        backgroundColor: cfg.acColor || '#4caf50',
        borderColor: cfg.acColor || '#4caf50',
        borderWidth: 1
      }]
    },
    options: {
      scales: {
        yAxes: [{
          ticks: {
            beginAtZero: true
          }
        }]
      }
    }
  });
})();
