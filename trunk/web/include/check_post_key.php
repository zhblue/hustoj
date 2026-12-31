<?php
if (!isset($_SESSION[$skpre.'_'.'postkey'])||!isset($_POST['postkey'])||$_SESSION[$skpre.'_'.'postkey']!=$_POST['postkey']){
	echo "post key fail...";
	exit(1);
}
unset($_SESSION[$skpre.'_'.'postkey']);
?>
