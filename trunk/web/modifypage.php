<?php $cache_time = 60;
$OJ_CACHE_SHARE = false;
require_once('./include/cache_start.php');
require_once('./include/db_info.inc.php');
require_once('./include/setlang.php');
$view_title = "Welcome To Online Judge";
if (!isset($_SESSION[$OJ_NAME . '_' . 'user_id'])) {
    $view_errors = "<a href=./loginpage.php>$MSG_Login</a>";

    require("template/" . $OJ_TEMPLATE . "/error.php");
    exit(0);
}

$sql = "SELECT `school`,`nick`,`email` FROM `users` WHERE `user_id`=?";
$result = pdo_query($sql, $_SESSION[$OJ_NAME . '_' . 'user_id']);
$row = $result[0];
$show_title=$MSG_REG_INFO."[".$_SESSION[$OJ_NAME.'_user_id']."]";
$templates = array();
if (is_dir("template")) {
    foreach (glob("template/*/modifypage.php") as $tplfile) {
        $templates[] = basename(dirname($tplfile));
    }
    sort($templates);
}

/////////////////////////Template
require("template/" . $OJ_TEMPLATE . "/modifypage.php");
/////////////////////////Common foot
if (file_exists('./include/cache_end.php'))
    require_once('./include/cache_end.php');
?>

