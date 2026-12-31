<?php if(!isset($_SESSION[$skpre.'_'.'getkey'])) $_SESSION[$skpre.'_'.'getkey']=strtoupper(substr(MD5(($_SESSION[$skpre.'_'.'user_id'] ?? '').rand(0,9999999)),0,10));?>

