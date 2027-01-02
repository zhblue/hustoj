<?php
// 比赛内提问与澄清（选手提问，管理员/比赛管理员回答，可选择公开给所有选手或仅提问者可见）
header("Cache-Control: no-cache, must-revalidate");
$cache_time = 0;
$OJ_CACHE_SHARE = false;
require_once('./include/cache_start.php');
require_once('./include/db_info.inc.php');
require_once('./include/memcache.php');
require_once('./include/my_func.inc.php');
require_once('./include/setlang.php');
require_once('./include/const.inc.php');
require_once('./include/contest_clarification.inc.php');

if (!isset($_GET['cid']) && !isset($_POST['cid'])) {
    header("location:contest.php");
    exit(0);
}
if (!isset($_GET['cid']) && isset($_POST['cid'])) {
    $_GET['cid'] = intval($_POST['cid']);
}
require_once("./contest-check.php");

$clar_user_id = isset($_SESSION[$skpre . '_user_id']) ? (string)$_SESSION[$skpre . '_user_id'] : '';
$clar_is_manager = contest_clar_is_manager($cid, isset($view_contest_creator) ? $view_contest_creator : '');
$clar_notice = '';
$clar_error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_once("./include/check_post_key.php");
    $act = isset($_POST['action']) ? (string)$_POST['action'] : '';

    if ($act === 'ask') {
        $question = isset($_POST['question']) ? trim((string)$_POST['question']) : '';
        $q_pid = isset($_POST['problem_id']) ? intval($_POST['problem_id']) : 0;
        $q_len = function_exists('mb_strlen') ? mb_strlen($question, 'UTF-8') : strlen($question);
        if ($clar_user_id === '') {
            $clar_error = '请先登录后再提问。';
        } elseif (!$contest_ok) {
            $clar_error = '当前无法在该比赛中提问。';
        } elseif ($question === '') {
            $clar_error = '请输入你的问题。';
        } elseif ($q_len > 1000) {
            $clar_error = '问题太长了，请精简到 1000 字以内。';
        } else {
            if ($q_pid > 0) {
                $okp = pdo_query("SELECT 1 FROM contest_problem WHERE contest_id=? AND problem_id=?", $cid, $q_pid);
                if (empty($okp)) $q_pid = 0;
            }
            pdo_query(
                "INSERT INTO `contest_clarification` (`contest_id`,`problem_id`,`user_id`,`question`,`answer`,`answer_user`,`is_public`,`status`,`create_time`,`update_time`)
                 VALUES (?,?,?,?,'','',0,0,NOW(),NOW())",
                $cid, $q_pid, $clar_user_id, $question
            );
            $clar_notice = '提问已提交，管理员回答后会在本页显示。';
        }
    } elseif ($act === 'answer' || $act === 'delete') {
        $row_id = isset($_POST['id']) ? intval($_POST['id']) : 0;
        if (!$clar_is_manager) {
            $clar_error = '没有权限管理该比赛的提问。';
        } elseif ($row_id <= 0 || empty(pdo_query("SELECT 1 FROM contest_clarification WHERE id=? AND contest_id=?", $row_id, $cid))) {
            $clar_error = '提问不存在。';
        } elseif ($act === 'delete') {
            pdo_query("DELETE FROM contest_clarification WHERE id=? AND contest_id=?", $row_id, $cid);
            $clar_notice = '该提问已删除。';
        } else {
            $answer = isset($_POST['answer']) ? trim((string)$_POST['answer']) : '';
            $is_public = isset($_POST['is_public']) && $_POST['is_public'] !== '0' ? 1 : 0;
            $a_len = function_exists('mb_strlen') ? mb_strlen($answer, 'UTF-8') : strlen($answer);
            if ($answer === '') {
                $clar_error = '回答内容不能为空。';
            } elseif ($a_len > 2000) {
                $clar_error = '回答不能超过 2000 字。';
            } else {
                pdo_query(
                    "UPDATE `contest_clarification` SET `answer`=?, `answer_user`=?, `is_public`=?, `status`=1, `update_time`=NOW() WHERE id=? AND contest_id=?",
                    $answer, $clar_user_id, $is_public, $row_id, $cid
                );
                $clar_notice = '回答已保存。';
            }
        }
    }
}

// 比赛题目编号与标题
$clar_problems = array();
$cp_rows = pdo_query(
    "SELECT cp.problem_id, cp.num, p.title FROM contest_problem cp LEFT JOIN problem p ON p.problem_id=cp.problem_id
     WHERE cp.contest_id=? ORDER BY cp.num ASC",
    $cid
);
if (is_array($cp_rows)) {
    foreach ($cp_rows as $cp) {
        $clar_problems[intval($cp['problem_id'])] = array(
            'label' => contest_clar_problem_label($cp['num']),
            'title' => isset($cp['title']) ? (string)$cp['title'] : '',
            'pid' => intval($cp['problem_id']),
        );
    }
}

$clar_rows = array();
$sql = "SELECT * FROM contest_clarification WHERE contest_id=?";
$params = array($cid);
if (!$clar_is_manager) {
    $sql .= " AND ((status=1 AND is_public=1) OR user_id=?)";
    $params[] = $clar_user_id;
}
$sql .= " ORDER BY id DESC LIMIT 300";
$rows = pdo_query($sql, ...$params);
if (is_array($rows)) $clar_rows = $rows;

$clar_can_ask = ($clar_user_id !== '' && $contest_ok);
$clar_contest_title = isset($view_title) ? $view_title : (isset($MSG_CONTEST) ? $MSG_CONTEST : '比赛');
$view_title = (isset($MSG_CONTEST) ? $MSG_CONTEST : '比赛') . ' ' . $cid . ' - 提问与澄清';

$tpl = "template/" . $OJ_TEMPLATE . "/contest_clarification.php";
if (!file_exists($tpl)) {
    if (!file_exists("template/" . $OJ_TEMPLATE . "/header.php") ||
        !file_exists("template/" . $OJ_TEMPLATE . "/footer.php")) {
        $OJ_TEMPLATE = "syzoj";
    }
    $tpl = "template/syzoj/contest_clarification.php";
}
require($tpl);
