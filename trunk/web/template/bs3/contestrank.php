<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="utf-8">
	<meta http-equiv="X-UA-Compatible" content="IE=edge">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<meta name="description" content="">
	<meta name="author" content="">
	<link rel="icon" href="../../favicon.ico">

	<title>
		<?php echo $OJ_NAME?>
	</title>  

	<?php include("template/$OJ_TEMPLATE/css.php");?>
	<!-- HTML5 shim and Respond.js for IE8 support of HTML5 elements and media queries -->
	<!--[if lt IE 9]>
	<script src="http://cdn.bootcss.com/html5shiv/3.7.0/html5shiv.js"></script>
	<script src="http://cdn.bootcss.com/respond.js/1.4.2/respond.min.js"></script>
	<![endif]-->

		
</head>

<body>
	<div class="container">
		<?php include("template/$OJ_TEMPLATE/nav.php");?>	    
		<!-- Main component for a primary marketing message or call to action -->
		<div class="jumbotron">

			<?php
			if (isset($_GET['cid'])) {
				$cid = intval($_GET['cid']);
				$view_cid = $cid;
				//print $cid;

				//check contest valid
				$sql = "SELECT * FROM `contest` WHERE `contest_id`=?";
				$result = pdo_query($sql,$cid);

				$rows_cnt = count($result);
				$contest_ok = true;
				$password = "";

				if (isset($_POST['password']))
					$password = $_POST['password'];

				if (false) {
					$password = stripslashes($password);
				}

				if ($rows_cnt==0) {
					$view_title = "比赛已经关闭!";
				}
				else{
					$row = $result[0];
					$view_private = $row['private'];

					if ($password!="" && $password==$row['password'])
						$_SESSION[$OJ_NAME.'_'.'c'.$cid] = true;

					if ($row['private'] && !isset($_SESSION[$OJ_NAME.'_'.'c'.$cid]))
						$contest_ok = false;

					if($row['defunct']=='Y')
						$contest_ok = false;

					if (isset($_SESSION[$OJ_NAME.'_'.'administrator']))
						$contest_ok = true;

					$now = time();
					$start_time = strtotime($row['start_time']);
					$end_time = strtotime($row['end_time']);
					$view_description = $row['description'];
					$view_title = htmlspecialchars($row['title'], ENT_QUOTES, 'UTF-8', false);
					$view_start_time = $row['start_time'];
					$view_end_time = $row['end_time'];
				}
			}
			?>

			<?php if (isset($_GET['cid'])) {?>
			<center>
			<div>
				<h3><?php echo $MSG_CONTEST_ID?> : <?php echo $view_cid?> - <?php echo $view_title ?></h3>
				<p>
					<?php echo $view_description?>
				</p>
				<br>
				<?php echo $MSG_SERVER_TIME?> : <span id=nowdate > <?php echo date("Y-m-d H:i:s")?></span>
				<br>
				
				<?php if (isset($OJ_RANK_LOCK_PERCENT)&&$OJ_RANK_LOCK_PERCENT!=0) { ?>
				Lock Board Time: <?php echo date("Y-m-d H:i:s", $view_lock_time) ?><br/>
				<?php } ?>
				
				<?php if ($now>$end_time) {
					echo "<span class=text-muted>$MSG_Ended</span>";
				}
				else if ($now<$start_time) {
					echo "<span class=text-success>$MSG_Start&nbsp;</span>";
					echo "<span class=text-success>$MSG_TotalTime</span>"." ".formatTimeLength($end_time-$start_time);
				}
				else {
					echo "<span class=text-danger>$MSG_Running</span>&nbsp;";
					echo "<span class=text-danger>$MSG_LeftTime</span>"." ".formatTimeLength($end_time-$now);
				}
				?>

				<br><br>

				<?php echo $MSG_CONTEST_STATUS?> : 
				
				<?php
				if ($now>$end_time)
					echo "<span class=text-muted>".$MSG_End."</span>";
				else if ($now<$start_time)
					echo "<span class=text-success>".$MSG_Start."</span>";
				else
					echo "<span class=text-danger>".$MSG_Running."</span>";
				?>
				&nbsp;&nbsp;

				<?php echo $MSG_CONTEST_OPEN?> : 

				<?php if ($view_private=='0')
					echo "<span class=text-primary>".$MSG_Public."</span>";
				else
					echo "<span class=text-danger>".$MSG_Private."</span>";
				?>

				<br>

				<?php echo $MSG_START_TIME?> : <?php echo $view_start_time?>
				<br>
				<?php echo $MSG_END_TIME?> : <?php echo $view_end_time?>
				<br><br>

				<div class="btn-group">
					<a href="contest.php?cid=<?php echo $cid?>" class="btn btn-primary btn-sm"><?php echo $MSG_PROBLEMS?></a>
					<a href="status.php?cid=<?php echo $view_cid?>" class="btn btn-primary btn-sm"><?php echo $MSG_SUBMIT?></a>
					<a href="contestrank.php?cid=<?php echo $view_cid?>" class="btn btn-primary btn-sm"><?php echo $MSG_STANDING?></a>
					<a href="contestrank-oi.php?cid=<?php echo $view_cid?>" class="btn btn-primary btn-sm"><?php echo "OI".$MSG_STANDING?></a>
					<a href="conteststatistics.php?cid=<?php echo $view_cid?>" class="btn btn-primary btn-sm"><?php echo $MSG_STATISTICS?></a>
        <?php if(isset($_SESSION[$OJ_NAME.'_'.'administrator']) || isset($_SESSION[$OJ_NAME.'_'.'contest_creator'])) {?>
          <a href="suspect_list.php?cid=<?php echo $view_cid?>" class="btn btn-warning btn-sm"><?php echo $MSG_IP_VERIFICATION?></a>
          <a href="user_set_ip.php?cid=<?php echo $view_cid?>" class="btn btn-success btn-sm"><?php echo $MSG_SET_LOGIN_IP?></a>
          <a target="_blank" href="../../admin/contest_edit.php?cid=<?php echo $view_cid?>" class="btn btn-success btn-sm"><?php echo "EDIT"?></a>
	        <?php } ?>
				</div>
			</div>
			</center>
			<?php }?>

			<br>
			<?php
				$rank = 1;
			?>
			<center>
				<a href="contestrank.xls.php?cid=<?php echo $cid?>" >Download</a>
				<h4><?php if (isset($locked_msg)) echo $locked_msg;?></h4>
				<?php
				if ($OJ_MEMCACHE) {
					if (isset($_SESSION[$OJ_NAME.'_'.'administrator'])) {
						echo ' | <a href="contestrank3.php?cid='.$cid.'">'.$MSG_ROLLING_RANK.'</a>';

						if($OJ_MEMCACHE)
							echo '<a href="contestrank2.php?cid='.$cid.'">Replay</a>';
					}
				}
				?>
			</center>

      <table id="rank" class="table-hover table-striped" align=center width=80%>
        <thead>
          <tr class='toprow'>
            <td class="{sorter:'false'} text-center"><?php echo $MSG_STANDING?></td>
            <td class='text-center'><?php echo $MSG_USER?></td>
            <td class='text-center'><?php echo $MSG_NICK?></td>
            <td class='text-center'><?php echo $MSG_SOVLED?></td>
            <td class='text-center'><?php echo $MSG_CONTEST_PENALTY?></td>
							<?php
							for ($i=0; $i<$pid_cnt; $i++) {
						    if (time() < $end_time) {  //during contest/exam time
									echo "<td class='text-center'><a href=problem.php?cid=$cid&pid=$i>$PID[$i]</a></td>";
								}
								else {  //over contest/exam time

								//check the problem will be use remained contest/exam
								$sql = "SELECT `problem_id` FROM `contest_problem` WHERE (`contest_id`=? AND `num`=?)";
								$tresult = pdo_query($sql, $cid, $i);

				        $tpid = $tresult[0][0];
				        $sql = "SELECT `problem_id` FROM `problem` WHERE `problem_id`=? AND `problem_id` IN (
				          SELECT `problem_id` FROM `contest_problem` WHERE `contest_id` IN (
				            SELECT `contest_id` FROM `contest` WHERE (`defunct`='N' AND now()<`end_time`)
				          )
				        )";
				        $tresult = pdo_query($sql, $tpid);

				        if (intval($tresult) != 0)   //if the problem will be use remained contes/exam */
									echo "<td class='text-center'>$PID[$i]</td>";
				        else
				        	echo "<td class='text-center'><a href='problem.php?id=".$tpid."'>".$PID[$i]."</a></td>";
								}
							}
							?>
          </tr>
        </thead>

        <tbody>
          <?php
          $cnt=0;
					for ($i=0; $i<$user_cnt; $i++) {
	  				if ($i&1)
		  			  echo "<tr class='oddrow'>";
            else
              echo "<tr class='evenrow'>";
  					
  					$nick = $U[$i]->nick;
  					echo "<td class='text-center'>";
							if ($nick[0]!="*")
								echo $rank++;
							else
								echo "*";
  					echo "</td>";

						$uuid = $U[$i]->user_id;
						if (isset($_GET['user_id']) && $uuid==$_GET['user_id'])
  						echo "<td class='text-center'bgcolor=#ffff77>";
						else
							echo"<td class='text-center'>";
						echo "<a name=\"$uuid\" href=userinfo.php?user=$uuid>$uuid</a>";
						echo "</td>";

						echo "<td class='text-center'><a href=userinfo.php?user=$uuid>".htmlentities($U[$i]->nick,ENT_QUOTES,"UTF-8")."</a></td>";

						$usolved = $U[$i]->solved;
						echo "<td class='text-center'><a href=status.php?user_id=$uuid&cid=$cid>$usolved</a></td>";

						echo "<td class='text-center'>".sec2str($U[$i]->time)."</td>";

						for ($j=0; $j<$pid_cnt; $j++) {
							$bg_color = "eeeeee";
							if (isset($U[$i]->p_ac_sec[$j])&&$U[$i]->p_ac_sec[$j]>0){
								$aa = 0x33+$U[$i]->p_wa_num[$j]*32;
								$aa = $aa>0xaa?0xaa:$aa;
								$aa = dechex($aa);
								$bg_color = "$aa"."ff"."$aa";
								//$bg_color="aaffaa";
								if ($uuid==$first_blood[$j]) {
									$bg_color = "aaaaff";
								}
							}
							else if(isset($U[$i]->p_wa_num[$j]) && $U[$i]->p_wa_num[$j]>0) {
								$aa = 0xaa-$U[$i]->p_wa_num[$j]*10;
								$aa = $aa>16?$aa:16;
								$aa = dechex($aa);
								$bg_color = "ff$aa$aa";
							}
							echo "<td class='well' style='background-color:#$bg_color'>";
							if (isset($U[$i])) {
								if (isset($U[$i]->p_ac_sec[$j]) && $U[$i]->p_ac_sec[$j]>0)
									echo sec2str($U[$i]->p_ac_sec[$j]);
								if (isset($U[$i]->p_wa_num[$j]) && $U[$i]->p_wa_num[$j]>0)
									echo "(-".$U[$i]->p_wa_num[$j].")";
							}
						}
						echo "</tr>\n";
					}
          ?>
        </tbody>

      </table>
		</div>
	</div>
