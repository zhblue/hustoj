<?php
include("./include/db_info.inc.php");
@session_start();
unset($_SESSION[$skpre . '_' . 'user_id']);
setcookie($skpre . "_user", "");
setcookie($skpre . "_check", "");
session_destroy();
header("Location:index.php");
?>
