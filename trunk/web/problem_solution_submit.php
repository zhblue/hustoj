<?php
// 用户编写/编辑题解（仅管理员开放且已通过该题的用户可用；提交后需审核）
require_once('include/db_info.inc.php');
require_once('include/init.php');
require_once('include/problem_solution.inc.php');

if (!isset($_SESSION[$skpre . '_user_id'])) {
    header("location:loginpage.php");
    exit(0);
}
$user_id = $_SESSION[$skpre . '_user_id'];

$view_user_id = $user_id;
$view_error = '';
$view_problem = null;
$view_solution = null;
$view_can_submit = false;
$view_submit_reason = '';
$view_notice = '';

$sid = isset($_GET['id']) ? intval($_GET['id']) : (isset($_POST['id']) ? intval($_POST['id']) : 0);
$pid = isset($_GET['pid']) ? intval($_GET['pid']) : (isset($_POST['pid']) ? intval($_POST['pid']) : 0);

if ($sid > 0) {
    $row = problem_solution_get($sid);
    if (!$row || (string)$row['user_id'] !== (string)$user_id) {
        http_response_code(403);
        $view_error = isset($MSG_PROBLEM_SOLUTION_NOT_FOUND) ? $MSG_PROBLEM_SOLUTION_NOT_FOUND : '题解不存在或无权编辑。';
    } else if (intval($row['status']) === 1) {
        // 已发布的题解不允许作者直接修改，避免绕过审核
        header("location:problem_solution.php?id=" . $sid);
        exit(0);
    } else {
        $view_solution = $row;
        $pid = intval($row['problem_id']);
    }
}

// AI 自动生成的题解（待审核/被拒绝）允许作者本人继续编辑，
// 不受 $OJ_SOLUTION_USER_SUBMIT 用户投稿开关限制。
$view_editing_ai_solution = ($view_solution && (string)$view_solution['source'] === 'ai');

if ($view_error === '') {
    $view_problem = problem_solution_problem_visible($pid);
    if (!$view_problem) {
        http_response_code(404);
        $view_error = isset($MSG_NO_SUCH_PROBLEM) ? strip_tags($MSG_NO_SUCH_PROBLEM) : '题目当前不可用。';
    } else if (!$view_editing_ai_solution && !problem_solution_user_can_submit($pid, $user_id, $view_submit_reason)) {
        http_response_code(403);
        $view_error = $view_submit_reason;
    } else {
        $view_can_submit = true;
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $view_error === '' && $view_can_submit) {
    require_once('include/check_post_key.php');

    $title = isset($_POST['title']) ? trim((string)$_POST['title']) : '';
    $content = isset($_POST['content']) ? trim((string)$_POST['content']) : '';
    $title_len = function_exists('mb_strlen') ? mb_strlen($title, 'UTF-8') : strlen($title);
    $content_len = function_exists('mb_strlen') ? mb_strlen($content, 'UTF-8') : strlen($content);

    if ($title === '') {
        $view_error = '请填写题解标题。';
    } else if ($title_len > 200) {
        $view_error = '题解标题不能超过 200 个字符。';
    } else if ($content === '') {
        $view_error = '请填写题解内容。';
    } else if ($content_len > 100000) {
        $view_error = '题解内容过长（最多 100000 个字符）。';
    } else {
        if ($view_solution) {
            pdo_query(
                "UPDATE `problem_solution` SET `title`=?, `content`=?, `status`=0, `update_time`=NOW() WHERE `id`=? AND `user_id`=? AND `status`<>1",
                $title, $content, intval($view_solution['id']), $user_id
            );
            $saved_id = intval($view_solution['id']);
        } else {
            $saved_id = intval(pdo_query(
                "INSERT INTO `problem_solution` (`problem_id`,`user_id`,`title`,`content`,`source`,`status`,`create_time`,`update_time`) VALUES (?,?,?,?,'user',0,NOW(),NOW())",
                $pid, $user_id, $title, $content
            ));
        }
        if ($saved_id > 0) {
            header("location:problem_solution.php?id=" . $saved_id . "&submitted=1");
            exit(0);
        }
        $view_error = '保存失败，请稍后重试。';
    }
    // 校验失败时保留用户输入
    $view_solution = array(
        'id' => $view_solution ? intval($view_solution['id']) : 0,
        'problem_id' => $pid,
        'user_id' => $user_id,
        'title' => $title,
        'content' => $content,
        'source' => $view_solution ? $view_solution['source'] : 'user',
        'status' => 0,
    );
}

$view_title = (isset($MSG_PROBLEM_SOLUTION_SUBMIT) ? $MSG_PROBLEM_SOLUTION_SUBMIT : '写题解');
if ($view_problem) $view_title .= ' - ' . $view_problem['title'];
$view_problem_json = $view_problem ? str_replace('<', '\u003C', json_encode($view_problem, JSON_UNESCAPED_UNICODE)) : 'null';
$view_solution_json = $view_solution ? str_replace('<', '\u003C', json_encode($view_solution, JSON_UNESCAPED_UNICODE)) : 'null';

$tpl = "template/" . $OJ_TEMPLATE . "/problem_solution_edit.php";
if (!file_exists($tpl)) {
    if (!file_exists("template/" . $OJ_TEMPLATE . "/header.php") ||
        !file_exists("template/" . $OJ_TEMPLATE . "/footer.php")) {
        $OJ_TEMPLATE = "syzoj";
    }
    $tpl = "template/syzoj/problem_solution_edit.php";
}
require($tpl);
