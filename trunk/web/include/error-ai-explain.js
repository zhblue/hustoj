/**
 * error-ai-explain.js
 * 编译/运行错误解释与 AI 答疑（ceinfo.php / reinfo.php）：
 * 提供 explain()、ai_explain()、fill_data()、pull_result() 全局函数。
 * 依赖：window.pats / window.exps（由 compile-error-patterns.js 或
 *       runtime-error-patterns.js 提供）、jQuery、marked（按需）、MathJax（按需）。
 * 配置：window.OJ_ERROR_EXPLAIN = {
 *   mode: "compile" | "runtime",
 *   languageExt: "cc",          // compile 模式：用于高亮出错行
 *   aiApiUrl: "aiapi/...",      // AI 接口地址（空字符串表示禁用）
 *   sid: <提交编号>,
 *   isAC: false,                // runtime 模式
 *   coin: 0,                    // runtime 模式
 *   showAiButton: false,        // runtime 模式：是否显示“AI 答疑”按钮
 *   aiEnabled: false,           // runtime 模式：AI 接口是否可用
 *   msgAiButton: "...",         // runtime 模式：按钮文案
 *   aiButtonClass: "ui button primary", // runtime 模式：按钮样式类
 *   autoCallExplain: true,      // runtime 模式：加载后立即执行 explain()
 *   mathjax: false,             // fill_data 后用 MathJax 排版
 *   katex: false                // fill_data 后用 KaTeX (auto-render) 排版
 * }
 */
(function () {
  var cfg = window.OJ_ERROR_EXPLAIN || {};
  var mode = cfg.mode || 'runtime';
  var aiApiUrl = cfg.aiApiUrl || '';
  var sid = parseInt(cfg.sid || 0, 10);

  // 弯引号归一化：gcc 报错使用 U+2018/U+2019，而模式里可能写成直引号或 \u2018 转义
  function nq(s) {
    return String(s)
      .replace(/\\u2018/g, "'").replace(/\\u2019/g, "'")
      .replace(/\u2018/g, "'").replace(/\u2019/g, "'");
  }

  // HTML 转义：匹配结果来自学生提交的源码，不能直接拼进 innerHTML
  function hesc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  var RX = null;

  function build_rx() {
    if (RX) return;
    RX = [];
    for (var i = 0; i < pats.length; i++) {
      try {
        RX[i] = new RegExp(nq(pats[i].source));
      } catch (e) {
        RX[i] = null;
      }
    }
  }

  function renderMathJaxIfNeeded() {
    if (cfg.katex && typeof renderMathInElement === 'function') {
      try {
        renderMathInElement(document.getElementById('errexp'), window.katex_options || {});
      } catch (e) {
        console.error('KaTeX render error:', e);
      }
      return;
    }
    if (!cfg.mathjax) return;
    console.log("Mathjax");
    setTimeout(function () {
      if (typeof renderMathJax === 'function') renderMathJax();
    }, 200);
    var target = document.getElementById('errexp');
    if (window.MathJax && typeof MathJax.typesetPromise === 'function' && target) {
      MathJax.typesetPromise([target]).then(function () {
        console.log('局部渲染完成！');
      }).catch(function (err) {
        console.log('渲染出错:', err);
      });
    }
  }

  function fill_data(data) {
    // AI 回答会整体替换 #errexp, 先把按钮摘出来, 渲染完再放回去,
    // 否则 pull_result 里的 $('#ai_bt') 会落空(syzoj 原版即如此)。
    var bt = document.getElementById('ai_bt');
    var btHtml = bt ? bt.outerHTML : '';
    $("#errexp").html(data);
    if (window.marked && typeof marked.parse === 'function') {
      $("#errexp").html(marked.parse($("#errexp").text()));
    }
    if (btHtml) $("#errexp").append(btHtml);
    renderMathJaxIfNeeded();
    $('#ai_bt').prop('disabled', false);
    $('#ai_bt').val("再来一次");
  }

  function pull_result(id) {
    console.log(id);
    $.ajax({
      url: '../aiapi/ajax.php',
      type: 'GET',
      data: { id: id },
      success: function (data) {
        if (data == 'waiting') {
          window.setTimeout('pull_result(' + id + ')', 2000);
        } else {
          fill_data(data);
        }
      },
      error: function () {
        $('#ai_bt').val('获取数据失败');
        $('#ai_bt').prop('disabled', false);
      }
    });
  }

  function ai_explain() {
    if (!cfg.aiEnabled || !aiApiUrl) return;
    var expmsg = document.getElementById("errexp").innerHTML;
    expmsg += "AI 答疑 ...<img src='image/loader.gif'>";
    $("#errexp").html(expmsg);
    $.ajax({
      url: aiApiUrl + '?sid=' + sid,
      type: 'GET',
      success: function (data) {
        if (parseInt(data) > 0)
          window.setTimeout('pull_result(' + data + ')', 2000);
        else
          fill_data(data);
      },
      error: function () {
        console.log('获取数据失败');
      }
    });
  }

  function explain() {
    build_rx();
    var errmsg = $("#errtxt").text();
    var normmsg = nq(errmsg);
    var expmsg = "", seen = {};
    for (var i = 0; i < RX.length; i++) {
      if (!RX[i]) continue;
      var ret = RX[i].exec(normmsg);
      if (!ret) continue;
      var exp = exps[i] || "";
      if (mode === 'compile') {
        if (seen[exp]) continue;   // 同一条解释只显示一次
        seen[exp] = 1;
        expmsg += "<code>" + hesc(ret[0]) + "</code> " + hesc(exp) + "<br>";
      } else {
        expmsg += "<code>" + hesc(ret[0]) + "</code> : " + hesc(exp) + "<br><hr />";
      }
    }

    if (mode === 'compile') {
      document.getElementById("errexp").innerHTML = expmsg;
      if (cfg.languageExt) {
        var resultVariable = errmsg;
        var errorLines = [];
        var regex = new RegExp("(\\w+\\.(?:" + cfg.languageExt + ")):(\\d+):\\d+:", "g");
        var match;
        while ((match = regex.exec(resultVariable)) !== null) {
          var lineNumber = parseInt(match[2], 10);
          errorLines.push(lineNumber);
        }
        errorLines.forEach(function (line) {
          console.log("line" + line);
          $("div .number" + line).addClass("highlighted");
        });
      }
      if (aiApiUrl) {
        expmsg += "AI 答疑 ...<img src='image/loader.gif'>";
        $("#errexp").html(expmsg);
        $.ajax({
          url: aiApiUrl + '?sid=' + sid,
          type: 'GET',
          success: function (data) {
            if (parseInt(data) > 0)
              window.setTimeout('pull_result(' + data + ')', 2000);
            else
              fill_data(data);
          },
          error: function () {
            console.log('获取数据失败');
          }
        });
      }
    } else {
      if (cfg.showAiButton) {
        expmsg += "<input type=button id='ai_bt' class='" + hesc(cfg.aiButtonClass || 'ui button primary') +
          "' onclick='ai_explain()' value='" + hesc(cfg.msgAiButton || '') + "'>";
      }
      document.getElementById("errexp").innerHTML = expmsg;
    }
  }

  window.fill_data = fill_data;
  window.pull_result = pull_result;
  window.explain = explain;
  window.ai_explain = ai_explain;

  if (cfg.autoCallExplain) {
    explain();
  }
})();
