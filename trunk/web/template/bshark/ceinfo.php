<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">

<head>
    <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
    <title>
        <?php echo $MSG_COMPILE_INFO; ?> - <?php echo $OJ_NAME; ?>
    </title>
    <?php require("./template/bshark/header-files.php"); ?>
    <?php if(!isset($OJ_MARKDOWN)||!$OJ_MARKDOWN){ // AI 答疑的 markdown 渲染始终需要 marked ?>
    <script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/"?>marked.min.js"></script>
    <?php } ?>
<style>
/* explain() 会给报错所在行的行号加 .highlighted */
.syntaxhighlighter .highlighted{background-color:#fcf8e3 !important;color:#c09853 !important;font-weight:bold;}
#errexp code{white-space:pre-wrap;word-break:break-all;}
</style>

</head>

<body>
    <?php require("./template/bshark/nav.php"); ?>
    <div class="ui container bsharkMain">
        <div class="card">
            <div class="card-body">
                <h2>
                    <?php echo $MSG_COMPILE_INFO; ?>
                </h2>
                <div class="card" style="box-shadow:0px 3px 3px #ddd;">
                    <div class="card-body">
                        <pre><code><?php echo $view_reinfo ?></code></pre>
                    </div>
                </div>
                <span style="display:none" id="errtxt"><?php echo $view_reinfo; ?></span><br>
                <button class="ui button" onclick="explain();this.style.display='none';">显示辅助信息</button>
                <div id='errexp'></div>
                <script>
window.OJ_ERROR_TEXT = <?php include(dirname(__FILE__) . '/../../include/error-patterns-data.php'); ?>;
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/compile-error-patterns.js"></script>
<script>
window.OJ_ERROR_EXPLAIN = {
  mode: "compile",
  languageExt: <?php echo json_encode($language_ext[$lang]); ?>,
  aiApiUrl: <?php echo json_encode((isset($OJ_AI_API_URL) && $OJ_AI_API_URL) ? $OJ_AI_API_URL : ''); ?>,
  sid: <?php echo intval($id); ?>
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/error-ai-explain.js"></script>
            </div>
        </div>
    </div>
    <?php require("./template/bshark/footer.php"); ?>
    <?php require("./template/bshark/footer-files.php"); ?>
</body>

</html>