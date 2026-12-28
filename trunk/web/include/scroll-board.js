/**
 * scroll-board.js
 * 滚榜页面（contestrank3.php）初始化滚动榜单（依赖 template/<模板>/scrollboard.js 中的 Board）。
 * 用法：先在模板中设置 window.OJ_SCROLLBOARD = {
 *   problemNum, gold, silver, bronze, startTime, lockTime, cid
 * }，再引用本文件。
 */
(function () {
  var cfg = window.OJ_SCROLLBOARD || {};
  var board = new Board(
    cfg.problemNum,
    new Array(cfg.gold, cfg.silver, cfg.bronze),
    StringToDate(cfg.startTime),
    StringToDate(cfg.lockTime),
    cfg.cid
  );
  window.board = board;
  board.showInitBoard();
  $('html').click(function (e) {
    board.keydown();
  });
  $('html').keydown(function (e) {
    if (e.keyCode == 13) {
      if (e.shiftKey)
        window.setInterval("board.keydown()", 3000);
      else
        board.keydown();
    }
  });
})();
