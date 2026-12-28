<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
?>
<!-- jQuery文件。务必在bootstrap.min.js 之前引入 -->
<script src="<?php echo $OJ_CDN_URL.$path_fix."include/"?>jquery-latest.js"></script>

<?php if(isset($OJ_MARKDOWN)&&$OJ_MARKDOWN){ ?>
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/"?>marked.min.js"></script>
<?php } ?>

<!-- 最新的 Bootstrap 核心 JavaScript 文件 -->
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/"?>bootstrap.min.js"></script>

<?php
$msg_path=realpath(dirname(__FILE__)."/../../admin/msg/$domain.txt");
if(file_exists($msg_path))
	$view_marquee_msg=file_get_contents($msg_path);
else
	$view_marquee_msg="";
?>

<script>
window.OJ_PAGE_INIT = {
  template: <?php echo json_encode($OJ_TEMPLATE); ?>,
  loginUser: false,
  marquee: <?php echo json_encode($view_marquee_msg, JSON_UNESCAPED_UNICODE); ?>,
  marqueeTarget: ".jumbotron",
  marqueeStyle: "margin-top:10px",
  marqueeClass: "toprow",
  pathFix: <?php echo json_encode(isset($path_fix) ? $path_fix : ''); ?>,
  canAddSource: <?php echo isset($_SESSION[$OJ_NAME."_administrator"]) ? 'true' : 'false'; ?>,
  clickViewHint: <?php echo json_encode($MSG_CLICK_VIEW_HINT, JSON_UNESCAPED_UNICODE); ?>,
  hintHide: true,
  menuCenter: false,
  screenClass: false,
  rowHover: false,
  adminMod: <?php echo isset($_SESSION[$OJ_NAME."_administrator"]) ? 'true' : 'false'; ?>,
  footer: true,
  footerHelp: <?php echo json_encode($MSG_HELP_HUSTOJ, JSON_UNESCAPED_UNICODE); ?>,
  beian: <?php echo json_encode(isset($OJ_BEIAN) ? $OJ_BEIAN : '', JSON_UNESCAPED_UNICODE); ?>,
  consoleMessages: [
    "If you want to change the appearance of the web pages, make a copy of bs3 under template directory.\nRename it to whatever you like, and change the $OJ_TEMPLATE value in db_info.inc.php\nAfter that modify files under your own directory .\n",
    "To enable mathjax in hustoj, set \n static  $OJ_MATHJAX=true;  // 激活mathjax \n in db_info.inc.php"
  ]
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/problem-admin-edit.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/page-init.js"></script>

