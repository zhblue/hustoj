<?php
// 题目题解：列表与详情（前台）
require_once('include/db_info.inc.php');
require_once('include/init.php');
require_once('include/problem_solution.inc.php');

$user_id = isset($_SESSION[$skpre . '_user_id']) ? $_SESSION[$skpre . '_user_id'] : '';
$is_manager = problem_solution_is_manager();

$view_user_id = $user_id;
$view_is_manager = $is_manager;
$view_error = '';
$view_solution = null;
$view_problem = null;
$view_solutions = array();
$view_other_solutions = array();
$view_can_submit = false;
$view_can_edit = false;
$view_submit_reason = '';
$view_notice = '';
$view_user_solved = false;

$sid = isset($_GET['id']) ? intval($_GET['id']) : 0;
$pid = isset($_GET['pid']) ? intval($_GET['pid']) : 0;

if (isset($_GET['submitted'])) {
    $view_notice = isset($MSG_PROBLEM_SOLUTION_WAIT_APPROVAL) ? $MSG_PROBLEM_SOLUTION_WAIT_APPROVAL : '题解已提交，等待管理员审核。';
}

if ($sid > 0) {
    // 详情页
    $row = problem_solution_get($sid);
    $problem = $row ? problem_solution_problem_visible($row['problem_id']) : false;
    if (!$row || !$problem || !problem_solution_can_view($row, $user_id, $is_manager)) {
        http_response_code(404);
        $view_error = isset($MSG_PROBLEM_SOLUTION_NOT_FOUND) ? $MSG_PROBLEM_SOLUTION_NOT_FOUND : '题解不存在，或尚未通过管理员审核。';
        $view_title = (isset($MSG_PROBLEM_SOLUTION) ? $MSG_PROBLEM_SOLUTION : '题解');
    } else {
        $view_solution = $row;
        $view_problem = $problem;
        $view_title = $row['title'] . ' - ' . $problem['title'];
        $view_can_edit = $is_manager || ($user_id !== '' && (string)$row['user_id'] === (string)$user_id && intval($row['status']) !== 1);
        $view_other_solutions = pdo_query(
            "SELECT `id`,`title`,`user_id`,`update_time` FROM `problem_solution` WHERE `problem_id`=? AND `status`=1 AND `id`<>? ORDER BY `update_time` DESC LIMIT 20",
            intval($row['problem_id']), $sid
        );
    }
} else if ($pid > 0) {
    // 列表页
    $problem = problem_solution_problem_visible($pid);
    if (!$problem) {
        http_response_code(404);
        $view_error = isset($MSG_NO_SUCH_PROBLEM) ? strip_tags($MSG_NO_SUCH_PROBLEM) : '题目当前不可用。';
        $view_title = isset($MSG_PROBLEM_SOLUTION) ? $MSG_PROBLEM_SOLUTION : '题解';
    } else {
        $view_problem = $problem;
        $view_title = (isset($MSG_PROBLEM_SOLUTION) ? $MSG_PROBLEM_SOLUTION : '题解') . ' - ' . $problem['title'];
        if ($is_manager) {
            $view_solutions = pdo_query(
                "SELECT * FROM `problem_solution` WHERE `problem_id`=? ORDER BY (`status`=0) DESC, `update_time` DESC",
                $pid
            );
        } else if ($user_id !== '') {
            $view_solutions = pdo_query(
                "SELECT * FROM `problem_solution` WHERE `problem_id`=? AND (`status`=1 OR `user_id`=?) ORDER BY (`status`=1) DESC, `update_time` DESC",
                $pid, $user_id
            );
        } else {
            $view_solutions = pdo_query(
                "SELECT * FROM `problem_solution` WHERE `problem_id`=? AND `status`=1 ORDER BY `update_time` DESC",
                $pid
            );
        }
        $view_user_solved = ($user_id !== '' && problem_solution_user_solved($user_id, $pid));
        $view_can_submit = problem_solution_user_can_submit($pid, $user_id, $view_submit_reason);
    }
} else {
    http_response_code(404);
    $view_error = isset($MSG_NO_SUCH_PROBLEM) ? strip_tags($MSG_NO_SUCH_PROBLEM) : '题目当前不可用。';
    $view_title = isset($MSG_PROBLEM_SOLUTION) ? $MSG_PROBLEM_SOLUTION : '题解';
}

$view_solutions_json = str_replace('<', '\u003C', json_encode(array_values($view_solutions), JSON_UNESCAPED_UNICODE));
$view_solution_json = $view_solution ? str_replace('<', '\u003C', json_encode($view_solution, JSON_UNESCAPED_UNICODE)) : 'null';

$tpl = "template/" . $OJ_TEMPLATE . "/problem_solution.php";
if (!file_exists($tpl)) {
    if (!file_exists("template/" . $OJ_TEMPLATE . "/header.php") ||
        !file_exists("template/" . $OJ_TEMPLATE . "/footer.php")) {
        $OJ_TEMPLATE = "syzoj";
    }
    $tpl = "template/syzoj/problem_solution.php";
}
require($tpl);
