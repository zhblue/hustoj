/**
 * theme-console.js
 * 在浏览器控制台输出 HUSTOJ 主题通用提示信息（无页面初始化逻辑时使用，如 sweet 模板）。
 */
(function () {
  var msgs = window.OJ_THEME_CONSOLE || [
    "If you want to change the appearance of the web pages, make a copy of bs3 under template directory.\nRename it to whatever you like, and change the $OJ_TEMPLATE value in db_info.inc.php\nAfter that modify files under your own directory .\n",
    "To enable mathjax in hustoj, check line 15 in /home/judge/src/web/template/bs3/js.php"
  ];
  for (var i = 0; i < msgs.length; i++) console.log(msgs[i]);
})();
