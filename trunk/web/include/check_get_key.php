<?php
$getkey = isset($_GET['getkey']) ? $_GET['getkey'] : '';
if (!isset($_SESSION[$OJ_NAME.'_'.'getkey']) || $_SESSION[$OJ_NAME.'_'.'getkey'] != $getkey) {
?>
<script language=javascript>
        history.go(-1);
</script>
<?php 
	exit(1);
}
else{
   unset($_SESSION[$OJ_NAME.'_'.'getkey']);
}
?>
