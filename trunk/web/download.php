<?php
/**
 * download.php — 测试数据 / 大样例下载
 *
 * 两种模式：
 *   ?id=<pid>                     下载 $OJ_DATA/<pid>/sample.zip（题面“大样例”按钮）
 *   ?sid=<solution_id>&name=<t>   下载某次提交对应测试点 <t>.in / <t>.out
 *
 * 安全要点：
 *   1. 先鉴权、后读文件。大样例的可见性与 problem.php 的题目可见性严格一致：
 *      公开题按练习视图规则；进行中/私有比赛内的题目必须持有该比赛的 c{cid}/m{cid} 会话
 *      （或管理员/题目维护者），并且通过比赛子网校验；未结束比赛中的题目不会因猜到 pid 泄露。
 *   2. 路径只由 intval(pid) + 固定/白名单文件名拼成，再用 realpath 校验必须落在
 *      $OJ_DATA/<pid> 目录内，防止符号链接越界。
 *   3. 输出前释放 session 锁；HEAD 只回响应头；带 nosniff，避免把 zip 当 HTML 渲染。
 *
 * 可选配置（写在 include/db_info.inc.php 中，不写则用默认值）：
 *   $OJ_SAMPLE_ZIP            = true;   // 大样例下载总开关；想让 $OJ_DOWNLOAD 统一管，可设为 $OJ_DOWNLOAD
 *   $OJ_SAMPLE_ZIP_LOGIN      = false;  // true = 下载大样例必须登录
 *   $OJ_SAMPLE_ZIP_LOCK_NOIP  = false;  // true = 考试/OJ_NOIP_KEYWORD 锁定期间禁止非特权用户下载大样例
 */

require_once('./include/db_info.inc.php');
require_once('./include/my_func.inc.php');
require_once('./include/setlang.php');

if (empty($OJ_DATA)) die();

if (!isset($OJ_SAMPLE_ZIP)) $OJ_SAMPLE_ZIP = true;
if (!isset($OJ_SAMPLE_ZIP_LOGIN)) $OJ_SAMPLE_ZIP_LOGIN = false;
if (!isset($OJ_SAMPLE_ZIP_LOCK_NOIP)) $OJ_SAMPLE_ZIP_LOCK_NOIP = false;

/* -------------------------------------------------------------------------
 * 通用辅助
 * ---------------------------------------------------------------------- */

function dl_fail($msg)
{
    // 错误页模板会 include header/footer，需要全部全局变量可见；
    // 本函数在顶层脚本作用域之外被调用，这里把全局变量快照进函数局部作用域。
    extract($GLOBALS, EXTR_SKIP);
    $view_errors = $msg;
    require("template/" . $OJ_TEMPLATE . "/error.php");
    exit(0);
}

function dl_privileged()
{
    global $OJ_NAME, $_SESSION;
    foreach (array('administrator', 'problem_editor', 'contest_creator', 'problem_verifiter') as $right) {
        if (isset($_SESSION[$OJ_NAME . '_' . $right])) return true;
    }
    return false;
}

/**
 * 当前访客是否有权查看某个题目（与 problem.php 的可见性口径一致）：
 *   - administrator / problem_editor / contest_creator / problem_verifiter：始终可以；
 *   - 普通用户/游客：defunct='N' 的练习题，或所在进行中比赛对其开放的题目。
 */
