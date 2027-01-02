<?php
// 学生自己的 AI 助教历史提问与回答（数据来自 openai_task_queue）
require_once('include/db_info.inc.php');
require_once('include/init.php');
require_once('include/ai_tutor_history.inc.php');

if (!isset($_SESSION[$skpre . '_user_id'])) {
    header("location:loginpage.php");
    exit(0);
}
if (isset($OJ_ON_SITE_CONTEST_ID) && intval($OJ_ON_SITE_CONTEST_ID) > 0
    && !isset($_SESSION[$skpre . '_administrator'])) {
    header("location:contest.php?cid=" . intval($OJ_ON_SITE_CONTEST_ID));
    exit(0);
}

$user_id = (string)$_SESSION[$skpre . '_user_id'];
$page = isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1;
$perpage = 20;
$offset = ($page - 1) * $perpage;

$cnt_rows = pdo_query(
    "SELECT COUNT(1) AS cnt FROM openai_task_queue WHERE task_type='ai_tutor.php' AND user_id=?",
    $user_id
);
$total = (!empty($cnt_rows) && isset($cnt_rows[0]['cnt'])) ? intval($cnt_rows[0]['cnt']) : 0;
$pages = max(1, intval(ceil($total / $perpage)));
if ($page > $pages) $page = $pages;
$offset = ($page - 1) * $perpage;

$rows = pdo_query(
    "SELECT id,problem_id,status,create_date,update_date,request_body,response_body,error_message
     FROM openai_task_queue WHERE task_type='ai_tutor.php' AND user_id=?
     ORDER BY id DESC LIMIT $offset, $perpage",
    $user_id
);

$view_title = '我的 AI 助教记录';
$view_items = array();
foreach ($rows as $r) {
    $pid = isset($r['problem_id']) ? intval($r['problem_id']) : 0;
    $ptitle = '';
    if ($pid > 0) {
        $pt = pdo_query("SELECT title FROM problem WHERE problem_id=?", $pid);
        if (!empty($pt) && isset($pt[0]['title'])) $ptitle = (string)$pt[0]['title'];
    }
    $st = ai_tutor_history_status($r);
    $view_items[] = array(
        'id' => intval($r['id']),
        'problem_id' => $pid,
        'problem_title' => $ptitle,
        'question' => ai_tutor_history_extract_question(isset($r['request_body']) ? $r['request_body'] : ''),
        'answer' => ai_tutor_history_extract_answer(isset($r['response_body']) ? $r['response_body'] : ''),
        'status' => $st['label'],
        'status_class' => $st['class'],
        'status_code' => intval($r['status']),
        'error' => trim((string)(isset($r['error_message']) ? $r['error_message'] : '')),
        'create_date' => (string)$r['create_date'],
    );
}
$view_total = $total;
$view_page = $page;
$view_pages = $pages;

$tpl = "template/" . $OJ_TEMPLATE . "/ai_tutor_history.php";
if (!file_exists($tpl)) {
    if (!file_exists("template/" . $OJ_TEMPLATE . "/header.php") ||
        !file_exists("template/" . $OJ_TEMPLATE . "/footer.php")) {
        $OJ_TEMPLATE = "syzoj";
    }
    $tpl = "template/syzoj/ai_tutor_history.php";
}
require($tpl);
