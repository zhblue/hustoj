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
        <?php echo $MSG_RANKLIST; ?> - <?php echo $OJ_NAME; ?>
    </title>
    <?php require("./template/bshark/header-files.php"); ?>

    <link rel="stylesheet" type="text/css" href="template/<?php echo $OJ_TEMPLATE ?>/scrollboard.css">
</head>

<body>
    <?php require("./template/bshark/nav.php"); ?>

    <?php require("./template/bshark/footer.php"); ?>
    <?php require("./template/bshark/footer-files.php"); ?>
    <script type="text/javascript" src="include/jquery.tablesorter.js?v=0.1"></script>
    <script type="text/javascript" src="template/<?php echo $OJ_TEMPLATE ?>/scrollboard.js?v=0.09"></script>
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