function dl_can_view_problem($pid)
{
    global $OJ_NAME, $_SESSION, $OJ_FREE_PRACTICE, $OJ_SAMPLE_ZIP_LOCK_NOIP, $ip;

    if (dl_privileged()) return true;

    // 考试/NOIP 锁定：可选，默认不启用（大样例属于题面的一部分，考试中通常允许查看）
    if (!empty($OJ_SAMPLE_ZIP_LOCK_NOIP) && problem_locked($pid, 2)) return false;

    $now = date('Y-m-d H:i', time());

    // A) 练习视图可见性（与 problem.php 练习分支一致）
    if (!empty($OJ_FREE_PRACTICE)) {
        $ok = pdo_query("SELECT 1 FROM problem WHERE problem_id=? AND defunct='N'", $pid);
    } else {
        $ok = pdo_query(
            "SELECT 1 FROM problem WHERE problem_id=? AND defunct='N' AND NOT EXISTS (
                 SELECT 1 FROM contest_problem cp
                 INNER JOIN contest c ON cp.contest_id=c.contest_id
                 WHERE cp.problem_id=?
                   AND ((c.end_time>? AND c.defunct='N') OR c.private IN ('1','3'))
             )",
            $pid, $pid, $now
        );
    }
    if (!empty($ok)) return true;

    // B) 进行中的比赛：与 contest.php / problem.php?cid=&pid= 的放行条件对齐
    $contests = pdo_query(
        "SELECT c.contest_id, c.private FROM contest c
         INNER JOIN contest_problem cp ON cp.contest_id=c.contest_id
         WHERE cp.problem_id=? AND c.defunct='N'
           AND c.start_time<=? AND c.end_time>?",
        $pid, $now, $now
    );
    if (!is_array($contests)) return false;

    foreach ($contests as $c) {
        $cid = intval($c['contest_id']);

        // 私有比赛（private=1 密码/邀请，3 可注册）必须持有本场比赛的会话
        if (intval($c['private']) != 0
            && !isset($_SESSION[$OJ_NAME . '_c' . $cid])
            && !isset($_SESSION[$OJ_NAME . '_m' . $cid])) {
            continue;
        }

        // 比赛子网限制（与 contest-check.php 一致）
        if (function_exists('in_subnet_of_contest')) {
            $client_ip = isset($ip) ? $ip : (isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '');
            if (!in_subnet_of_contest($client_ip, $cid)) continue;
        }

        return true;
    }

    return false;
}

/**
 * 发送文件并结束请求。
 * 先在锁内完成所有权限判断，再调用本函数释放 session 锁，避免大文件传输阻塞同一用户其它请求。
 */
function dl_send_file($path, $download_name, $content_type = 'application/zip', $unlink_after = false)
{
    $size = @filesize($path);
    if ($size === false) dl_fail("File unavailable.");

    if (session_status() === PHP_SESSION_ACTIVE) session_write_close();
    while (ob_get_level() > 0) { @ob_end_clean(); }

    header('Content-Type: ' . $content_type);
    header('Content-Disposition: attachment; filename="' . $download_name . '"');
    header('Content-Length: ' . $size);
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, max-age=0, must-revalidate');

    if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'HEAD') {
        if ($unlink_after) @unlink($path);
        exit(0);
    }

    $fp = @fopen($path, 'rb');
    if ($fp === false) {
        if ($unlink_after) @unlink($path);
        exit(1);
    }
    while (!feof($fp)) {
        $buf = fread($fp, 8192);
        if ($buf === false || $buf === '') break;
        echo $buf;
        flush();
    }
    fclose($fp);
    if ($unlink_after) @unlink($path);
    exit(0);
}

/* -------------------------------------------------------------------------
 * 模式一：大样例 sample.zip（?id=<pid>）
 * ---------------------------------------------------------------------- */

$sample_pid = intval($_GET['id'] ?? 0);
if ($sample_pid > 0) {
    if (!$OJ_SAMPLE_ZIP) dl_fail("Download Disabled!");

    if ($OJ_SAMPLE_ZIP_LOGIN && empty($_SESSION[$OJ_NAME . '_user_id'])) {
        dl_fail("Please login first.");
    }

    // 1) 题目可见性鉴权（必须先于任何文件系统探测）
    if (!dl_can_view_problem($sample_pid)) {
        dl_fail("No such problem or access denied.");
    }

    // 2) 定位并校验 sample.zip：真实路径必须落在 $OJ_DATA/<pid>/ 内
    $data_root = realpath($OJ_DATA);
    $prob_dir  = realpath(rtrim($OJ_DATA, "/\\") . '/' . $sample_pid);
    $zip_path  = false;
    if ($data_root !== false && $prob_dir !== false
        && strpos($prob_dir, rtrim($data_root, "/\\") . DIRECTORY_SEPARATOR) === 0) {
        $zip_path = realpath($prob_dir . DIRECTORY_SEPARATOR . 'sample.zip');
    }
    if ($zip_path === false
        || strpos($zip_path, rtrim($prob_dir, "/\\") . DIRECTORY_SEPARATOR) !== 0
        || !is_file($zip_path) || !is_readable($zip_path)) {
        dl_fail("Sample zip not found.");
    }

    dl_send_file($zip_path, 'Sample_' . $sample_pid . '_' . date('Y-m-d') . '.zip');
}

