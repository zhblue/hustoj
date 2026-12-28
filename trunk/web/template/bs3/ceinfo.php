<?php if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
$show_title=$id." - $MSG_COMPILE_INFO - $OJ_NAME";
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
<link href='<?php echo $OJ_CDN_URL?>highlight/styles/shCore.css' rel='stylesheet' type='text/css'/>
<link href='<?php echo $OJ_CDN_URL?>highlight/styles/shThemeDefault.css' rel='stylesheet' type='text/css'/>
<style>
/* explain() 会给报错所在行的行号加 .highlighted */
.syntaxhighlighter .highlighted{background-color:#fcf8e3 !important;color:#c09853 !important;font-weight:bold;}
#errexp code{white-space:pre-wrap;word-break:break-all;}
#errtxt{margin-top:0;margin-bottom:0;}
</style>
  </head>

  <body>

    <div class="container">
    <?php include("template/$OJ_TEMPLATE/nav.php");?>
      <!-- Main component for a primary marketing message or call to action -->
      <div class="jumbotron">

        <p><strong><?php echo $MSG_SOURCE_CODE?></strong></p>
        <div class="brush:c" id='source' name="source"></div>

        <p><strong><?php echo $MSG_COMPILE_INFO?></strong></p>
        <pre id='errtxt'><?php echo $view_reinfo?></pre>

        <p><strong><?php echo $MSG_ERROR_EXPLAIN?></strong></p>
        <div id='errexp'></div>

      </div>

    </div> <!-- /container -->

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

    <!-- Bootstrap core JavaScript
    ================================================== -->
    <!-- Placed at the end of the document so the pages load faster -->
    <?php include("template/$OJ_TEMPLATE/js.php");?>
<?php if(!isset($OJ_MARKDOWN)||!$OJ_MARKDOWN){ // js.php 仅在开启 markdown 时加载 marked, 而 AI 答疑始终需要它 ?>
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/"?>marked.min.js"></script>
<?php } ?>
<script src='<?php echo $OJ_CDN_URL?>highlight/scripts/shCore.js' type='text/javascript'></script>
<script src='<?php echo $OJ_CDN_URL?>highlight/scripts/shBrushCpp.js' type='text/javascript'></script>
<script src='<?php echo $OJ_CDN_URL?>highlight/scripts/shBrushCss.js' type='text/javascript'></script>
<script src='<?php echo $OJ_CDN_URL?>highlight/scripts/shBrushJava.js' type='text/javascript'></script>
<script src='<?php echo $OJ_CDN_URL?>highlight/scripts/shBrushDelphi.js' type='text/javascript'></script>
<script src='<?php echo $OJ_CDN_URL?>highlight/scripts/shBrushRuby.js' type='text/javascript'></script>
<script src='<?php echo $OJ_CDN_URL?>highlight/scripts/shBrushBash.js' type='text/javascript'></script>
<script src='<?php echo $OJ_CDN_URL?>highlight/scripts/shBrushPython.js' type='text/javascript'></script>
<script src='<?php echo $OJ_CDN_URL?>highlight/scripts/shBrushPhp.js' type='text/javascript'></script>
<script src='<?php echo $OJ_CDN_URL?>highlight/scripts/shBrushPerl.js' type='text/javascript'></script>
<script src='<?php echo $OJ_CDN_URL?>highlight/scripts/shBrushCSharp.js' type='text/javascript'></script>
<script src='<?php echo $OJ_CDN_URL?>highlight/scripts/shBrushVb.js' type='text/javascript'></script>
<script>
window.OJ_CEINFO = {id: <?php echo intval($id); ?>}; window.OJ_HIGHLIGHT_SWF = "<?php echo $OJ_CDN_URL?>highlight/scripts/clipboard.swf";
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/ceinfo-load.js"></script>
  </body>
</html>
