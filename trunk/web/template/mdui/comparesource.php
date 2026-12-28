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
    <link type="text/css" rel="stylesheet" href="mergely/codemirror.css" />
    <link type="text/css" rel="stylesheet" href="mergely/mergely.css" />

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
    

<!-- Requires jQuery -->
<body style="width: 100%;">
    <table  style="width: 100%;"><tr>
        <td style="width: 50%;"><input type="checkbox" id="ignorews">ignore witespaces</td>
    </tr></table>
    <br/>

    <table  style="width: 100%;"><tr>
        <td style="width: 50%;"><tt id="path-lhs"></tt> &nbsp; <a id="save-lhs" class="save-link" href="#">save</a></td>
        <td style="width: 50%;"><tt id="path-rhs"></tt> &nbsp; <a id="save-rhs" class="save-link" href="#">save</a></td>
    </tr></table>

    <div id="mergely-resizer" style="height: 450px;">
        <div id="compare">
        </div>
    </div>

</body>
      

    </div> <!-- /container -->


    <!-- Bootstrap core JavaScript
    ================================================== -->
    <!-- Placed at the end of the document so the pages load faster -->
    <?php include("template/$OJ_TEMPLATE/js.php");?>        
  
     <!-- Requires CodeMirror 2.16 -->
    <script type="text/javascript" src="mergely/codemirror.js"></script>
    
    <!-- Requires Mergely -->
    <script type="text/javascript" src="mergely/mergely.js"></script>
    
    <script>
window.OJ_COMPARE = {left: <?php echo intval($_GET['left']); ?>, right: <?php echo intval($_GET['right']); ?>};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/compare-source.js"></script>

 </body>
</html>
