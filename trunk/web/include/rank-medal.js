/**
 * rank-medal.js
 * 排行榜（contestrank-team.php 等）奖牌颜色标记，提供 getTotal/metal 全局函数。
 * 用法：先在模板中设置
 *   window.OJ_RANK_MEDAL = {
 *     teamTotal: <有效参赛队数，0 表示按榜单计算>,
 *     classes: {top, second, third, rest},   // 各档奖牌单元格样式类（可选）
 *     fixHeader: <bool>                      // 固定表头：把前 5 列移入 #tbheader
 *   }
 * 再引用本文件。
 */
(function () {
  var cfg = window.OJ_RANK_MEDAL || {};
  var classes = cfg.classes || {};
  var clsTop = classes.top || "badge btn-warning";
  var clsSecond = classes.second || "badge";
  var clsThird = classes.third || "badge btn-danger";
  var clsRest = classes.rest || "badge badge-info";

  function getTotal(rows) {
    var total = 0;
    for (var i = 0; i < rows.length && total == 0; i++) {
      try {
        total = parseInt(rows[rows.length - i].cells[0].innerHTML);
        if (isNaN(total)) total = 0;
      } catch (e) {
      }
    }
    return total;
  }

  function metal() {
    var tb = window.document.getElementById('rank');
    var rows = tb.rows;
    var header = "";
    try {
      var teamTotal = parseInt(cfg.teamTotal || 0, 10);
      var total = teamTotal != 0 ? teamTotal : getTotal(rows);
      for (var i = 1; i < rows.length; i++) {
        var cell = rows[i].cells[0];
        var acc = rows[i].cells[3];
        var ac = parseInt(acc.innerText);
        if (isNaN(ac)) ac = parseInt(acc.textContent);
        if (cell.innerHTML != "*" && ac > 0) {
          var r = parseInt(cell.innerHTML);
          if (r == 1) {
            cell.innerHTML = "Winner";
            cell.className = clsTop;
          }
          if (r > 1 && r <= total * .05 + 1)
            cell.className = clsTop;
          if (r > total * .05 + 1 && r <= total * .20 + 1)
            cell.className = clsSecond;
          if (r > total * .20 + 1 && r <= total * .45 + 1)
            cell.className = clsThird;
          if (r > total * .45 + 1 && ac > 0)
            cell.className = clsRest;
        }
      }
      if (cfg.fixHeader) {
        for (var k = 0; k < rows.length; k++) {
          header += "<tr style='height:23px'>";
          for (var j = 0; j < 5; j++) {
            header += rows[k].cells[j].outerHTML;
            rows[k].cells[j].hidden = true;
            rows[k].cells[j].innerHTML = "";
          }
          header += "</tr>";
        }
        $("#tbheader").append("<table class=oddrow >" + header + "</table>");
      }
    } catch (e) {
    }
  }

  window.getTotal = getTotal;
  window.metal = metal;
})();