/* -------------------------------------------------------------------------
 * 模式二：按提交下载单个测试点（?sid=&name=）
 * 保持原有语义：需登录、开启 $OJ_DOWNLOAD、有金币余额、题目未被锁定、
 * 只能是自己的提交（管理员除外）、且处于 OJ_NOIP_KEYWORD 锁定之外。
 * ---------------------------------------------------------------------- */

$sid = intval($_GET['sid'] ?? 0);
if ($sid <= 0) dl_fail("Invalid request.");

if ((!isset($OJ_DOWNLOAD)) || !$OJ_DOWNLOAD) dl_fail("Download Disabled!");

if (empty($_SESSION[$OJ_NAME . '_user_id'])) dl_fail("Please login first.");

if (!isset($coin) || intval($coin) <= 0) {
    dl_fail("<h2> $MSG_NO_COIN </h2>");
}

// 文件名白名单：只允许单段名字，杜绝路径遍历/空字节
$raw_name = (string)($_GET['name'] ?? '');
$name = basename($raw_name, ".out");
$name = basename($name, ".in");
if (!preg_match('/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/', $name)) {
    dl_fail("Invalid file name.");
}

$data = pdo_query("select problem_id,contest_id,user_id from solution where solution_id=?", $sid);
if (empty($data) || !is_array($data)) dl_fail("No such submission.");

$row = $data[0];
$pid = intval($row['problem_id']);
$cid = intval($row['contest_id']);
$uid = $row['user_id'];

if (!(isset($_SESSION[$OJ_NAME . '_user_id']) && $uid === $_SESSION[$OJ_NAME . '_user_id'])
    && !isset($_SESSION[$OJ_NAME . '_administrator'])) {
    dl_fail("not your submission");
}

if (problem_locked($pid, 2)) {
    dl_fail("<h2> $MSG_NOIP_WARNING </h2>");
}

if (!empty($OJ_NOIP_KEYWORD)) {
    $now = date('Y-m-d H:i', time());
    $rrs = pdo_query(
        "select 1 from `contest` where contest_id=? and `start_time` < ? and `end_time` > ? and `title` like ?",
        $cid, $now, $now, "%$OJ_NOIP_KEYWORD%"
    );
    if (!empty($rrs)) dl_fail("<h2> $MSG_NOIP_WARNING </h2>");
}

$prob_dir = realpath(rtrim($OJ_DATA, "/\\") . '/' . $pid);
if ($prob_dir === false) dl_fail("Test data unavailable.");

$prefix = rtrim($prob_dir, "/\\") . DIRECTORY_SEPARATOR;
$files = array();
foreach (array('.in', '.out') as $ext) {
    $real = realpath($prob_dir . DIRECTORY_SEPARATOR . $name . $ext);
    if ($real !== false && strpos($real, $prefix) === 0 && is_file($real)) {
        $files[$name . $ext] = $real;
    }
}
if (empty($files)) dl_fail("Test data not found.");

$tmp_zip = tempnam(sys_get_temp_dir(), 'hustoj_dl_');
if ($tmp_zip === false) dl_fail("Cannot create temporary file.");

$zip = new ZipArchive();
if ($zip->open($tmp_zip, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
    @unlink($tmp_zip);
    dl_fail("Cannot create zip archive.");
}
foreach ($files as $entry => $real) {
    if (!@$zip->addFile($real, $entry, 0, 0, ZipArchive::FL_ENC_UTF_8)) {
        $zip->close();
        @unlink($tmp_zip);
        dl_fail("Cannot add file to archive.");
    }
}
$zip->close();

dl_send_file($tmp_zip, $name . date('Y-m-d') . '.zip', 'application/zip', true);
