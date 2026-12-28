<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
$show_title=$id." - $MSG_COMPILE_INFO - $OJ_NAME"; ?>
<?php include("template/$OJ_TEMPLATE/header.php");?>

<script src="<?php echo $OJ_CDN_URL?>template/<?php echo $OJ_TEMPLATE?>/js/textFit.min.js"></script>
<link href='<?php echo $OJ_CDN_URL?>highlight/styles/shCore.css' rel='stylesheet' type='text/css'/>
<link href='<?php echo $OJ_CDN_URL?>highlight/styles/shThemeDefault.css' rel='stylesheet' type='text/css'/>
<style>
/* explain() 会给报错所在行的行号加 .highlighted */
.syntaxhighlighter .highlighted{background-color:#fcf8e3 !important;color:#c09853 !important;font-weight:bold;}
#errexp code{white-space:pre-wrap;word-break:break-all;}
</style>

<div class="padding">
    <div style="margin-top: 0px; margin-bottom: 14px; padding-bottom: 0px; " >
        <p class="transition visible">
           <strong ><?php echo $MSG_SOURCE_CODE ?></strong>
        </p>
        <div class="ui existing segment">
          <pre v-if="escape" style="margin-top: 0; margin-bottom: 0; "><code><div class="brush:c" id='source' name="source"></div></code></pre>
        </div>
    </div>
    <div style="margin-top: 0px; margin-bottom: 14px; " >
        <p class="transition visible">
           <strong ><?php echo $MSG_COMPILE_INFO ?></strong>
        </p>
        <div class="ui existing segment">
          <pre v-if="escape" style="margin-top: 0; margin-bottom: 0; "><code><div id='errtxt'><?php echo $view_reinfo?></div></code></pre>
        </div>
    </div>
    <div style="margin-top: 0px; margin-bottom: 14px; " >
        <p v-if="title" class="transition visible">
           <strong v-html="title"><?php echo $MSG_ERROR_EXPLAIN;?></strong>
        </p>
        <div class="ui existing segment">
          <pre v-if="escape" style="margin-top: 0; margin-bottom: 0; "><code><div id='errexp'></div></code></pre>
        </div>
    </div>
    </div>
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
    <script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/js/"?>marked.min.js"></script>
<script>
window.OJ_CEINFO = {id: <?php echo intval($id); ?>}; window.OJ_HIGHLIGHT_SWF = "<?php echo $OJ_CDN_URL?>highlight/scripts/clipboard.swf";
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/ceinfo-load.js"></script>

<?php include("template/$OJ_TEMPLATE/footer.php");?>
