/**
 * markdown-render.js
 * 通用 Markdown 渲染脚本（viewnews / discuss / contest / skeleton / reinfo 等使用）。
 * 需先加载 marked（及按需加载 marked-highlight / highlight.js）。
 * 用法：
 *   <script>
 *   window.OJ_MARKDOWN = {
 *     selector: ".md",                 // 要渲染的元素选择器
 *     useText: false,                  // true 用 text() 作为源；false 用 html()
 *     async: true,                     // marked.use 的 async 配置
 *     sampleInputLabel: "...",         // ```inputN 示例标题前缀（可选）
 *     sampleOutputLabel: "...",        // ```outputN 示例标题前缀（可选）
 *     sampleNotes: true,               // 是否添加示例标题
 *     tableStyle: "md",                // "md" | "errtxt" | "none"
 *     translateErrorTable: false,      // reinfo：翻译 #errtxt 表头
 *     messages: {expected, yours, filename, size, result, memory, time},
 *     download: {enabled: false, sid: 0, coin: 0, firstWaOnly: false},
 *     togglePanels: false              // viewnews：点击 .panel-title 折叠
 *   };
 *   </script>
 *   <script src="...include/markdown-render.js"></script>
 */
(function () {
  var cfg = window.OJ_MARKDOWN || {};
  var selector = cfg.selector || '.md';
  var useText = !!cfg.useText;
  var tableStyle = cfg.tableStyle || 'md';

  $(document).ready(function () {
    if (window.marked && typeof marked.use === 'function') {
      marked.use({
        async: cfg.async !== false,
        pedantic: false,
        gfm: true,
        mangle: false,
        headerIds: false
      });
    }

    $(selector).each(function () {
      if (!window.marked) return;
      var src = useText ? $(this).text() : $(this).html();
      var result = marked.parse(src);
      if (result && typeof result.then === 'function') {
        var $el = $(this);
        result.then(function (html) { $el.html(html); });
      } else {
        $(this).html(result);
      }
    });

    if (cfg.sampleNotes !== false && (cfg.sampleInputLabel || cfg.sampleOutputLabel)) {
      for (let i = 1; i < 10; i++) {
        $(".language-input" + i).parent().before("<div>" + (cfg.sampleInputLabel || '') + i + ":</div>");
        $(".language-output" + i).parent().before("<div>" + (cfg.sampleOutputLabel || '') + i + ":</div>");
      }
    }

    if (tableStyle === 'md') {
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
    } else if (tableStyle === 'errtxt') {
      $("#errtxt table").addClass("ui mini-table cell striped");
      $("#errtxt table tr:odd td").css({
        "border": "1px solid grey",
        "width": "200px",
        "background-color": "#8521d022",
        "height": "30px"
      });
      $("#errtxt table tr:even td").css({
        "border": "1px solid grey",
        "width": "200px",
        "background-color": "#2185d022",
        "height": "30px"
      });
      $("#errtxt table th").css({
        "border": "1px solid grey",
        "width": "200px",
        "height": "30px",
        "background-color": "#2185d088",
        "text-align": "center"
      });
    }

    if (cfg.translateErrorTable && cfg.messages) {
      var m = cfg.messages;
      $("th").each(function () {
        var html = $(this).html();
        html = html.replace("Expected", m.expected);
        html = html.replace("Yours", m.yours);
        html = html.replace("filename", m.filename);
        html = html.replace("size", m.size);
        html = html.replace("result", m.result);
        html = html.replace("memory", m.memory);
        html = html.replace("time", m.time);
        $(this).html(html);
      });
    }

    if (cfg.download && cfg.download.enabled && cfg.download.coin > 0) {
      var sid = parseInt(cfg.download.sid || 0, 10);
      if (cfg.download.firstWaOnly) {
        var down = $($("#errtxt").find("h2")[0]);
        var filename = down.text();
        down.html("<a href='download.php?sid=" + sid + "&name=" + filename + "'>💰" + filename + "</a>");
      } else {
        $("#errtxt").find("h2").each(function () {
          var down = $(this);
          var filename = down.text();
          down.html("<a href='download.php?sid=" + sid + "&name=" + filename + "'>" + filename + "</a>");
        });
      }
    }

    if (cfg.togglePanels) {
      $(".panel.panel-success.panel-heading.panel-title").each(function () {
        var pname = $(this).attr("control");
        $(this).click(function () {
          $("#" + pname).toggle();
        });
      });
    }
  });
})();
