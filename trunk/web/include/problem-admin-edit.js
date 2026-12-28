/*
 * 题目页管理辅助：测试数据文件管理入口、双击修改题目时限/内存
 * 依赖：jQuery
 * 提供：phpfm / db_click_modify / bs3_click_modify_time / admin_mod
 */
function phpfm(pid) {
  //alert(pid);
  $.post("admin/phpfm.php", { 'frame': 3, 'pid': pid, 'pass': '' }, function (data, status) {
    if (status == "success") {
      document.location.href = "admin/phpfm.php?frame=3&pid=" + pid;
    }
  });
}

function db_click_modify() {
  let sp = $(this);
  sp.attr("title", "双击修改");
  let fd = $(this).attr("fd");
  let tb = $(this).attr("tb");
  let data_id = $(this).parent().attr(tb + '_id');
  sp.off("dblclick.ojAdmin").on("dblclick.ojAdmin", function () {
    let data = sp.text();
    sp.html("<form onsubmit='return false;'><input type=hidden name='m' value='" + tb
      + "_update_" + fd + "'><input type='hidden' name='" + tb + "_id' value='" + data_id
      + "'><input type='text' name='" + fd + "' value='" + data + "' selected='true' class='ui mini input' size=5 ></form>");
    let ipt = sp.find("input[name=" + fd + "]");
    ipt.focus();
    ipt[0].select();
    sp.find("input").change(function () {
      let newdata = sp.find("input[name=" + fd + "]").val();
      $.post("admin/ajax.php", sp.find("form").serialize()).done(function () {
        console.log("new " + fd);
        sp.html(newdata);
      });
    });
  });
}

// bs3 模板旧版时限编辑：<span fd='time_limit' pid='xx'>，提交 m=problem_update_time
function bs3_click_modify_time() {
  let sp = $(this);
  let pid = sp.attr("pid");
  sp.off("dblclick.ojAdmin").on("dblclick.ojAdmin", function () {
    let time = sp.text();
    console.log("pid:" + pid + "  time_limit:" + time);
    sp.html("<form onsubmit='return false;'><input type=hidden name='m' value='problem_update_time'><input type='hidden' name='pid' value='" + pid + "'><input type='text' name='t' value='" + time + "' selected='true' class='input-mini' size=2 ></form>");
    let ipt = sp.find("input[name=t]");
    ipt.focus();
    ipt[0].select();
    sp.find("input").change(function () {
      let newtime = sp.find("input[name=t]").val();
      $.post("admin/ajax.php", sp.find("form").serialize()).done(function () {
        console.log("new time_limit:" + time);
        sp.html(newtime);
      });
    });
  });
}

function admin_mod() {
  let fd_array = ["time_limit", "memory_limit"];
  // 新版标记：span[tb=problem][fd=time_limit|memory_limit]
  for (let fd_name of fd_array) {
    $("span[fd=" + fd_name + "][tb]").each(db_click_modify);
  }
  // bs3 旧版标记：span[fd=time_limit][pid]
  $("span[fd=time_limit][pid]").each(bs3_click_modify_time);
}
