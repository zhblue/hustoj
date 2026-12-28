/**
 * balloon-color.js
 * 在气球发放页面按用户高亮对应单元格。
 * 用法：
 *   <script>window.OJ_BALLOON = {user: "...", color: "..."};</script>
 *   <script src="...include/balloon-color.js"></script>
 */
$(function () {
  var cfg = window.OJ_BALLOON;
  if (!cfg) return;
  $("td:contains(" + cfg.user + ")").css("background-color", cfg.color);
});
