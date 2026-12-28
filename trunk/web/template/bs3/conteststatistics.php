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
			<?php } 
			?>
			<br>
			<center>
				<h4><?php if (isset($locked_msg)) echo $locked_msg;?></h4>
				<table id=cs class="table-hover table-striped" align=center width=90% border=0>
					<thead>
						<tr class=toprow>
							<th class='text-center'></th>
							<th class='text-center'>AC</th>
							<th class='text-center'>PE</th>
							<th class='text-center'>WA</th>
							<th class='text-center'>TLE</th>
							<th class='text-center'>MLE</th>
							<th class='text-center'>OLE</th>
							<th class='text-center'>RE</th>
							<th class='text-center'>CE</th>
							<th class='text-center'>TR</th>
							<th class='text-center'>|</th>
							<th class='text-center'>Total</th>
							<?php 
							$i = 0;
							foreach ($language_name as $lang) {
								if (isset($R[$pid_cnt][$i+11]) )	
									echo "<th class='text-center'>$language_name[$i]</th>";
								else
									echo "";//"<th class='text-center'></th>";
								$i++;
							}
							?>
						</tr>
					</thead>

					<tbody>
						<?php
						for ($i=0; $i<$pid_cnt; $i++) {
							if(!isset($PID[$i]))
								$PID[$i] = "";

							if ($i&1)
								echo "<tr class='oddrow'>";
							else
								echo "<tr class='evenrow'>";

							if (time()<$end_time) {  //during contest/exam time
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

							for ($j=0; $j<count($language_name)+11; $j++) {
							 //	if (!isset($R[$i][$j]))
							 //		$R[$i][$j]="";
								if ($j<11 || isset($R[$pid_cnt][$j]) )	
									echo "<td class='text-center'>".(isset($R[$i][$j]) ? $R[$i][$j] : '')."</td>";
							}
							echo "</tr>";
						}

						echo "<tr class='evenrow'>";
							echo "<td class='text-center'>Total</td>";

							for ($j=0 ; $j<count($language_name)+ 11; $j++) {
							//	if(!isset($R[$i][$j]))
							//		$R[$i][$j]="";
										
								if ($j<11 || isset($R[$pid_cnt][$j]) )	
									echo "<td class='text-center'>".(isset($R[$i][$j]) ? $R[$i][$j] : '')."</td>";
								
							}
						echo "</tr>";

						?>
					</tbody>
				</table>

				<br><br>
					
				<table>
					<div id=submission style="width:600px;height:300px" ></div>
				</table>

			</center>

		</div>

	</div> <!-- /container -->


<!-- Bootstrap core JavaScript
	================================================== -->
	<!-- Placed at the end of the document so the pages load faster -->
	<?php include("template/$OJ_TEMPLATE/js.php");?>	    
	<script type="text/javascript" src="include/jquery.tablesorter.js"></script>
	<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/contest-statistics-tablesorter.js"></script>

	<script language="javascript" type="text/javascript" src="include/jquery.flot.js"></script>
	<script type="text/javascript">
window.OJ_SUBMISSION_FLOT = {
  total: [<?php foreach ($chart_data_all as $d) { echo "[" . (strtotime($d[0]) * 1000) . "," . intval($d[1]) . "],"; } ?>],
  ac: [<?php foreach ($chart_data_ac as $d) { echo "[" . (strtotime($d[0]) * 1000) . "," . intval($d[1]) . "],"; } ?>],
  labelSubmit: <?php echo json_encode($MSG_SUBMIT, JSON_UNESCAPED_UNICODE); ?>,
  labelAc: <?php echo json_encode($MSG_SOVLED, JSON_UNESCAPED_UNICODE); ?>
};
</script>
	<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/submission-flot-chart.js"></script>

<script>
window.OJ_SERVER_TIME = "<?php echo date("Y/m/d H:i:s")?>";
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/server-clock.js"></script>

</body>
</html>
