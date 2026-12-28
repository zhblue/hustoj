/*
 * 班级统计表格：行列转置、排序初始化与缩放辅助
 * 依赖：jQuery、include/sortTable.js
 */
function setScale(scale) {
  $(".label.mini").css("transform", `scale(${scale})`);
}

$(document).ready(function () {
  var isTotalPage = window.location.pathname.indexOf("group_total") !== -1;

  $('#swapButton').click(function () {
    var originalTable = $('#statistics');
    var newTable;
    if (isTotalPage) {
      newTable = $('<table class="ui table striped"></table>');
    } else {
      newTable = $('<table id="statistics"></table>');
      if (originalTable.attr('class')) {
        newTable.attr('class', originalTable.attr('class'));
      }
    }

    // Get all rows from the original table
    var rows = originalTable.find('tr');
    var row_count = rows.length;
    var col_count = $(rows[0]).find("th,td").length;
    console.log("row_count:" + row_count);
    console.log("col_count:" + col_count);
    // Create a new row for each column
    for (let i = 0; i < col_count; i++) {
      var newRow = $('<tr></tr>');
      for (let index = 0; index < row_count; index++) {
        // Create a new cell and add it to the new row
        let cols = $(rows[index]).find('th,td');
        let html = $(cols[i]).html();
        var newCell = $('<td></td>').html(html);
        newRow.append(newCell);
      }
      newTable.append(newRow);
    }
    originalTable.replaceWith(newTable);
  });

  console.log("sort");
  sortTable('statistics', 2, 'int');
  sortTable('statistics', 2, 'int');

  if (isTotalPage) {
    $('#main').removeClass("container");
    $('#statistics').parent().css("overflow-x", "scroll");
  } else {
    $('#swapButton').click();
    $('#swapButton').click();
  }
});
