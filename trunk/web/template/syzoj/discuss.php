<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
?><?php $show_title="$MSG_BBS - $OJ_NAME"; ?>
<?php

   $view_discuss=ob_get_contents();
    ob_end_clean();
   require_once(dirname(__FILE__)."/../../lang/$OJ_LANG.php");
?>
<?php include("template/$OJ_TEMPLATE/header.php");?>
<?php include("include/bbcode.php");?>
<script src="<?php echo "template/syzoj/js/"?>marked.min.js"></script>
<div class="padding">
    <h1><?php echo isset($news_title) ? $news_title : (isset($MSG_BBS) ? $MSG_BBS : ""); ?></h1>
    <div class="ui existing segment">
        <?php echo $view_discuss?>
    </div>
</div>
<script>
window.OJ_MARKDOWN = {
  selector: "pre",
  useText: true,
  async: true,
  sampleInputLabel: <?php echo json_encode($MSG_Input, JSON_UNESCAPED_UNICODE); ?>,
  sampleOutputLabel: <?php echo json_encode($MSG_Output, JSON_UNESCAPED_UNICODE); ?>,
  tableStyle: "md"
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/markdown-render.js"></script>
<?php include("template/$OJ_TEMPLATE/footer.php");?>
