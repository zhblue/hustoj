<?php if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
$show_title=$id." - $MSG_ERROR_INFO - $OJ_NAME";
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="">
  <meta name="author" content="">
  <link rel="icon" href="../../favicon.ico">

  <title><?php echo $show_title?></title>
  <?php include("template/$OJ_TEMPLATE/css.php");?>

    <!-- HTML5 shim and Respond.js for IE8 support of HTML5 elements and media queries -->
    <!--[if lt IE 9]>
      <script src="http://cdn.bootcss.com/html5shiv/3.7.0/html5shiv.js"></script>
      <script src="http://cdn.bootcss.com/respond.js/1.4.2/respond.min.js"></script>
    <![endif]-->

  <!-- 数学公式: AI 答疑的回答里常带公式, 与 syzoj 一致加载 MathJax -->
  <script>window.OJ_MATHJAX = {typeset: false};</script>
  <script src="<?php echo $OJ_CDN_URL.$path_fix?>include/mathjax-config.js"></script>
  <script id="MathJax-script" async src="template/<?php echo $OJ_TEMPLATE?>/tex-chtml.js"></script>
  <style>
  td > code {
      color:red;
      white-space:nowrap;
  }
  #errtxt{margin-top:0;margin-bottom:0;}
  </style>
</head>

<body>

  <div class="container">
    <?php include("template/$OJ_TEMPLATE/nav.php");?>
    <!-- Main component for a primary marketing message or call to action -->
    <div class="jumbotron">

      <p><strong><?php echo $MSG_ERROR_INFO?></strong></p>
      <pre id='errtxt' class="alert alert-error"><?php echo $view_reinfo?></pre>

      <p><strong><?php echo $MSG_INFO_EXPLAINATION?></strong></p>
      <div id='errexp'></div>

    </div>

  </div> <!-- /container -->

<!-- Bootstrap core JavaScript
  ================================================== -->
  <!-- Placed at the end of the document so the pages load faster -->
  <?php include("template/$OJ_TEMPLATE/js.php");?>
<?php if(!isset($OJ_MARKDOWN)||!$OJ_MARKDOWN){ // js.php 仅在开启 markdown 时加载 marked, 而 AI 答疑始终需要它 ?>
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/"?>marked.min.js"></script>
<?php } ?>

  <script>
window.OJ_ERROR_TEXT = <?php include(dirname(__FILE__) . '/../../include/error-patterns-data.php'); ?>;
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/runtime-error-patterns.js"></script>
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
  aiButtonClass: "btn btn-primary",
  autoCallExplain: true,
  mathjax: true,
  katex: false,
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
