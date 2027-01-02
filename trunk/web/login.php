<?php
require_once("./include/db_info.inc.php");
require_once("./include/my_func.inc.php");
require_once('./include/setlang.php');
require_once('./include/login_guard.inc.php');
require_once('./include/audit_log.inc.php');
if (isset($OJ_CSRF) && $OJ_CSRF) require_once("./include/csrf_check.php");
$use_cookie = false;
$login = false;
$user_id = $_POST['user_id'] ?? "";
if ($OJ_LONG_LOGIN && isset($_COOKIE[$skpre . "_user"]) && isset($_COOKIE[$skpre . "_check"])) {
    $C_check = $_COOKIE[$skpre . "_check"];
    $C_user = $_COOKIE[$skpre . "_user"];
    $use_cookie = true;
    $C_num = strlen($C_check) - 1;
    $C_num = ($C_num * $C_num) % 7;
    if ($C_check[strlen($C_check) - 1] != $C_num) {
        setcookie($skpre . "_check", "", 0);
        setcookie($skpre . "_user", "", 0);
        echo "<script>\n alert('$MSG_COOKIE_ERROR (-1)'); \n history.go(-1); \n </script>";
        exit(0);
    }
    $C_info = pdo_query("SELECT `password`,`accesstime` FROM `users` WHERE `user_id`=? and defunct='N'", $C_user)[0];
    $C_res = "";
$C_len = strlen($C_info[1]);
    for ($i = 0; $i < strlen($C_info[0]); $i++) {
        $tp = ord($C_info[0][$i]);
        $C_res .= chr(39 + ($tp * $tp + ord($C_info[1][$i % $C_len]) * $tp) % 88);
    }
    if (substr($C_check, 0, -1) == sha1($C_res))
        $login = $C_user;
    else {
        setcookie($skpre . "_check", "", 0);
        setcookie($skpre . "_user", "", 0);
        echo "<script>\n alert('$MSG_COOKIE_ERROR (-2)'); \n history.go(-1); \n </script>";
        exit(0);
    }
}
$vcode = "";
if (!$use_cookie) {
    if (isset($_POST['vcode'])) $vcode = trim($_POST['vcode']);
    if (($OJ_VCODE || login_guard_captcha_required_for_ip()) && ($vcode != ($_SESSION[$skpre . '_' . "vcode"] ?? null) || $vcode == "" || $vcode == null)) {
        $_SESSION[$skpre . '_' . "vfail"] = true;
        audit_log('user.login.captcha_fail', $user_id, array('require_vcode' => $OJ_VCODE ? 1 : 0), 'fail');
        echo "<script language='javascript'>\n";
        echo "alert('Verify Code Wrong!');\n";
        echo "history.go(-1);\n";
        echo "</script>";
        exit(0);
    }
    $view_errors = "";
    require_once("./include/login-" . $OJ_LOGIN_MOD . ".php");
    $user_id = $_POST['user_id'];
    $password = $_POST['password'];
    $lock_remaining = login_guard_lock_remaining($user_id, $ip);
    if ($lock_remaining > 0) {
        audit_log('user.login.locked', $user_id, array('remaining' => intval($lock_remaining)), 'fail');
        $view_errors = "Failed login too frequently! 请在 " . intval($lock_remaining) . " 秒后重试。";
        require("template/" . $OJ_TEMPLATE . "/error.php");
        exit(0);
    }
    $login = check_login($user_id, $password);
}
if ($login) {
    //提取组名
    session_regenerate_id();
    $group_name = "";
    $group_row = pdo_query("select group_name,nick from users where user_id=?", $login);
    if (!empty($group_row)) {
        $group_name = $group_row[0]['group_name'];
        $_SESSION[$skpre . '_nick'] = $group_row[0]['nick'];
        $_SESSION[$skpre . '_group_name'] = $group_name;
    }
    if (empty($group_name)) {
        $sql = "SELECT * FROM `privilege` WHERE `user_id`=?";
        $_SESSION[$skpre . '_' . 'user_id'] = $login;
        $result = pdo_query($sql, $login);
    } else {  // 如果去掉下面的 and rightstr like 'c%' 则能获得该组的所有权限，如：在teacher组可以有teacher用户的所有权限。管理方便，但需谨慎使用。
        $sql = "SELECT * FROM `privilege` WHERE `user_id`=? or (user_id=? and rightstr like 'c%' )";
        $_SESSION[$skpre . '_' . 'user_id'] = $login;
        $result = pdo_query($sql, $login, $group_name);
    }
    // 对用户权限进行session转存
    foreach ($result as $row) {
        if (isset($row['valuestr']))
            $_SESSION[$skpre . '_' . $row['rightstr']] = $row['valuestr'];
        else
            $_SESSION[$skpre . '_' . $row['rightstr']] = true;
    }
    if (isset($_SESSION[$skpre . '_vip'])) {  // VIP mark can access all [VIP] marked contest vip权限用户可以参加所有标记了[VIP]字样的比赛
        $sql = "select contest_id from contest where title like '%[VIP]%'";
        $result = pdo_query($sql);
        foreach ($result as $row) {
            $_SESSION[$skpre . '_c' . $row['contest_id']] = true;
        }
    }

    $sql = "update users set accesstime=now() where user_id=?";
    $result = pdo_query($sql, $login);
    audit_log('user.login', $login, array('via' => $use_cookie ? 'cookie' : 'password'));

    if ($OJ_LONG_LOGIN) {
        $C_info = pdo_query("SELECT `password` , `accesstime` FROM`users` WHERE`user_id`=? and defunct='N'", $login)[0];
        $C_len = strlen($C_info[1]);
        $C_res = "";
        for ($i = 0; $i < strlen($C_info[0]); $i++) {
            $tp = ord($C_info[0][$i]);
            $C_res .= chr(39 + ($tp * $tp + ord($C_info[1][$i % $C_len]) * $tp) % 88);
        }
        $C_res = sha1($C_res);
        $C_time = time() + 86400 * $OJ_KEEP_TIME;
        setcookie($skpre . "_user", $login, $C_time);
        setcookie($skpre . "_check", $C_res . (strlen($C_res) * strlen($C_res)) % 7, $C_time);
    }
    echo "<script language='javascript'>\n";
    if (isset($_SESSION[$skpre . "_administrator"]))
        echo "window.location.href='admin/';\n";
    else if (isset($_SESSION[$skpre . "_contest_creator"]))
        echo "window.location.href='contest.php?my';\n";
    else if ($OJ_NEED_LOGIN)
        echo "window.location.href='index.php';\n";
    else
        echo "setTimeout('history.go(-2)',500);\n";
    echo "</script>";
} else {
    if (isset($OJ_LOG_ENABLED) && $OJ_LOG_ENABLED) {
        $params = json_encode($_REQUEST, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
        $logger->info($params);
    }
    if ($view_errors) {
        require("template/" . $OJ_TEMPLATE . "/error.php");
    } else {
        audit_log('user.login.fail', $user_id, array('via' => 'password'), 'fail');
        echo "<script language='javascript'>\n";
        echo "alert('UserName or Password Wrong!');\n";
        echo "history.go(-1);\n";
        echo "</script>";
    }
}
$sql="INSERT INTO `loginlog`(user_id,password,ip,time) VALUES(?,?,?,NOW())";
pdo_query($sql,$user_id,$login?'login ok':'login fail',$ip);
