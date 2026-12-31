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
    <?php $page_title = "$id 记录详情"; ?>
    <?php include('_includes/head.php') ?>
    <script src="<?php echo $OJ_CDN_URL.$path_fix."include/"?>jquery-latest.js"></script>
    <!-- AI 答疑的 markdown 渲染 -->
    <script src="<?php echo $OJ_CDN_URL.$path_fix."template/bs3/"?>marked.min.js"></script>

</head>

<body class="mdui-drawer-body-left mdui-theme-primary-indigo mdui-theme-accent-indigo mdui-appbar-with-toolbar">
    <?php include('_includes/header.php'); ?>
    <?php include('_includes/sidebar.php'); ?>
    <div class="mdui-container">
        <div class="jumbotron">

            <h1><?php echo $MSG_ERROR_INFO?></h1>
            <pre id="errtxt" class="alert alert-error"><?php echo $view_reinfo; ?></pre>
            <hr>
            <h1><?php echo $MSG_INFO_EXPLAINATION?></h1>
            <div id="errexp">
                <!--Explain:-->
            </div>
        </div>
    </div>
    <script>
window.OJ_ERROR_TEXT = <?php include(dirname(__FILE__) . '/../../include/error-patterns-data.php'); ?>;
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/runtime-error-patterns.js"></script>

<script>
window.OJ_ERROR_EXPLAIN = {
  mode: "runtime",
  aiApiUrl: <?php echo json_encode((isset($OJ_AI_API_URL) && $OJ_AI_API_URL) ? $OJ_AI_API_URL : ''); ?>,
  sid: <?php echo intval($id); ?>,
  isAC: <?php echo $isAC ? 'true' : 'false'; ?>,
  coin: <?php echo isset($coin) ? intval($coin) : 0; ?>,
  showAiButton: <?php echo (!$isAC && isset($OJ_AI_API_URL) && !empty($OJ_AI_API_URL) && ((isset($coin) && $coin > 0) || !empty($OJ_AI_TUTOR_PRIVILEGED))) ? 'true' : 'false'; ?>,
  aiEnabled: <?php echo (!$isAC && isset($OJ_AI_API_URL) && !empty($OJ_AI_API_URL)) ? 'true' : 'false'; ?>,
  aiButtonClass: "mdui-btn mdui-btn-raised",
  autoCallExplain: true,
  mathjax: false,
  katex: true,
  msgAiButton: <?php echo json_encode(!empty($OJ_AI_TUTOR_PRIVILEGED) ? ((isset($MSG_USE) ? $MSG_USE : '') . (isset($MSG_AI_HELP) ? $MSG_AI_HELP : '')) : ((isset($MSG_PAY) ? $MSG_PAY : '') . (isset($OJ_AI_API_PRICE) ? $OJ_AI_API_PRICE : '') . "💰" . (isset($MSG_COIN) ? $MSG_COIN : '') . (isset($MSG_USE) ? $MSG_USE : '') . (isset($MSG_AI_HELP) ? $MSG_AI_HELP : '')), JSON_UNESCAPED_UNICODE); ?>
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/error-ai-explain.js"></script>
<?php if(isset($OJ_MARKDOWN)&&$OJ_MARKDOWN){ ?>
        <script>
window.OJ_MARKDOWN = {
  selector: "#errtxt",
  useText: false,
  async: false,
  sampleInputLabel: <?php echo json_encode($MSG_Input, JSON_UNESCAPED_UNICODE); ?>,
  sampleOutputLabel: <?php echo json_encode($MSG_Output, JSON_UNESCAPED_UNICODE); ?>,
  tableStyle: "errtxt",
  translateErrorTable: true,
  messages: {
    expected: <?php echo json_encode($MSG_EXPECTED, JSON_UNESCAPED_UNICODE); ?>,
    yours: <?php echo json_encode($MSG_YOURS, JSON_UNESCAPED_UNICODE); ?>,
    filename: <?php echo json_encode($MSG_FILENAME, JSON_UNESCAPED_UNICODE); ?>,
    size: <?php echo json_encode($MSG_SIZE, JSON_UNESCAPED_UNICODE); ?>,
    result: <?php echo json_encode($MSG_RESULT, JSON_UNESCAPED_UNICODE); ?>,
    memory: <?php echo json_encode($MSG_MEMORY, JSON_UNESCAPED_UNICODE); ?>,
    time: <?php echo json_encode($MSG_TIME, JSON_UNESCAPED_UNICODE); ?>
  },
  download: {
    enabled: <?php echo (isset($OJ_DOWNLOAD) && $OJ_DOWNLOAD) ? 'true' : 'false'; ?>,
    sid: <?php echo intval($id); ?>,
    coin: <?php echo isset($coin) ? intval($coin) : 0; ?>,
    firstWaOnly: <?php echo (isset($OJ_DL_1ST_WA_ONLY) && $OJ_DL_1ST_WA_ONLY) ? 'true' : 'false'; ?>
  }
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/markdown-render.js"></script>
<?php } ?>
</body>

</html>
