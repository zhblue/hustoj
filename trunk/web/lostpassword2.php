<?php
require_once('./include/db_info.inc.php');
require_once('./include/setlang.php');
$view_title = "Welcome To Online Judge";

require_once("./include/const.inc.php");
require_once("./include/my_func.inc.php");
$lost_user_id = isset($_POST['user_id']) ? $_POST['user_id'] : '';
$lost_key = isset($_POST['lost_key']) ? $_POST['lost_key'] : '';
$vcode = isset($_POST['vcode']) ? trim($_POST['vcode']) : '';
if ((isset($OJ_VCODE) && $OJ_VCODE) && $lost_user_id != '' && isset($_SESSION[$OJ_NAME . '_' . 'lost_user_id']) && $lost_user_id == $_SESSION[$OJ_NAME . '_' . 'lost_user_id'] && ($vcode != ($_SESSION[$OJ_NAME . '_' . "vcode"] ?? '') || $vcode == "" || $vcode == null)) {
    echo "<script language='javascript'>\n";
    echo "alert('Verify Code Wrong!');\n";
    echo "history.go(-1);\n";
    echo "</script>";
    exit(0);
}
$sql = " update `users` set password=? WHERE `user_id`=?";
if (

    $lost_user_id != '' &&
    isset($_SESSION[$OJ_NAME . '_' . 'lost_user_id'], $_SESSION[$OJ_NAME . '_' . 'lost_key']) &&
    $_SESSION[$OJ_NAME . '_' . 'lost_user_id'] === $lost_user_id &&
    $_SESSION[$OJ_NAME . '_' . 'lost_key'] === $lost_key
) {
    $result = pdo_query($sql, pwGen($lost_key), $_SESSION[$OJ_NAME . '_' . 'lost_user_id']);
    $view_errors = "Password Reseted to the key you've just inputed.Click <a href=index.php>Here</a> to login!";
} else {
    $view_errors = "Password Reset Fail";
}


require("template/" . $OJ_TEMPLATE . "/error.php");
/////////////////////////Template

/////////////////////////Common foot
?>
