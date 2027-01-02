<?php
// 下载备份文件（仅管理员，严格校验文件名，避免目录穿越）
require_once("../include/db_info.inc.php");
require_once("../include/init.php");
require_once("../include/audit_log.inc.php");

if (!isset($_SESSION[$skpre . '_administrator'])) {
    http_response_code(403);
    exit('Forbidden');
}

$file = isset($_GET['file']) ? basename((string)$_GET['file']) : '';
if ($file === '' || !preg_match('/^(backup_[A-Za-z0-9._-]+\.zip|[A-Za-z0-9._-]+_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.sql)$/', $file)) {
    http_response_code(400);
    exit('Invalid file name');
}

$dir = rtrim($OJ_DATA, "/\\") . "/0";
$path = $dir . "/" . $file;
if (!is_file($path) || !is_readable($path)) {
    http_response_code(404);
    exit('File not found');
}

$is_zip = (bool)preg_match('/\.zip$/i', $file);
$file_size = intval(@filesize($path));
audit_log('backup.download', $file, array('size' => $file_size));
header('Content-Type: ' . ($is_zip ? 'application/zip' : 'application/octet-stream'));
header('Content-Disposition: attachment; filename="' . $file . '"');
header('Content-Length: ' . $file_size);
header('X-Content-Type-Options: nosniff');
@set_time_limit(0);
while (ob_get_level() > 0) { @ob_end_clean(); }
readfile($path);
exit;
