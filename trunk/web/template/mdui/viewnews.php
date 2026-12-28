<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
if (!isset($path_fix)) { $path_fix = ""; }
$page_title = isset($news_title) ? $news_title : '公告';
?>
<!DOCTYPE html>
<html lang="cn">
<head>
  <?php include('_includes/head.php'); ?>
</head>
<body class="mdui-drawer-body-left mdui-theme-primary-indigo mdui-theme-accent-indigo mdui-appbar-with-toolbar">
  <?php include('_includes/header.php'); ?>
  <?php include('_includes/sidebar.php'); ?>
  <div class="mdui-container">
    <div class="mdui-card">
      <div class="mdui-card-primary">
        <div class="mdui-card-primary-title"><?php echo htmlentities(isset($news_title) ? $news_title : ($view_title ?? ''), ENT_QUOTES, 'UTF-8'); ?></div>
      </div>
      <div class="mdui-card-content">
        <div id="content" class="font-content"><?php echo bbcode_to_html(isset($news_content) ? $news_content : ''); ?></div>
      </div>
    </div>
  </div>
  <?php include("template/$OJ_TEMPLATE/js.php"); ?>
</body>
</html>
