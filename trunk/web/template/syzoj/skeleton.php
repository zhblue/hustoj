<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
$show_title="$view_title - $OJ_NAME"; 
?>
<?php include("template/$OJ_TEMPLATE/header.php");?>
<div class='padding'>
<h1><?php echo  $view_title ?></h1>

<span class="md">
	<?php echo $view_content; ?> 
</span>

 
<link rel="stylesheet" href="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/css/"?>highlight.css">
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/js/"?>highlight.min.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/js/"?>marked.umd.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/js/"?>marked-highlight.umd.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/marked-setup.js"></script>
<script>
window.OJ_MARKDOWN = {
  selector: ".md",
  useText: false,
  async: false,
  sampleInputLabel: <?php echo json_encode($MSG_Sample_Input, JSON_UNESCAPED_UNICODE); ?>,
  sampleOutputLabel: <?php echo json_encode($MSG_Sample_Output, JSON_UNESCAPED_UNICODE); ?>,
  tableStyle: "md"
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/markdown-render.js"></script>
</div>
<?php include("template/$OJ_TEMPLATE/footer.php");?>
