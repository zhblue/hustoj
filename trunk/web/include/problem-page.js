/*
 * 题目页初始化：题面信息加载、Markdown 渲染、示例标题标注、分屏/自动选择控件启动
 * 依赖：jQuery、marked / markdown-it（按配置）、marked-setup.js、problem-transform.js、
 *       problem-auto-select.js、problem-admin-edit.js
 * 配置：window.OJ_PROBLEM_PAGE = {
 *   id, spj, markdown, markdownEngine, sampleInputLabel, sampleOutputLabel,
 *   callTransform, autoSelectOnReady, markdownAutoSelectOnReady,
 *   markdownAutoSelectAfterParse, notesDelay, autoSelectDelay
 * }
 */
(function () {
  var cfg = window.OJ_PROBLEM_PAGE || {};
  var spj = parseInt(cfg.spj, 10) || 0;

  function applyMarkdownExtras() {
    for (let i = 1; i < 10; i++) {
      $(".language-input" + i).parent().before("<div>" + cfg.sampleInputLabel + i + ":</div>");
      $(".language-output" + i).parent().before("<div>" + cfg.sampleOutputLabel + i + ":</div>");
    }
    $(".md table tr td").css({
      "border": "1px solid grey",
      "text-align": "center",
      "width": "200px",
      "height": "30px"
    });

    $(".md table th").css({
      "border": "1px solid grey",
      "width": "200px",
      "height": "30px",
      "background-color": "#9e9e9ea1",
      "text-align": "center"
    });
  }

  $(document).ready(function () {
    $("#creator").load("problem-ajax.php?pid=" + encodeURIComponent(cfg.id), function (responseTxt, statusTxt, xhr) {
      if (statusTxt === "success") {
        //renderMathJax();
      }
      if (statusTxt === "error") {
      }
    });

    if (cfg.markdown) {
      if (window.marked && typeof marked.use === 'function') {
        marked.use({
          // 开启异步渲染
          async: true,
          pedantic: false,
          gfm: true,
          mangle: false,
          headerIds: false
        });
      }

      var afterParse = function (cur) {
        if (cfg.markdownAutoSelectAfterParse && spj > 1) {
          window.setTimeout("generateMarkdownAutoSelect();", 100);
        }
      };

      $(".md").each(function () {
        if (cfg.markdownEngine === "marked.js") {
          let htm = $(this).html();
          let cur = $(this);
          let result = marked.parse(htm);
          if (result && typeof result.then === 'function') {
            result.then(function (html) {
              cur.html(html);
              afterParse(cur);
            });
          } else {
            cur.html(result);
            afterParse(cur);
          }
        } else if (cfg.markdownEngine === "markdown-it") {
          const md = window.markdownit();
          $(this).html(md.render($(this).text()));
        }
      });

      if (cfg.notesDelay > 0) {
        setTimeout(applyMarkdownExtras, cfg.notesDelay);
      } else {
        applyMarkdownExtras();
      }
    }

    if (cfg.callTransform) {
      transform();
    }
    admin_mod();

    var startAutoSelect = function () {
      if (cfg.autoSelectOnReady) {
        generateAutoSelect();
      }
      if (cfg.markdownAutoSelectOnReady) {
        generateMarkdownAutoSelect();
      }
    };
    if (cfg.autoSelectDelay > 0) {
      window.setTimeout(startAutoSelect, cfg.autoSelectDelay);
    } else {
      startAutoSelect();
    }
  });
})();
