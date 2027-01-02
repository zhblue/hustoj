<?php
// 题解 Markdown 编辑器图片上传（仅管理员/题解编辑权限；校验会话上传 key、类型、大小）
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
require_once('./include/db_info.inc.php');
require_once('./include/init.php');

function sis_json($ok, $payload = array(), $status = 200) {
    http_response_code($status);
    echo json_encode(array_merge(array('ok' => $ok), $payload), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit(0);
}

if (!isset($_SESSION[$skpre . '_administrator']) && !isset($_SESSION[$skpre . '_problem_editor'])) {
    sis_json(false, array('error' => '没有上传权限'), 403);
}

$sess_key = isset($_SESSION[$skpre . '_md_upload_key']) ? (string)$_SESSION[$skpre . '_md_upload_key'] : '';
$given_key = isset($_POST['key']) ? (string)$_POST['key'] : '';
if ($sess_key === '' || $given_key === '' || !hash_equals($sess_key, $given_key)) {
    sis_json(false, array('error' => '上传令牌无效，请刷新页面后重试'), 403);
}

if (!isset($_FILES['image']) || !is_array($_FILES['image'])) {
    sis_json(false, array('error' => '未收到图片文件（可能超过服务器上传大小限制）'), 400);
}
$file = $_FILES['image'];
if (isset($file['error']) && intval($file['error']) !== UPLOAD_ERR_OK) {
    $msg = intval($file['error']) === UPLOAD_ERR_INI_SIZE || intval($file['error']) === UPLOAD_ERR_FORM_SIZE
        ? '图片超过服务器大小限制' : '图片上传失败，请重试';
    sis_json(false, array('error' => $msg), 400);
}
$tmp = isset($file['tmp_name']) ? (string)$file['tmp_name'] : '';
if ($tmp === '' || !is_uploaded_file($tmp)) {
    sis_json(false, array('error' => '上传文件无效'), 400);
}
$size = intval(@filesize($tmp));
if ($size <= 0 || $size > 2 * 1024 * 1024) {
    sis_json(false, array('error' => '图片大小需在 2MB 以内'), 400);
}

$info = @getimagesize($tmp);
$allowed = array(
    IMAGETYPE_PNG => 'png',
    IMAGETYPE_JPEG => 'jpg',
    IMAGETYPE_GIF => 'gif',
    IMAGETYPE_WEBP => 'webp',
);
if (!$info || !isset($info[2]) || !isset($allowed[$info[2]])) {
    sis_json(false, array('error' => '仅支持 PNG/JPG/GIF/WEBP 图片'), 400);
}
$ext = $allowed[$info[2]];

$upload_dir = __DIR__ . '/upload/solution';
if (!is_dir($upload_dir) && !@mkdir($upload_dir, 0775, true) && !is_dir($upload_dir)) {
    sis_json(false, array('error' => '上传目录不可写，请联系管理员'), 500);
}
$name = 'md_' . date('Ymd') . '_' . bin2hex(random_bytes(8)) . '.' . $ext;
$dest = $upload_dir . '/' . $name;
if (!@move_uploaded_file($tmp, $dest)) {
    sis_json(false, array('error' => '保存图片失败，请检查目录权限'), 500);
}
@chmod($dest, 0644);
sis_json(true, array('url' => 'upload/solution/' . $name, 'size' => $size));
