<?php if(!isset($_SESSION[$skpre.'_'.'postkey'])) $_SESSION[$skpre.'_'.'postkey']=strtoupper(substr(MD5($_SESSION[$skpre.'_'.'user_id'].rand(0,9999999)),0,10));?>
<input type=hidden name="postkey" value="<?php echo htmlentities($_SESSION[$skpre.'_'.'postkey'], ENT_QUOTES, 'UTF-8')?>">
