<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
if (!isset($path_fix)) $path_fix = "";
$show_title=$id." - $MSG_Source_Compare - $OJ_NAME"; ?>
<?php
if (file_exists(__DIR__ . "/header.php")) {
    include("template/$OJ_TEMPLATE/header.php");
} else {
    require("./template/$OJ_TEMPLATE/header-files.php");
    require("./template/$OJ_TEMPLATE/nav.php");
}
?>
<link type="text/css" rel="stylesheet" href="mergely/codemirror.css" />
<link type="text/css" rel="stylesheet" href="mergely/mergely.css" />

<body style="width: 100%;">
	<table  style="width: 100%;"><tr>
		<td style="width: 50%;"><input type="checkbox" id="ignorews">ignore witespaces</td>
	</table>
	<br/>

	<table  style="width: 100%;"><tr>
		<td style="width: 50%;"><tt id="path-lhs"></tt> &nbsp; <a id="save-lhs" class="save-link" href="#">save</a></td>
		<td style="width: 50%;"><tt id="path-rhs"></tt> &nbsp; <a id="save-rhs" class="save-link" href="#">save</a></td>
	</table>

	<div id="mergely-resizer" style="height: 450px;">
		<div id="compare">
		</div>
	</div>

</body>
	<script type="text/javascript" src="mergely/codemirror.js"></script>
	<script type="text/javascript" src="mergely/mergely.js"></script>
	
	<script>
window.OJ_COMPARE = {left: <?php echo intval($_GET['left']); ?>, right: <?php echo intval($_GET['right']); ?>};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/compare-source.js"></script>
<?php include("template/$OJ_TEMPLATE/footer.php");?>
