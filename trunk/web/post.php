<?php
require_once("discuss_func.inc.php");
require_once("include/db_info.inc.php");
require_once("include/my_func.inc.php");
require_once("include/setlang.php");
$title = $_POST['title'] ?? '';
$content = $_POST['content'] ?? '';
$action = $_REQUEST['action'] ?? '';
$ip = $_SERVER['REMOTE_ADDR'] ?? '';
if(!isset($_SESSION[$OJ_NAME.'_'.'user_id'])){
  $view_errors="<a href=loginpage.php>".(isset($MSG_Login)?$MSG_Login:"Please Login First")."</a>";
  require("template/".$OJ_TEMPLATE."/error.php");
  exit(0);
}
if (!$OJ_BBS || $OJ_BBS != "discuss3") {
    header("location: ../index.php");
    exit();
}
if (isset($OJ_EXAM_CONTEST_ID) && $OJ_EXAM_CONTEST_ID > 0) {
    header("Content-type: text/html; charset=utf-8");
    echo $MSG_BBS_NOT_ALLOWED_FOR_EXAM;
    exit ();

}
if (isset($_GET['tid']) && !isset($_GET['cid'])) {
    $tid = intval($_GET['tid']);
    $rows = mysql_query_cache("select cid from topic where tid=?", $tid);
    $cid = isset($rows[0][0]) ? intval($rows[0][0]) : 0;
    if ($cid > 0) $_GET['cid'] = $cid;
//              echo "cid:".$cid;

}
if (!isset($_SESSION[$OJ_NAME . '_' . 'user_id'])) {
    $view_errors = "<a href=loginpage.php>".(isset($MSG_Login)?$MSG_Login:"Please Login First")."</a>";
    require("template/" . $OJ_TEMPLATE . "/error.php");
    exit(0);
}
if (strlen($content) > 5000) {
    $view_errors = "Your contents is too long!";
    require("template/" . $OJ_TEMPLATE . "/error.php");
    exit(0);
}
if (strlen($title) > 60) {
    $view_errors = "Your title is too long!";
    require("template/" . $OJ_TEMPLATE . "/error.php");
    exit(0);
}
if (has_bad_words($content)) {
    $view_errors = "请文明上网！";
    require("template/" . $OJ_TEMPLATE . "/error.php");
    exit(0);
}
if (has_bad_words($title)) {
    $view_errors = "请文明上网！";
    require("template/" . $OJ_TEMPLATE . "/error.php");
    exit(0);
}

$tid = null;
if ($action == 'new') {
    if (isset($_POST['title']) && isset($_POST['content']) && $_POST['title'] != '' && $_POST['content'] != '') {
        if (isset($_REQUEST['pid']) && $_REQUEST['pid'] != '')
            $pid = intval($_REQUEST['pid']);
        else
            $pid = 0;

        if (isset($_REQUEST['cid']) && $_REQUEST['cid'] != '')
            $cid = intval($_REQUEST['cid']);
        else
            $cid = 0;

        if ($pid == 0) {
            if ($cid > 0) {
                $problem_id = htmlentities($_POST['pid'], ENT_QUOTES, 'UTF-8');
                //echo "problem_id:".$problem_id;
                $num = array_search($problem_id, $PID);
                //echo "num:$num";
                $polist = mysql_query_cache("select problem_id from contest_problem where contest_id=? and num=?", $cid, $num);
                $pid = isset($polist[0][0]) ? intval($polist[0][0]) : 0;
                //echo "pid:$pid";
            }
        }

        $sql = "INSERT INTO `topic` (`title`, `author_id`, `cid`, `pid`) VALUES(?,?,?,?)";
        $rows = pdo_query($sql, $title, $_SESSION[$OJ_NAME . '_' . 'user_id'], $cid, $pid);

        if ($rows <= 0) {
            echo('Unable to post new.');
        } else {
            $tid = $rows;
        }
    } else {
        echo('Error!');
    }
}

if ($action == 'reply' || !is_null($tid)) {
    if (is_null($tid))
        $tid = intval($_POST['tid']);

    if (!is_null($tid) && isset($_POST['content']) && $_POST['content'] != '') {
        $rows = mysql_query_cache("SELECT tid FROM topic WHERE tid=?", $tid);
        if (isset($rows[0]) && $rows[0][0] > 0) {

            $sql = "INSERT INTO `reply` (`author_id`, `time`, `content`, `topic_id`,`ip`) VALUES(?,NOW(),?,?,?)";
            if (pdo_query($sql, $_SESSION[$OJ_NAME . '_' . 'user_id'], $content, $tid, $ip)) {
                if (isset($_REQUEST['cid'])) {
                    $cid = intval($_REQUEST['cid']);
                    header('Location: thread.php?cid=' . $cid . '&tid=' . $tid);
                } else {
                    header('Location: thread.php?tid=' . $tid);
                }
                exit(0);
            } else {
                $view_errors = "发帖失败！";
                require("template/" . $OJ_TEMPLATE . "/error.php");
                exit(0);
            }
        } else {
            $view_errors = "回复不存在的帖子！";
            require("template/" . $OJ_TEMPLATE . "/error.php");
            exit(0);
        }
    } else {
        $view_errors = "请文明上网！";
        require("template/" . $OJ_TEMPLATE . "/error.php");
        exit(0);
    }
}

