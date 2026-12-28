<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}

$msg_path=realpath(dirname(__FILE__)."/../../admin/msg/$domain.txt");
if(file_exists($msg_path))
	$view_marquee_msg=file_get_contents($msg_path);
else
	$view_marquee_msg="";


?>
<!--  to enable mathjax in hustoj:
svn export http://github.com/mathjax/MathJax/trunk /home/judge/src/web/mathjax
<script type="text/javascript"
  src="mathjax/MathJax.js?config=TeX-AMS-MML_HTMLorMML">
</script>
-->
<!--
or
<script type="text/javascript"
  src="https://cdn.mathjax.org/mathjax/latest/MathJax.js?config=TeX-AMS-MML_HTMLorMML">
</script>

-->
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/bs3/"?>bootstrap.min.js"></script>
<script>
window.OJ_PAGE_INIT = {
  template: <?php echo json_encode($OJ_TEMPLATE); ?>,
  marquee: <?php echo json_encode($view_marquee_msg, JSON_UNESCAPED_UNICODE); ?>,
  pathFix: <?php echo json_encode(isset($path_fix) ? $path_fix : ''); ?>,
  bg: <?php echo json_encode(isset($OJ_BG) ? $OJ_BG : ''); ?>,
  canAddSource: <?php echo (isset($_SESSION[$OJ_NAME."_administrator"]) || isset($_SESSION[$OJ_NAME."_problem_editor"]) || isset($_SESSION[$OJ_NAME."_tag_adder"])) ? 'true' : 'false'; ?>,
  clickViewHint: <?php echo json_encode($MSG_CLICK_VIEW_HINT, JSON_UNESCAPED_UNICODE); ?>,
  zoomLabel: true
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/page-init.js"></script>

