/*
 * 题目页分屏提交（Luogu 风格布局）
 * 依赖：jQuery、全局函数 transform()
 * 配置：window.OJ_PROBLEM_TRANSFORM = { spj: <int>, sid: <int>, spa: <bool> }  // sid=-1 表示未传 sid
 */
(function () {
  var cfg = window.OJ_PROBLEM_TRANSFORM || {};
  var spj = parseInt(cfg.spj, 10) || 0;
  var sid = parseInt(cfg.sid, 10) || 0;
  var spa = !!cfg.spa;

  window.transform = function transform() {
    let height = document.body.clientHeight;
    let bodyWidth = document.body.clientWidth;
    let submitWidth = Math.min(760, Math.max(420, parseInt(bodyWidth * 0.46)));
    let mainWidth = Math.max(320, bodyWidth - submitWidth - 64);
    let submitURL = $("#submit")[0].href;
    if (sid >= 0) {
      submitURL += "&sid=" + sid;
    }
    let main = $("#main");
    if (window.screen.width < 500) {
      main.parent().append("<div id='submitPage' style='left:0;right:0;top:56px;bottom:0;z-index:1100;border-radius:0;'></div>");
      $("#submitPage").html("<iframe id='ansFrame' src='" + submitURL + "&spa' width='100%' height='100%'></iframe>");
      window.setTimeout('$("#ansFrame")[0].scrollIntoView()', 1000);
    } else {
      $("body").addClass("lg-split-view");
      main.css({ width: mainWidth + "px", "max-width": "none", "margin-left": "16px", "margin-right": "0" });
      main.parent().append("<div id='submitPage' style='position:fixed;z-index:1050;top:56px;right:0;bottom:0;width:" + submitWidth + "px;'></div>");
      $("#submitPage").html("<iframe id='ansFrame' src='" + submitURL + "&spa' width='100%' height='100%'></iframe>");
    }
    $("#submit").remove();
    if (spj > 1 && !spa) {
      if ($("#ansFrame")[0].contentWindow.$ != undefined)
        window.setTimeout('$("#ansFrame")[0].contentWindow.$("#TestRun").remove();', 1000);
    }

    // Add code to place drag button on the left side of the iframe
    $("#submitPage").prepend("<div id='dragButton'></div>");
    $(document).ready(function () {
      let isDragging = false;
      let startX = 0;
      let initialWidth = 0;

      function setIframeReadonly(readonly) {
        const iframe = $("#submitPage").find('iframe');
        if (readonly) {
          iframe.css({
            position: 'relative',
            'z-index': -999
          });
        } else {
          iframe.css({
            position: 'static',
            'z-index': 'unset'
          });
        }
      }

      // 鼠标按下时开始拖拽，颜色变为绿色
      $("#dragButton").mousedown(function (event) {
        if (event.target === this) { // Only allow dragging if the mouse button is clicked on the drag button itself
          isDragging = true;
          startX = event.pageX;
          initialWidth = parseInt($("#submitPage").css("width"));
          $(this).css("background-color", "#a5ff00");

          setIframeReadonly(true);
        }
      });

      // 拖拽过程中更新宽度
      $(document).mousemove(function (event) {
        if (isDragging) {
          let diffX = event.pageX - startX;
          let newWidth = Math.min(document.body.clientWidth - 360, Math.max(320, initialWidth - diffX));
          $("#submitPage").css("width", newWidth + "px");
          $("#main").css("width", Math.max(320, document.body.clientWidth - newWidth - 64) + "px");
        }
      });

      // 鼠标释放时停止拖拽，恢复原始颜色
      $(document).mouseup(function () {
        if (isDragging) {
          $("#dragButton").css("background-color", "gray");
        }
        isDragging = false;

        setIframeReadonly(false);
      });

      // 鼠标移开页面或失焦时停止拖拽，恢复原始颜色
      $(document).mouseleave(function () {
        if (isDragging) {
          $("#dragButton").css("background-color", "gray");
        }
        isDragging = false;

        setIframeReadonly(false);
      });

      $(window).blur(function () {
        if (isDragging) {
          $("#dragButton").css("background-color", "gray");
        }
        isDragging = false;
        setIframeReadonly(false);
      });
    });
  };
})();
