<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    http_response_code(403);
    exit('Direct access is not allowed.');
}
if (!isset($path_fix)) {
    $path_fix = (basename(getcwd()) == "discuss3") ? "../" : "";
}
?>
<!-- jQuery 与 Bootstrap 脚本（mdui 模板里沿用 bs3 结构的页面会引用 js.php） -->
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/jquery-latest.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>template/bs3/bootstrap.min.js"></script>
