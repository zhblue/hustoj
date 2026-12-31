<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
$show_title=$id." - $MSG_ERROR_INFO - $OJ_NAME"; ?>
<?php include("template/$OJ_TEMPLATE/header.php");?>

<script src="<?php echo $OJ_CDN_URL."template/bs3/"?>marked.min.js"></script>
<script src="<?php echo $OJ_CDN_URL?>template/<?php echo $OJ_TEMPLATE?>/js/textFit.min.js"></script>
<style>
.single-subtask {
    box-shadow: none !important;
}

.single-subtask > .title {
    display: none;
}

.single-subtask > .content {
    padding: 0 !important;
}

.accordion > .content > .accordion {
    margin-top: 0;
    margin-bottom: 0;
}

.accordion > .content > .accordion > .content {
    margin-top: 0;
    margin-bottom: 14px;
}

.accordion > .content > .accordion > .content > :last-child {
    margin-bottom: -10px !important;
}
td > code {
    color:red;
    white-space:nowrap;
}

</style>
<div class="padding">
    <div style="margin-top: 0px; margin-bottom: 14px; " v-if="content != null && content !== ''">
    <p class="transition visible">
           <strong ><?php echo "$MSG_ERROR_INFO";?> </strong>
        </p>
        <div class="ui existing segment">
          <pre v-if="escape" style="margin-top: 0; margin-bottom: 0; " id="errtxt"><?php echo $view_reinfo?></pre>
        </div>
    </div>

    <div style="margin-top: 0px; margin-bottom: 14px; " v-if="content != null && content !== ''">
    <p class="transition visible">
           <strong ><?php echo "$MSG_INFO_EXPLAINATION";?></strong>
        </p>
        <div class="ui existing segment">
          <pre v-if="escape" style="margin-top: 0; margin-bottom: 0; "><code><div id='errexp'></div></code></pre>
        </div>
        </div>
    </div>
<script>
window.OJ_ERROR_TEXT = <?php include(dirname(__FILE__) . '/../../include/error-patterns-data.php'); ?>;
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/runtime-error-patterns.js"></script>
<script>
window.OJ_MATHJAX = {typeset: false};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/mathjax-config.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/mathjax-render.js"></script>
<script>
window.OJ_ERROR_EXPLAIN = {
  mode: "runtime",
  aiApiUrl: <?php echo json_encode((isset($OJ_AI_API_URL) && $OJ_AI_API_URL) ? $OJ_AI_API_URL : ''); ?>,
  sid: <?php echo intval($id); ?>,
  isAC: <?php echo $isAC ? 'true' : 'false'; ?>,
  coin: <?php echo isset($coin) ? intval($coin) : 0; ?>,
  showAiButton: <?php echo (!$isAC && isset($OJ_AI_API_URL) && !empty($OJ_AI_API_URL) && ((isset($coin) && $coin > 0) || !empty($OJ_AI_TUTOR_PRIVILEGED))) ? 'true' : 'false'; ?>,
  aiEnabled: <?php echo (!$isAC && isset($OJ_AI_API_URL) && !empty($OJ_AI_API_URL)) ? 'true' : 'false'; ?>,
  aiButtonClass: "ui button primary",
  autoCallExplain: true,
  mathjax: true,
  katex: false,
  msgAiButton: <?php echo json_encode(!empty($OJ_AI_TUTOR_PRIVILEGED) ? ((isset($MSG_USE) ? $MSG_USE : '') . (isset($MSG_AI_HELP) ? $MSG_AI_HELP : '')) : ((isset($MSG_PAY) ? $MSG_PAY : '') . (isset($OJ_AI_API_PRICE) ? $OJ_AI_API_PRICE : '') . "💰" . (isset($MSG_COIN) ? $MSG_COIN : '') . (isset($MSG_USE) ? $MSG_USE : '') . (isset($MSG_AI_HELP) ? $MSG_AI_HELP : '')), JSON_UNESCAPED_UNICODE); ?>
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/error-ai-explain.js"></script>
<link rel="stylesheet" href="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/css/"?>highlight.css">
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/js/"?>highlight.min.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/js/"?>marked.umd.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/js/"?>marked-highlight.umd.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/marked-setup.js"></script>
<script id="MathJax-script" async src="template/bs3/tex-chtml.js"></script>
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

<?php include("template/$OJ_TEMPLATE/footer.php");?>
