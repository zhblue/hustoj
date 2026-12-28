/**
 * user-result-pie-chart.js
 * 用户主页判题结果占比饼图（Chart.js 2.x，画布 #myChart）。
 * 用法：先在模板中设置 window.OJ_USER_RESULT_PIE = {
 *   labels: ["AC", "WA", ...], data: [10, 2, ...],
 *   colors: ["#4ACF50", ...]   // 可选
 * }，再引用本文件。
 */
(function () {
  var cfg = window.OJ_USER_RESULT_PIE || {};
  var ctx = document.getElementById("myChart").getContext('2d');
  new Chart(ctx, {
    type: 'pie',
    data: {
      labels: cfg.labels || [],
      datasets: [{
        label: '# of Votes',
        data: cfg.data || [],
        backgroundColor: cfg.colors || [
          '#4ACF50',
          '#DB2828',
          '#9966FF',
          '#FFCD56',
          '#FF9F40',
          '#36A3EB',
          '#C9CBCF'
        ]
      }]
    },
    options: {
      responsive: true
    }
  });
})();
