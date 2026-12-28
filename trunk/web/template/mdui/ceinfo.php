<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
?>
<!DOCTYPE html>
<html lang="en">

<head>
    <?php $page_title = "$id 错误信息"; ?>
    <?php include('_includes/head.php') ?>
    <script src="<?php echo $OJ_CDN_URL.$path_fix."include/"?>jquery-latest.js"></script>
    <!-- AI 答疑的 markdown 渲染 -->
    <script src="<?php echo $OJ_CDN_URL.$path_fix."template/bs3/"?>marked.min.js"></script>

</head>

<body class="mdui-drawer-body-left mdui-theme-primary-indigo mdui-theme-accent-indigo mdui-appbar-with-toolbar">
    <?php include('_includes/header.php'); ?>
    <?php include('_includes/sidebar.php'); ?>
    <div class="mdui-container">
        <!-- Main component for a primary marketing message or call to action -->
        <div class="jumbotron">
            <h1>源代码</h1>
            <div id="source"></div>
            <hr>
            <h1>错误信息</h1>
            <pre><code class="language-plaintext" id="errtxt"><?php echo $view_reinfo?></code></pre>
            <hr>
            <h1>辅助解释</h1>
            <div id='errexp'>无</div>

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

    </div> <!-- /container -->

    <script>
    window.OJ_CEINFO = {
      id: <?php echo intval($id); ?>,
      highlighter: "hljs"
    };
    </script>
    <script src="<?php echo $OJ_CDN_URL.$path_fix?>include/ceinfo-load.js"></script>
</body>

</html>