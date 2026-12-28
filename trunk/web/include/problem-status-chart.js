/**
 * problem-status-chart.js
 * 题目状态页（problemstatus.php）各结果占比饼图（Chart.js）。
 * 用法：
 *   <script>
 *   window.OJ_PROBLEM_STATUS_CHART = {
 *     data: [...],
 *     labels: [...],
 *     legendTexts: ["提交记录: 123", "用户 (提交): 45", "用户 (通过): 6"]
 *   };
 *   </script>
 *   <script src="...include/problem-status-chart.js"></script>
 */
(function () {
  var cfg = window.OJ_PROBLEM_STATUS_CHART || {};
  $(function () {
    $('#user_card .image').dimmer({
      on: 'hover'
    });
    var legendTexts = cfg.legendTexts || ['', '', ''];
    var pie = new Chart(document.getElementById('pie_chart').getContext('2d'), {
      aspectRatio: 1,
      type: 'pie',
      data: {
        datasets: [
          {
            data: cfg.data || [],
            backgroundColor: [
              "#32CD32",
              "#FA8072",
              "#DC143C",
              "#FF9912",
              "#8A2BE2",
              "#4169E1",
              "#DB7093",
              "#082E54",
              "#FFFF00"
            ]
          }
        ],
        labels: cfg.labels || []
      },
      options: {
        responsive: true,
        legend: {
          display: false
        },
        legendCallback: function (chart) {
          var text = [];
          text.push('<ul style="list-style: none; padding-left: 20px; margin-top: 0; " class="' + chart.id + '-legend">');
          text.push('<li style="font-size: 12px; width: 50%; display: inline-block; color: #666; "><span style="width: 10px; height: 10px; display: inline-block; border-radius: 50%; margin-right: 5px; background-color: #32CD32 ; "></span>');
          text.push(legendTexts[0]);
          text.push('</li>');
          text.push('<li style="font-size: 12px; width: 50%; display: inline-block; color: #666; "><span style="width: 10px; height: 10px; display: inline-block; border-radius: 50%; margin-right: 5px; background-color: #32CD32 ; "></span>');
          text.push(legendTexts[1]);
          text.push('</li>');
          text.push('<li style="font-size: 12px; width: 50%; display: inline-block; color: #666; "><span style="width: 10px; height: 10px; display: inline-block; border-radius: 50%; margin-right: 5px; background-color: #32CD32 ; "></span>');
          text.push(legendTexts[2]);
          text.push('</li>');
          text.push('</ul>');

          text.push('<ul style="list-style: none; padding-left: 20px; margin-top: 0; " class="' + chart.id + '-legend">');
          var data = chart.data;
          var datasets = data.datasets;
          var labels = data.labels;
          if (datasets.length) {
            for (var i = 0; i < datasets[0].data.length; ++i) {
              text.push('<li style="font-size: 12px; width: 50%; display: inline-block; color: #666; "><span style="width: 10px; height: 10px; display: inline-block; border-radius: 50%; margin-right: 5px; background-color: ' + datasets[0].backgroundColor[i] + '; "></span>');
              if (labels[i]) {
                text.push(labels[i]);
                text.push(' : ' + datasets[0].data[i]);
              }
              text.push('</li>');
            }
          }
          text.push('</ul>');
          return text.join('');
        }
      }
    });
    document.getElementById('pie_chart_legend').innerHTML = pie.generateLegend();
  });
})();
