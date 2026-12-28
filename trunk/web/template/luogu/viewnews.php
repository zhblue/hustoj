<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
?>
 <?php $show_title="$MSG_NEWS - $OJ_NAME"; ?>
<?php include("template/$OJ_TEMPLATE/header.php");?>
<script src="<?php echo "template/$OJ_TEMPLATE/js/"?>marked.min.js"></script>
<div class="padding">
    <h1><?php echo htmlentities($news_title) ?></h1>
    <p style="margin-bottom: 5px; ">
        <b style="margin-right: 30px; "><i class="edit icon"></i><a class="black-link"
                href="userinfo.php?user=<?php echo $news_writer ?>"> <?php echo $news_writer ?></a></b>
        <b style="margin-right: 30px; "><i class="calendar icon"></i> <?php echo $news_date ?></b>
    </p>
    <div class="ui existing segment" style="overflow-y:overlay;">
        <div id="content" class="font-content"><?php echo bbcode_to_html($news_content)?></div>
    </div>
</div>
<script>
window.OJ_MARKDOWN = {
  selector: ".md",
  useText: true,
  async: true,
  sampleInputLabel: <?php echo json_encode($MSG_Input, JSON_UNESCAPED_UNICODE); ?>,
  sampleOutputLabel: <?php echo json_encode($MSG_Output, JSON_UNESCAPED_UNICODE); ?>,
  tableStyle: "md",
  togglePanels: true
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/markdown-render.js"></script>
<?php if (isset($OJ_MATHJAX)&&$OJ_MATHJAX){?>
    <!--以下为了加载公式的使用而既加入-->
<script>
window.OJ_MATHJAX = {};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/mathjax-config.js"></script>

<script id="MathJax-script" async src="template/<?php echo $OJ_TEMPLATE?>/js/tex-chtml.js"></script>
<style>
.jumbotron1{
  font-size: 18px;
}
</style>

<?php } ?>
<?php include("template/$OJ_TEMPLATE/footer.php");?>
