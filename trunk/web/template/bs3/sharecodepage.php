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
    <meta charset="utf-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="">
    <meta name="author" content="">
    <link rel="icon" href="../../favicon.ico">

    <title><?php echo $OJ_NAME?></title>  
    <?php include("template/$OJ_TEMPLATE/css.php");?>	    

    <!-- HTML5 shim and Respond.js for IE8 support of HTML5 elements and media queries -->
    <!--[if lt IE 9]>
      <script src="http://cdn.bootcss.com/html5shiv/3.7.0/html5shiv.js"></script>
      <script src="http://cdn.bootcss.com/respond.js/1.4.2/respond.min.js"></script>
    <![endif]-->
  </head>
  <body>

    <div class="container">
    <?php include("template/$OJ_TEMPLATE/nav.php");?>	    
      <!-- Main component for a primary marketing message or call to action -->
      <div class="jumbotron">

  <center>
      <?php if($readOnly) {?>
          <br>
          <span class="label label-primary">author:</span> <a href="userinfo.php?user=<?php echo htmlentities($author, ENT_QUOTES, 'UTF-8') ?>"><?php echo htmlentities($author, ENT_QUOTES, 'UTF-8') ?></a>
          <span class="label label-primary">language:</span> <?php echo htmlentities($language, ENT_QUOTES, 'UTF-8') ?>
          <span class="label label-primary">time:</span> <?php echo htmlentities($share_time, ENT_QUOTES, 'UTF-8') ?>
          <br>
      <?php } ?>

<?php if(!$readOnly){?>
<div><label for="#title">Title</label><input type="text" id="title" value="<?php echo htmlentities($title, ENT_QUOTES, 'UTF-8')?>"></div>
<span id="language_span">Language:
<select id="language" name="language" >
    <option value="c_cpp">C/C++</option>
    <option value="java">Java</option>
    <option value="python">Python</option>
</select>
<?php echo $MSG_VCODE?>:
<input id="vcode"  size=4 type=text><img id="vimg"alt="click to change" src="vcode.php" onclick="this.src='vcode.php?'+Math.random()">
<?php }?>

<br>
</span>

    <pre id="code" cols=180 rows=20 class="ace_editor" style="min-height:600px;width: 80%"><textarea id="source" class="ace_text-input"><?php echo htmlentities($view_src,ENT_QUOTES,"UTF-8")?></textarea></pre>
    <?php if(!$readOnly){?>
        <button class="btn btn-info" type="button" onclick="submitCode()"><?php echo $MSG_SUBMIT?></button>
    <?php } ?>
    <?php if($isOwner){?>
      <button  class="btn btn-danger" type="button" onclick="deleteCode(<?php echo $sid?>)">DELETE</button>
    <?php } ?>
</center>
    </div>
    </div> <!-- /container -->


    <!-- Bootstrap core JavaScript
    ================================================== -->
    <!-- Placed at the end of the document so the pages load faster -->
    <?php include("template/$OJ_TEMPLATE/js.php");?>

    <script src="<?php echo $OJ_CDN_URL?>ace/ace.js"></script>
    <script src="<?php echo $OJ_CDN_URL?>ace/ext-language_tools.js"></script>
    <script>
window.OJ_SHARE_CFG = {
  readOnly: <?php echo $readOnly ? 'true' : 'false'; ?>,
  isOwner: <?php echo $isOwner ? 'true' : 'false'; ?>,
  sid: <?php echo isset($sid) ? intval($sid) : 0; ?>,
  language: <?php echo json_encode(isset($language) ? $language : 'c_cpp'); ?>
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/share-code-editor.js"></script>

  </body>
</html>
