<?php
$cache_time = 30;
$OJ_CACHE_SHARE = false;
require_once('./include/cache_start.php');
require_once('./include/db_info.inc.php');
require_once('./include/setlang.php');
require_once('./include/my_func.inc.php');
$view_title = "Welcome To Online Judge";
if (!isset($_SESSION[$skpre . '_' . 'user_id'])) {
    header("location:loginpage.php");
    exit(0);
}
require_once("./include/const.inc.php");
if (!isset($_GET['sid'])) {
    echo "No such code!\n";
    require_once("oj-footer.php");
    exit(0);
}
function is_valid($str2)
{
    global $_SESSION, $OJ_NAME, $skpre, $OJ_FRIENDLY_LEVEL;
    if ($str2 === null) return false;
    $str2 = (string)$str2;
    if(str_contains($str2,'SMTP_PASS')||str_contains($str2,'DB_PASS')||str_contains($str2,'DB_RO_PASS')) return false;
    if (isset($_SESSION[$skpre . '_' . 'source_browser'])) return true;
    //return true; // 如果希望能让任何人都查看对比和RE,放开行首注释，并设定$OJ_SHOW_DIFF=true; if you fail to view diff , try remove the // at beginning of this line.
    if ($OJ_FRIENDLY_LEVEL > 3) return true;

    $n = strlen($str2);
    $str = str_split($str2);
    $m = 1;
    for ($i = 0; $i < $n; $i++) {
        if (is_numeric($str[$i]))
            $m++;
    }
    return $n / $m > 3;
}

if (!isset($_SESSION[$skpre . '_' . 'user_id'])) {
    $view_errors = $MSG_WARNING_ACCESS_DENIED;
    require("template/" . $OJ_TEMPLATE . "/error.php");
    exit(0);
}
$ok = false;
$id = strval(intval($_GET['sid']));
$sql = "SELECT * FROM `solution` WHERE `solution_id`=?";
$result = pdo_query($sql, $id);
if (empty($result)) {
    echo "No such code!\n";
    require_once("oj-footer.php");
    exit(0);
}
$row = $result[0];
$lang = $row['language'];
$contest_id = intval($row['contest_id']);
if ($contest_id > 0) $_GET["cid"] = $cid = $contest_id;
$isRE = $row['result'] == 10;
$isAC = $row['result'] == 4;
$mark = $row['pass_rate'] * 100;
if ($isAC) $mark = 100;
if (contest_locked($contest_id, 256))
    $OJ_AI_API_URL = false;
if ((!contest_locked($contest_id, 32)) && (isset($_SESSION[$skpre . '_' . 'user_id']) && $row && ($row['user_id'] == $_SESSION[$skpre . '_' . 'user_id'])) || isset($_SESSION[$skpre . '_' . 'source_browser'])) {
    $ok = true;
}
$spj = pdo_query("select spj from problem where problem_id=?", $row['problem_id']);
if (!empty($spj) && $spj[0][0] == 2 && $OJ_HIDE_RIGHT_ANSWER && !isset($_SESSION[$skpre . '_' . 'source_browser'])) {
    $view_errors = "<h1>$MSG_MARK:$mark</h1><br>";
    $ok = false;
}
$view_reinfo = "";
$view_diff_raw = "";

