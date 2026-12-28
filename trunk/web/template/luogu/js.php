<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
$msg_path = realpath(dirname(__FILE__)."/../../admin/msg/$domain.txt");
if (file_exists($msg_path))
    $view_marquee_msg = file_get_contents($msg_path);
else
    $view_marquee_msg = "";

$lg_js_dir = basename(getcwd());
if ($OJ_CDN_URL == "" && ($lg_js_dir == "discuss3" || $lg_js_dir == "admin" || $lg_js_dir == "include")) $lg_js_fix = "../";
else $lg_js_fix = "";
?>
<script>
window.OJ_PAGE_INIT = {
  template: <?php echo json_encode($OJ_TEMPLATE); ?>,
  loginUser: false,
  marquee: <?php echo json_encode($view_marquee_msg, JSON_UNESCAPED_UNICODE); ?>,
  marqueeWrapperClass: "lg-notice",
  marqueePrefixHtml: "<span class='lg-notice-tag'>公告</span>",
  marqueeStyle: "",
  marqueeClass: "",
  pathFix: <?php echo json_encode($lg_js_fix); ?>,
  canAddSource: <?php echo (isset($_SESSION[$OJ_NAME."_administrator"]) || isset($_SESSION[$OJ_NAME."_problem_editor"]) || isset($_SESSION[$OJ_NAME."_tag_adder"])) ? 'true' : 'false'; ?>,
  hintMode: "button",
  hintShowText: "展开提示",
  hintHideText: "收起提示",
  menuCenter: false,
  screenClass: false,
  rowHover: false,
  consoleMessages: ["HUSTOJ · Luogu-style theme loaded."]
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/page-init.js"></script>
