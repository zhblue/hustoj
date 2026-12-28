/**
 * user-problem-labels.js
 * 用户主页「通过的题目 / 未通过的题目」列表输出。
 * 用法：模板先设置 window.OJ_PROBLEM_LABELS = {fancy: true|false}，
 * 再引入本文件，随后由内联 PHP 输出 p(id, count) / ptot(len) 调用。
 * 配置项：
 *   fancy   - true 时按通过状态显示绿/红标签，false 时仅显示普通标签
 *   mode    - "append" 时追加到 #submission（mdui 样式）；"plain" 时为 bs3/sweet 旧版纯链接格式
 *   user    - mode 为 append / plain 时用于拼 status.php?user_id= 链接
 */
(function () {
  window.p = function (id, c) {
    var cfg = window.OJ_PROBLEM_LABELS || {};
    if (cfg.mode === 'append') {
      $('#submission').append('<a href="problem.php?id=' + id + '">' + id + '</a>&nbsp;<sup>(<a href="status.php?user_id=' + (cfg.user || '') + '&problem_id=' + id + '">' + c + '</a>)</sup>');
      return;
    }
    if (cfg.mode === 'plain') {
      document.write("<a href=problem.php?id=" + id + ">" + id + " </a>(<a href='status.php?user_id=" + (cfg.user || '') + "&problem_id=" + id + "'>" + c + "</a>)");
      return;
    }
    if (cfg.fancy) {
      var cls = c > 0 ? "ui green basic label" : "ui red basic label";
      var title = c > 0 ? "U've Passed!" : "U've Not Passed Yet!";
      document.write("<a title=\"" + title + "\" href=problem.php?id=" + id + " class=\"" + cls + "\" id=\"show-problem-id\">" + id + " </a>");
    } else {
      document.write("<a href=problem.php?id=" + id + " class=\"ui basic label\" id=\"show-problem-id\">" + id + " </a>");
    }
  };

  window.ptot = function (len) {
    document.write("<div style='text-align:right;margin-bottom:10px'><div class='ui green small horizontal statistic'><div class='value'>" + len + "</div><div class='label'>AC</div></div></div>");
  };
})();
