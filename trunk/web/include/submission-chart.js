/**
 * submission-chart.js
 * 首页 / 比赛统计页的提交与通过数柱状图（echarts）。
 * 用法：先在模板中设置 window.OJ_SUBMISSION_CHART = {
 *   x: <横轴题目列表>, total: <提交数>, ac: <通过数>, labelSubmit: "提交", labelAc: "通过",
 *   colors: ["#3498db", "#52c41a"]   // 可选：提交/通过柱颜色
 * }，再引用本文件。
 */
(function () {
  var cfg = window.OJ_SUBMISSION_CHART || {};
  $(function () {
    var submitName = cfg.labelSubmit || '';
    var acName = cfg.labelAc || '';
    var colors = cfg.colors || [];
    var sub_echarts = echarts.init($("#submission")[0]);
    var submitSeries = {
      name: submitName,
      type: 'bar',
      data: cfg.total || []
    };
    var acSeries = {
      name: acName,
      type: 'bar',
      data: cfg.ac || []
    };
    if (colors[0]) submitSeries.itemStyle = { color: colors[0] };
    if (colors[1]) acSeries.itemStyle = { color: colors[1] };
    var option = {
      tooltip: {
        trigger: 'axis',
        formatter: '{b0}({a0}): {c0}<br />{b1}({a1}): {c1}'
      },
      legend: {
        data: [submitName, acName]
      },
      xAxis: {
        data: cfg.x || [],
        inverse: true
      },
      yAxis: [
        {
          type: 'value',
          name: submitName
        }
      ],
      series: [submitSeries, acSeries]
    };
    sub_echarts.setOption(option);
  });
})();
