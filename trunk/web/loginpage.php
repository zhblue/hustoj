<?php
$cache_time = 300;
require_once('./include/cache_start.php');
require_once('./include/db_info.inc.php');
require_once('./include/memcache.php');
require_once('./include/setlang.php');
require_once('./include/login_guard.inc.php');
require_once('./include/bbcode.php');

require_once("./include/db_info.inc.php");
require_once("./include/setlang.php");
$view_title = "LOGIN";

if (isset($_SESSION[$skpre . '_' . 'user_id'])) {
    header("location:index.php");
    echo "<a href=logout.php>Please logout First!</a>";
    exit(1);
}

/////////////////////////Template
if ($OJ_LONG_LOGIN == true && isset($_COOKIE[$skpre . "_user"]) && isset($_COOKIE[$skpre . "_check"])) {
    ?>
    <script>
        let xhr = new XMLHttpRequest();
        xhr.open('GET', 'login.php', true);
        xhr.send();
        setTimeout("location.href='index.php'", 1500);
    </script>
    <?php
} else {
    require("template/" . $OJ_TEMPLATE . "/loginpage.php");
}
/////////////////////////Common foot
if (file_exists('./include/cache_end.php'))
    require_once('./include/cache_end.php');
?>
