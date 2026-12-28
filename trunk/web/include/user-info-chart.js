/**
 * user-info-chart.js
 * 用户信息页（userinfo.php）提交结果饼图（Chart.js）。
 * 用法：
 *   <script>
 *   window.OJ_USER_PIE_CHART = { data: [...], labels: [...] };
 *   </script>
 *   <script src="...include/user-info-chart.js"></script>
 */
(function () {
  var cfg = window.OJ_USER_PIE_CHART || {};
  $(function () {
    $('#user_card .image').dimmer({
      on: 'hover'
    });
    var pie = new Chart(document.getElementById('pie_chart').getContext('2d'), {
      aspectRatio: 1,
      type: 'pie',
      data: {
        datasets: [{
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
        }],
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
          var data = chart.data;
          var datasets = data.datasets;
          var labels = data.labels;
          if (datasets.length) {
            for (var i = 0; i < datasets[0].data.length; ++i) {
              text.push('<li style="font-size: 15px; color: #666; margin:10px 20px"><span style="width: 12px; height: 12px; display: inline-block; border-radius: 50%; margin-right: 5px; background-color: ' + datasets[0].backgroundColor[i] + '; "></span>');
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
