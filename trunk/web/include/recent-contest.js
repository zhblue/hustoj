/**
 * recent-contest.js
 * 近期比赛列表（recent-contest.php）：从 algcontest.rainng.com 拉取比赛信息并渲染表格。
 * 使用原生 fetch/DOM 实现，不依赖 jQuery（mdui / bshark 等模板页面未加载 jQuery）。
 * 可选配置：window.OJ_RECENT_CONTEST = { layui: true }  // 渲染完成后按行数初始化 layui table
 */
(function () {
  var cfg = window.OJ_RECENT_CONTEST || {};
  var contestList = document.getElementById("contest-list");
  if (!contestList || typeof fetch !== "function") return;
  fetch("https://algcontest.rainng.com/contests.json")
    .then(function (r) { return r.json(); })
    .then(function (response) {
      if (!Array.isArray(response)) return;
      response.forEach(function (val) {
        contestList.insertAdjacentHTML(
          "beforeend",
          "<tr><td class='column-1'>" + val.oj + "</td>" +
          "<td class='column-2'><a target='_blank' href='" + val.link + "'>" + val.name + "</a></td>" +
          "<td class='column-3'>" + val.start_time + "</td>" +
          "<td class='column-4'>" + val.week + "</td>" +
          "<td class='column-5'>" + val.access + "</td></tr>"
        );
      });
      if (cfg.layui && window.layui) {
        layui.use('table', function () {
          layui.table.init('demo', {
            limit: response.length
          });
        });
      }
    })
    .catch(function () {});
})();
