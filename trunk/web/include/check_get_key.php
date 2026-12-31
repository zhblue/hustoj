<?php
$getkey = isset($_GET['getkey']) ? $_GET['getkey'] : '';
if (!isset($_SESSION[$skpre.'_'.'getkey']) || $_SESSION[$skpre.'_'.'getkey'] != $getkey) {
?>
<script language=javascript>
        history.go(-1);
</script>
<?php 
	exit(1);
}
else{
   unset($_SESSION[$skpre.'_'.'getkey']);
}
?>
