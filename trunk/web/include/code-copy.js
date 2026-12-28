/*
 * 代码块/样例区右上角“复制”按钮
 * 依赖：jQuery、Clipboard.js（clipboard.min.js）
 * 配置：window.OJ_COPY_MSG = { copy: "...", success: "...", fail: "..." }
 */
(function () {
  var msg = window.OJ_COPY_MSG || {};
  var copyLabel = msg.copy || "Copy";
  var successLabel = msg.success || "Copied";
  var failLabel = msg.fail || "Failed";
  var preIndex = 1;

  $(document).ready(function () {
    $("pre").each(function () {
      $(this).wrap("<div class='pre-wrapper'></div>");
      $(this).attr("id", "pre" + preIndex);
      $(this).before("<span class='copy' id='copyBtn" + preIndex + "'  data-clipboard-target='#pre" + preIndex + "' >" + copyLabel + "</span>");

      let clipboardin = new Clipboard("#copyBtn" + preIndex);
      clipboardin.on('success', function (e) {
        $(e.trigger).text(successLabel + "!");
        setTimeout(function () {
          $(".copy").text(copyLabel);
        }, 1500);
      });
      clipboardin.on('error', function (e) {
        $(e.trigger).text(failLabel + "!");
        setTimeout(function () {
          $(".copy").text(copyLabel);
        }, 1500);
      });

      preIndex++;
      $(this).show();
    });
  });
})();
