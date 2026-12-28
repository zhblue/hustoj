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
    <link rel="stylesheet" type="text/css" href="template/<?php echo $OJ_TEMPLATE?>/scrollboard.css">
    <title><?php echo $OJ_NAME?></title>
    <?php include("template/$OJ_TEMPLATE/css.php");?>

</head>

<body>



    <!-- Bootstrap core JavaScript
================================================== -->
    <!-- Placed at the end of the document so the pages load faster -->
    <?php include("template/$OJ_TEMPLATE/js.php");?>
    <script type="text/javascript" src="include/jquery.tablesorter.js?v=0.1"></script>
    <script type="text/javascript" src="template/<?php echo $OJ_TEMPLATE?>/scrollboard.js?v=0.09"></script>
    <script>
    window.OJ_SCROLLBOARD = {
      problemNum: <?php echo intval($problem_num); ?>,
      gold: <?php echo intval($gold_num); ?>,
      silver: <?php echo intval($silver_num); ?>,
      bronze: <?php echo intval($bronze_num); ?>,
      startTime: <?php echo json_encode($start_time_str); ?>,
      lockTime: <?php echo json_encode($lock_time_str); ?>,
      cid: <?php echo intval($cid); ?>
    };
    </script>
    <script src="<?php echo $OJ_CDN_URL.$path_fix?>include/scroll-board.js"></script>
</body>

</html>