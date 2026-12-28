/*
 * problem-phpfm.js
 * 题目页“测试数据”文件管理器入口：phpfm(pid)
 * 依赖：jQuery
 * 配置：window.OJ_PHPFM_CFG = { dialog: <bool>, csrf: "<csrf token>" }
 *   dialog=true 时在当前页弹窗（#testdata-iframe + testdata_dialog）打开文件管理器；
 *   否则提交后跳转到 admin/phpfm.php。
 */
function phpfm(pid) {
  var cfg = window.OJ_PHPFM_CFG || {};
  if (cfg.dialog) {
    $.ajax({
      async: false,
      url: "admin/phpfm.php",
      data: {
        'frame': 3,
        'pid': pid,
        'pass': '',
        'csrf': cfg.csrf || ''
      },
      success: function (data) {
        $('#testdata-iframe').attr("src", "admin/phpfm.php?frame=3&pid=" + pid);
        if (window.testdata_dialog && typeof testdata_dialog.open === 'function') {
          testdata_dialog.open();
        }
      }
    });
    return;
  }
  $.post("admin/phpfm.php", {
    'frame': 3,
    'pid': pid,
    'pass': ''
  }, function (data, status) {
    if (status == "success") {
      document.location.href = "admin/phpfm.php?frame=3&pid=" + pid;
    }
  });
}
