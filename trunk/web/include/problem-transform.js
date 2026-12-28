/*
 * 题目页分屏提交（右侧 iframe 加载提交页，支持拖拽调整宽度）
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
    let width, width2;
    if (spj === 2) {
      width = parseInt(document.body.clientWidth * 0.3);
      width2 = parseInt(document.body.clientWidth * 0.7);
    } else {
      width = parseInt(document.body.clientWidth * 0.6);
      width2 = parseInt(document.body.clientWidth * 0.4);
    }
    let submitURL = $("#submit")[0].href;
    if (sid >= 0) {
      submitURL += "&sid=" + sid;
    }
    console.log(width);
    let main = $("#main");
    let problem = main.html();
    if (window.screen.width < 500) {
      main.parent().append("<div id='submitPage' class='container' style='opacity:0.95;z-index:2;top:49px;'></div>");
      $("#submitPage").html("<iframe id='ansFrame' src='" + submitURL + "&spa' width='100%' height='" + window.screen.height + "px' ></iframe>");
      window.setTimeout('$("#ansFrame")[0].scrollIntoView()', 1000);
    } else {
      main.removeClass("container");
      main.css("width", width2);
      main.css("margin-left", "10px");
      main.parent().append("<div id='submitPage' class='container' style='opacity:0.95;position:fixed;z-index:2;top:49px;right:-" + width2 + "px'></div>");
      $("#submitPage").html("<iframe id='ansFrame' src='" + submitURL + "&spa' width='" + width + "px' height='" + height + "px' ></iframe>");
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
          initialWidth = parseInt($("#main").css("width"));
          $(this).css("background-color", "#a5ff00");

          setIframeReadonly(true);
        }
      });

      // 拖拽过程中更新宽度
      $(document).mousemove(function (event) {
        if (isDragging) {
          let diffX = event.pageX - startX;
          let newWidth = initialWidth + diffX;
          $("#main").css("width", newWidth);
          $("#submitPage").css("right", "-" + newWidth + "px");
          $("#submitPage").find("iframe").attr("width", document.body.clientWidth - newWidth + "px");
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
