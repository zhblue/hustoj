/**
 * vcode-refresh.js
 * 页面加载完成后刷新验证码图片（为 #vcode 追加随机参数避免浏览器缓存）。
 * 适用于 bs3 / bshark 等模板的提交页。
 */
$(document).ready(function () {
  $("#vcode").attr("src", "vcode.php?" + Math.random());
});
