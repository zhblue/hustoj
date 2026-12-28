/**
 * user-calendar-chart.js
 * 用户信息页（userinfo.php）年度提交热力图（echarts calendar）。
 * 用法：先在模板中设置 window.OJ_USER_CALENDAR_CHART = {
 *   data: <[日期, 次数] 数组>, maxCount: <最大次数>, startDate: "YYYY-MM-DD", endDate: "YYYY-MM-DD"
 * }，再引用本文件。
 */
(function () {
  var cfg = window.OJ_USER_CALENDAR_CHART || {};
  var chartDom = document.getElementById('sub_date_chart');
  var myChart = echarts.init(chartDom);
  var option = {
    title: {
      top: 30,
      left: 'center'
    },
    tooltip: {
      formatter: function (params) {
        return params.value[0] + '<br>提交数：' + params.value[1];
      }
    },
    visualMap: {
      min: 0,
      max: cfg.maxCount || 0,
      show: false,
      type: 'piecewise',
      orient: 'horizontal',
      left: 'center',
      top: 10,
      inRange: {
        color: ['#80d596', '#156344']
      }
    },
    calendar: {
      top: 30,
      left: 40,
      right: 30,
      cellSize: [20, 20],
      range: [cfg.startDate || '', cfg.endDate || ''],
      itemStyle: {
        borderWidth: 0.5
      },
      lineStyle: {
        color: '#D10E00',
        width: 1,
        opacity: 1
      },
      yearLabel: {
        show: false
      },
      dayLabel: {
        firstDay: 1,
        nameMap: 'cn',
        margin: '8px'
      },
      monthLabel: {
        nameMap: 'cn',
        margin: 15,
        fontSize: 14,
        color: 'gray'
      },
      splitLine: {
        show: false
      }
    },
    series: {
      name: '提交次数',
      type: 'heatmap',
      coordinateSystem: 'calendar',
      data: cfg.data || []
    }
  };
  option && myChart.setOption(option);
})();
