/**
 * category-ai-copy.js
 * 分类页双击复制“生成分类树页面”的 AI 提示词。
 * 可选配置：
 *   window.OJ_CATEGORY_AI = {
 *     echartsPath: "/template/<模板>/js/echarts.min.js", // 提示词中建议 AI 引用的 echarts 路径
 *     style: "tree" | "wordcloud"                         // 提示词风格，默认 tree（词云/树状为 syzoj 版）
 *   };
 */
(function () {
  var cfg = window.OJ_CATEGORY_AI || {};
  var echartsPath = cfg.echartsPath || "/template/syzoj/js/echarts.min.js";
  var display = cfg.style === 'wordcloud'
    ? "可以用词云或树状的形式显示，"
    : "可以用树状的形式显示，尽量3层最多4层，不要遗漏出现过的标签，上下层级不要有重复名称，字体20px，";
  var promptPrefix = "系统中有如下的分类，帮我找到它们的相互联系（难度递进或者大类包含小类），用一个html5+js脚本展现，" +
    display +
    "每个分类标签用超链接指向 形如 /problemset.php?search=关键词 的URL，点击时弹出新窗口。避免使用main这个id，注意布局不要超出页面大小(width: 80vw);，默认只展开一层分类，只有叶子节点带有超链接。可以使用" +
    echartsPath + " \n ";

  $(document).ready(function () {
    $('#cates').dblclick(function () {
      let cates = promptPrefix + $(this).text();
      let textToCopy = typeof cates === 'object' ? JSON.stringify(cates) : cates;

      // 创建一个临时的 textarea 元素
      let $temp = $('<textarea>').val(textToCopy).appendTo('body').select();
      try {
        let successful = document.execCommand('copy');
        if (successful) {
          console.log("复制成功！找一个AI去粘贴，将生成的html存为category.html");
        } else {
          console.error("复制失败");
        }
      } catch (err) {
        console.error("浏览器不支持或复制出错: ", err);
      }
      $temp.remove();
    });
  });
})();
