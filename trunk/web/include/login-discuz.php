<?php 
	require_once("./include/my_func.inc.php");
    
	function check_login($user_id,$password){
		global $skpre;
		session_destroy();
		session_start();
		$discuz_db="discuz";

		$ret=false;
		pdo_query("set names utf8mb4");
		// 安全修复：使用参数化查询防止 SQL 注入
		$sql="select password,salt,username from ".$discuz_db.".uc_members where username=?";
		$result=pdo_query($sql, $user_id);
		$row = $result[0];
		if($discuz_conn){
			mysql_select_db($discuz_db,$discuz_conn);
			$result=pdo_query($sql, $user_id);
		
			if($row['password']==md5(md5($password).$row['salt'])){

					$_SESSION[$skpre.'_'.'user_id']=$row['username'];
					$ret=$_SESSION[$skpre.'_'.'user_id'];
				//	$sql="insert into jol.users(user_id,ip,nick,school) values('".$_SESSION[$skpre.'_'.'user_id']."','','','') on DUPLICATE KEY UPDATE nick='".$row['username']."'";
				//	pdo_query($sql);
					
			}

		}
				
		return $ret; 
	}
?>
