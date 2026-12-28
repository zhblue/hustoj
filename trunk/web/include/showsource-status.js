/**
 * showsource-status.js
 * 源码页判题状态实时刷新：轮询 status-ajax.php 更新 #status_show / #stime / #smemory。
 * 用法：先在模板中设置 window.OJ_SHOWSOURCE_STATUS = {
 *   result: ["Waiting", ...], color: ["gray", ...],
 *   freshRes: <当前结果编号>, isLook: 1|0, solutionId: <提交编号>
 * }，再引用本文件。
 */
(function () {
  var cfg = window.OJ_SHOWSOURCE_STATUS || {};
  var judge_result = cfg.result || [];
  var color = cfg.color || [];
  var fresh_res = cfg.freshRes;
  var is_look = cfg.isLook === undefined ? 1 : cfg.isLook;
  var solutionId = cfg.solutionId;
  window.stime = window.stime || '';
  window.smemory = window.smemory || '';

  function showResult(cls) {
    var statusEl = document.getElementById("status_show");
    var timeEl = document.getElementById("stime");
    var memEl = document.getElementById("smemory");
    if (is_look == 1) {
      if (statusEl) {
        statusEl.innerHTML = judge_result[fresh_res];
        statusEl.className = cls;
      }
      if (timeEl) timeEl.innerHTML = window.stime + '';
      if (memEl) memEl.innerHTML = window.smemory + '';
    } else {
      if (statusEl) {
        statusEl.innerHTML = "----";
        statusEl.className = cls;
      }
      if (timeEl) timeEl.innerHTML = "----";
      if (memEl) memEl.innerHTML = "----";
    }
  }

  showResult(is_look == 1 ? "badge badge-" + color[fresh_res] : "badge badge-secondary");

  var out = setInterval(getData, 500);
  function getData() {
    if (fresh_res >= 4) window.clearInterval(out);
    $.ajax({
      type: "GET",
      url: "status-ajax.php",
      data: "solution_id=" + solutionId,
      success: function (msg) {
        fresh_res = msg.split(",")[0];
        window.stime = msg.split(",")[2];
        window.smemory = msg.split(",")[1];
        showResult(is_look == 1 ? "ui label " + color[fresh_res] : "ui label");
      }
    });
  }
  window.getData = getData;
})();
