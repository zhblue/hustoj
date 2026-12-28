<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
if (!isset($path_fix)) {
    $path_fix = "";
}
$show_title = isset($show_title) ? $show_title : (isset($view_title) ? $view_title : $OJ_NAME);
?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <title><?php echo htmlspecialchars($show_title, ENT_QUOTES, 'UTF-8'); ?></title>
  <?php require(__DIR__ . "/header-files.php"); ?>
</head>
<body>
  <?php require(__DIR__ . "/nav.php"); ?>
  <div class="ui container bsharkMain">
