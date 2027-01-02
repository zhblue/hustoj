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
require_once('./include/audit_log.inc.php');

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
        } elseif (!empty($contest_is_over)) {
            $clar_error = '比赛已结束，无法继续提问。';
        } elseif ($question === '') {
            $clar_error = '请输入你的问题。';
        } elseif ($q_len > 1000) {
            $clar_error = '问题太长了，请精简到 1000 字以内。';
        } else {
            $clar_interval = isset($OJ_CONTEST_CLAR_INTERVAL) ? intval($OJ_CONTEST_CLAR_INTERVAL) : 30;
            if ($clar_interval > 0) {
                $recent = pdo_query(
                    "SELECT COUNT(1) AS cnt FROM contest_clarification WHERE contest_id=? AND user_id=? AND create_time > DATE_SUB(NOW(), INTERVAL " . $clar_interval . " SECOND)",
                    $cid, $clar_user_id
                );
                if (!empty($recent) && isset($recent[0]['cnt']) && intval($recent[0]['cnt']) > 0) {
                    $clar_error = '提问太频繁，请 ' . $clar_interval . ' 秒后再试。';
                }
            }
            if ($clar_error === '') {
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
        }
    } elseif ($act === 'answer' || $act === 'delete') {
        $row_id = isset($_POST['id']) ? intval($_POST['id']) : 0;
        $old_rows = ($row_id > 0) ? pdo_query("SELECT user_id, question, answer FROM contest_clarification WHERE id=? AND contest_id=?", $row_id, $cid) : array();
        if (!$clar_is_manager) {
            $clar_error = '没有权限管理该比赛的提问。';
        } elseif ($row_id <= 0 || empty($old_rows)) {
            $clar_error = '提问不存在。';
        } elseif ($act === 'delete') {
            pdo_query("DELETE FROM contest_clarification WHERE id=? AND contest_id=?", $row_id, $cid);
            audit_log('contest.clarification.delete', $row_id, array(
                'contest_id' => $cid,
                'asker' => isset($old_rows[0]['user_id']) ? (string)$old_rows[0]['user_id'] : '',
            ));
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
                $old_answer = isset($old_rows[0]['answer']) ? (string)$old_rows[0]['answer'] : '';
                $asker = isset($old_rows[0]['user_id']) ? (string)$old_rows[0]['user_id'] : '';
                pdo_query(
                    "UPDATE `contest_clarification` SET `answer`=?, `answer_user`=?, `is_public`=?, `status`=1, `update_time`=NOW() WHERE id=? AND contest_id=?",
                    $answer, $clar_user_id, $is_public, $row_id, $cid
                );
                audit_log('contest.clarification.answer', $row_id, array(
                    'contest_id' => $cid,
                    'public' => $is_public,
                    'first_answer' => ($old_answer === '' ? 1 : 0),
                ));
                // 首次回答时给提问者发送站内信通知（未读状态由 mail.new_mail 表示）
                if ($old_answer === '' && $asker !== '' && $asker !== $clar_user_id) {
                    $ct_rows = pdo_query("SELECT title FROM contest WHERE contest_id=?", $cid);
                    $ct_title = (!empty($ct_rows) && isset($ct_rows[0]['title'])) ? (string)$ct_rows[0]['title'] : ('#' . $cid);
                    $mail_title = '比赛提问有新回复（#' . $row_id . '）';
                    $mail_content = "你在比赛《" . $ct_title . "》中的提问已有回复：\n\n"
                        . "提问：" . (isset($old_rows[0]['question']) ? (string)$old_rows[0]['question'] : '') . "\n\n"
                        . "回复：" . $answer . "\n\n"
                        . "查看：contest_clarification.php?cid=" . intval($cid);
                    pdo_query(
                        "INSERT INTO `mail` (`to_user`,`from_user`,`title`,`content`,`new_mail`,`in_date`) VALUES (?,?,?,?,1,NOW())",
                        $asker, $clar_user_id, $mail_title, $mail_content
                    );
                }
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

$clar_perpage = 50;
$clar_page = isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1;
$clar_total = 0;
$clar_pages = 1;
$clar_rows = array();
$where_sql = "contest_id=?";
$params = array($cid);
if (!$clar_is_manager) {
    $where_sql .= " AND ((status=1 AND is_public=1) OR user_id=?)";
    $params[] = $clar_user_id;
}
$cnt_rows = pdo_query("SELECT COUNT(1) AS cnt FROM contest_clarification WHERE " . $where_sql, ...$params);
if (!empty($cnt_rows) && isset($cnt_rows[0]['cnt'])) $clar_total = intval($cnt_rows[0]['cnt']);
$clar_pages = max(1, intval(ceil($clar_total / $clar_perpage)));
if ($clar_page > $clar_pages) $clar_page = $clar_pages;
$clar_offset = ($clar_page - 1) * $clar_perpage;
$rows = pdo_query(
    "SELECT * FROM contest_clarification WHERE " . $where_sql . " ORDER BY id DESC LIMIT $clar_offset, $clar_perpage",
    ...$params
);
if (is_array($rows)) $clar_rows = $rows;

$clar_can_ask = ($clar_user_id !== '' && $contest_ok && empty($contest_is_over));
$clar_ask_closed = ($clar_user_id !== '' && $contest_ok && !empty($contest_is_over));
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
