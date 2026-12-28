/*
 * 登录页表单：密码 MD5 预处理与验证码图片刷新
 * 依赖：include/md5-min.js（hex_md5）
 * 提供：jsMd5()
 * 注意：本文件可能在 jQuery 加载前引入，顶层不得直接使用 $ / jQuery。
 */
function jsMd5() {
  var pw = document.querySelector("input[name=password]");
  if (!pw || pw.value === "") return false;
  pw.value = hex_md5(pw.value);
  return true;
}

(function () {
  function init() {
    var img = document.getElementById("vcode-img");
    if (img) img.src = "vcode.php?" + Math.random();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