if (($ok && $OJ_FRIENDLY_LEVEL > 2) ||
    (
        isset($_SESSION[$skpre . '_' . 'source_browser']) || ($ok && ($contest_id == 0 || !contest_locked($contest_id, 32)) &&        //  \  防止打表过数据弱的题目
            !(                                                                                                                       //   | 默认禁止比赛中查看WA对比和RE详情
                (isset($OJ_EXAM_CONTEST_ID) && $OJ_EXAM_CONTEST_ID > 0) ||                                                                  //   > 如果希望教学中比赛均开放数据对比与运行错误，编辑比赛的禁止项。
                (isset($OJ_ON_SITE_CONTEST_ID) && $OJ_ON_SITE_CONTEST_ID > 0)                                                              //   | 去除默认选中的" [x] 禁止显示对比输出 "
            ))                                                                                                                       //  /
    )                                                                                                                      // if you want a friendly WA and RE, change contestType setting in admin
) {

    if ($row['user_id'] != $_SESSION[$skpre . '_' . 'user_id']) {
        $view_mail_link = "<a href='mail.php?to_user=" . htmlentities($row['user_id'], ENT_QUOTES, "UTF-8") . "&title=$MSG_SUBMIT $id'>Mail the auther</a>";
    }

    $sql = "SELECT `error` FROM `runtimeinfo` WHERE `solution_id`=?";
    $result = pdo_query($sql, $id);

    $error_info = null;
    if (isset($result[0])) {
        $row_runtime = $result[0];
        $error_info = $row_runtime['error'];
        $view_reinfo = htmlentities(str_replace("\n\r", "\n", $error_info ?? ""), ENT_QUOTES, "UTF-8");
    }

    if ($error_info !== null && strpos($error_info, "judge/") !== false && !isset($_SESSION[$skpre . "_administrator"])) $view_reinfo = "潜在的数组或指针越界，请检查代码。";
    else if ($error_info !== null && strpos($error_info, "php") !== false) $view_reinfo = "error2";
    else if ($error_info !== null && strpos($error_info, "PASS") !== false) $view_reinfo = "error3";
    else if ($OJ_SHOW_DIFF && $row && ($ok || $isRE) && ($OJ_TEST_RUN || is_valid($error_info) || $ok)) {
        $view_reinfo = htmlentities(str_replace("\n\r", "\n", $error_info ?? ""), ENT_QUOTES, "UTF-8");

        $view_reinfo .= "<br>$MSG_MARK:$mark";

        // 原始差异文本仅在该分支内传递，与 $view_reinfo 的可见性判定保持一致；
        // 超长内容不做结构化解析，仍按原始文本展示。
        $diff_candidate = (string)($error_info ?? "");
        if ($diff_candidate !== "" && strlen($diff_candidate) <= 65536) {
            $view_diff_raw = $diff_candidate;
        }
    } else {
        $view_errors = $MSG_WARNING_ACCESS_DENIED;
        //$view_reinfo = "出于数据保密原因，当前错误提示不可查看，如果希望能让任何人都查看对比和运行错误,请管理员配置\$OJ_SHOW_DIFF=true;<br>然后编辑本文件，开放18行首注释，令is_valid总是返回true。 <br>\n Sorry , not available (RE:".$isRE.",OJ_SHOW_DIFF:".$OJ_SHOW_DIFF.",TR:".$OJ_TEST_RUN.",valid:".is_valid($row['error']).")";
    }
} else {
    if ($spj[0][0] != 2) $view_errors = $MSG_WARNING_ACCESS_DENIED;
    require("template/" . $OJ_TEMPLATE . "/error.php");
    exit(0);
}

/////////////////////////Template

if (!isset($_SESSION[$skpre . '_' . 'source_browser']) && $OJ_SHOW_DIFF == false) {
    $view_errors = $MSG_WARNING_ACCESS_DENIED;
    require("template/" . $OJ_TEMPLATE . "/error.php");
    exit(0);
} else {
    ob_start();
    require("template/" . $OJ_TEMPLATE . "/reinfo.php");
    $reinfo_html = ob_get_clean();
    if ($view_diff_raw !== "") {
        $diff_messages = array(
            'expected' => isset($MSG_EXPECTED) && $MSG_EXPECTED !== '' ? $MSG_EXPECTED : '期望输出',
            'yours' => isset($MSG_YOURS) && $MSG_YOURS !== '' ? $MSG_YOURS : '你的输出',
            'filename' => isset($MSG_FILENAME) && $MSG_FILENAME !== '' ? $MSG_FILENAME : '文件名',
            'size' => isset($MSG_SIZE) && $MSG_SIZE !== '' ? $MSG_SIZE : '大小',
            'result' => isset($MSG_RESULT) && $MSG_RESULT !== '' ? $MSG_RESULT : '结果',
            'memory' => isset($MSG_MEMORY) && $MSG_MEMORY !== '' ? $MSG_MEMORY : '内存',
            'time' => isset($MSG_TIME) && $MSG_TIME !== '' ? $MSG_TIME : '耗时',
        );
        $diff_payload = json_encode(
            array('sid' => intval($id), 'text' => $view_diff_raw, 'messages' => $diff_messages),
            JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT
        );
        $diff_js = $OJ_CDN_URL . (isset($path_fix) ? $path_fix : '') . 'include/solution-diff.js?v='
            . intval(@filemtime(dirname(__FILE__) . '/include/solution-diff.js'));
        $diff_snippet = '<script>window.OJ_SOLUTION_DIFF=' . $diff_payload . ';</script>'
            . '<script src="' . htmlspecialchars($diff_js, ENT_QUOTES, 'UTF-8') . '"></script>';
        $body_pos = strripos($reinfo_html, '</body>');
        if ($body_pos !== false) {
            $reinfo_html = substr($reinfo_html, 0, $body_pos) . $diff_snippet . substr($reinfo_html, $body_pos);
        } else {
            $reinfo_html .= $diff_snippet;
        }
    }
    echo $reinfo_html;
}
/////////////////////////Common foot
if (file_exists('./include/cache_end.php')) {
    require_once('./include/cache_end.php');
}
?>