<?php
      if(!empty($absent)){
?>

    <div style="background-color: #fff; height: 18px; margin-top: -18px; "></div>
    <div class="ui  segment" style="margin-top: 0px; ">
        <?php echo "$MSG_ABSENT"; ?>
        <div class="ui list">
                <?php
                        foreach($absent as $a){
                                $uid=htmlentities($a['user_id'],ENT_QUOTES,"UTF-8");
                                echo "<a href='userinfo.php?user=".$uid."' >$uid</a> &nbsp;";
                        }
                ?>
        </div>
    </div>
<?php } ?>
	      
	<!-- /container -->
	<!-- Bootstrap core JavaScript
	================================================== -->
	<!-- Placed at the end of the document so the pages load faster -->
	<?php include("template/$OJ_TEMPLATE/js.php");?>	    
	<script type="text/javascript" src="include/jquery.tablesorter.js"></script>

	<script>
window.OJ_CONTEST_RANK_SYNC = {
  cid: <?php echo intval($cid); ?>,
  fixHeader: <?php echo (isset($OJ_CONTEST_RANK_FIX_HEADER) && $OJ_CONTEST_RANK_FIX_HEADER) ? 'true' : 'false'; ?>,
  reloadMs: 60000
};
</script>
	<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/contest-rank-sync.js"></script>

	<script>
window.OJ_RANK_MEDAL = {
  teamTotal: <?php echo isset($OJ_ON_SITE_TEAM_TOTAL) ? intval($OJ_ON_SITE_TEAM_TOTAL) : 0; ?>,
  classes: {top: "badge btn-warning center-block", second: "badge btn-success center-block", third: "badge btn-danger center-block", rest: "badge badge-info center-block"},
  fixHeader: <?php echo (isset($OJ_CONTEST_RANK_FIX_HEADER) && $OJ_CONTEST_RANK_FIX_HEADER) ? 'true' : 'false'; ?>
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/rank-medal.js"></script>
<script>
window.OJ_RANK = {
  pidCnt: <?php echo intval($pid_cnt); ?>,
  callMetal: <?php echo (isset($OJ_SHOW_METAL) && $OJ_SHOW_METAL) ? 'true' : 'false'; ?>
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/rank-tablesorter.js"></script>

	<script>
window.OJ_SERVER_TIME = "<?php echo date("Y/m/d H:i:s")?>";
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/server-clock.js"></script>

	<style>
		.well {
			background-image:none;
			padding:1px;
			text-align: center;
		}

		td {
			white-space:nowrap;
		}
	</style>

</body>
</html>
