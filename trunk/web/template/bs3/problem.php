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
		<?php echo $row['title']." - ".$MSG_PROBLEM." - ".$OJ_NAME; ?>
	</title>

	<?php include("template/$OJ_TEMPLATE/css.php");?>

	<!-- HTML5 shim and Respond.js for IE8 support of HTML5 elements and media queries -->
	<!--[if lt IE 9]>
    <script src="http://cdn.bootcss.com/html5shiv/3.7.0/html5shiv.js"></script>
    <script src="http://cdn.bootcss.com/respond.js/1.4.2/respond.min.js"></script>
  <![endif]-->
<?php if (isset($OJ_MATHJAX)&&$OJ_MATHJAX){?>
    <!--以下为了加载公式的使用而既加入-->
<script>
window.OJ_MATHJAX = {};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/mathjax-config.js"></script> 

<script id="MathJax-script" async src="template/<?php echo $OJ_TEMPLATE?>/tex-chtml.js"></script>
<style>
	.jumbotron1{ 
  font-size: 18px; 
}
</style>

<?php } ?>

<!--数学公式js加载完毕-->
</head>


<body>
	<div id="main" class="container">
		<?php include("template/$OJ_TEMPLATE/nav.php");?>

		<!-- Main component for a primary marketing message or call to action -->
    <!-- <div class="jumbotron"></div> -->

		<div class="panel panel-default">
			<div class="panel-heading">
				<?php
				if ( $pr_flag ) {
					echo "<title>$MSG_PROBLEM" . $row[ 'problem_id' ] . "--" . $row[ 'title' ] . "</title>";
					echo "<center><h1>$id: " . $row[ 'title' ] . "</h1></center>";
					echo "<div align=right><sub>[$MSG_Creator : <span id='creator'></span>]</sub></div>";
				} else {
					//$PID="ABCDEFGHIJKLMNOPQRSTUVWXYZ";
					$id = $row[ 'problem_id' ];
					echo "<title>$MSG_PROBLEM " . $PID[ $pid ] . ": " . $row[ 'title' ] . " </title>";
					echo "<center><h3>$MSG_PROBLEM " . $PID[ $pid ] . ": " . $row[ 'title' ] . "</h3><center>";
					echo "<div align=right><sub>[$MSG_Creator : <span id='creator'></span>]</sub></div>";
				}
				echo "<center>";
				echo "<span class=green>$MSG_Time_Limit : </span><span><span fd='time_limit' pid='".$row['problem_id']."'  >" . $row[ 'time_limit' ] . "</span></span> sec&nbsp;&nbsp;";
				echo "<span class=green>$MSG_Memory_Limit : </span>" . $row[ 'memory_limit' ] . " MiB";

				echo array($MSG_NJ,$MSG_SPJ,$MSG_RTJ,$MSG_INTERACT,$MSG_COMMUNICATION)[$row['spj']] ; 
				echo "<br><br>";
					echo "<div class='btn-group' role='group'>";
        if($pr_flag){
					echo "<a id='submit' class='btn btn-info btn-sm' href='submitpage.php?id=$id' role='button'>$MSG_SUBMIT</a>";
        }else{
	      if($contest_is_over)
                       echo "<a id='submit' class='btn btn-info btn-sm' href='submitpage.php?id=$id' role='button'>$MSG_SUBMIT</a>";
              else
                       echo "<a id='submit' class='btn btn-info btn-sm' href='submitpage.php?cid=$cid&pid=$pid&langmask=$langmask' role='button'>$MSG_SUBMIT</a>";
  	      echo "<a class='btn btn-primary btn-sm' role='button' href='contest.php?cid=$cid'>$MSG_PROBLEM$MSG_LIST</a>";
        }
				if (isset($OJ_OI_MODE)&&$OJ_OI_MODE) {
				} else {
					echo "<a class='btn btn-primary btn-sm' role='button' href=status.php?problem_id=".$row['problem_id']."&jresult=4>$MSG_SOVLED: ".$row['accepted']."</a>";
					echo "<a class='btn btn-primary btn-sm' role='button' href=status.php?problem_id=".$row['problem_id'].">$MSG_SUBMIT_NUM: ".$row['submit']."</a>";
					echo "<a class='btn btn-primary btn-sm' role='button' href=problemstatus.php?id=".$row['problem_id'].">$MSG_STATISTICS</a>";
				}
 	      echo "<a class='btn btn-danger btn-sm' href='#' onclick='transform()' role='button'>$MSG_SHOW_OFF</a>";
	      if ( isset($_SESSION[$OJ_NAME.'_'.'administrator']) || isset($_SESSION[$OJ_NAME.'_'."p".$row['problem_id']])  ) {  //only  the original editor can edit this  problem
        	require_once("include/set_get_key.php");
 					echo "<a class='btn btn-success btn-sm' role='button' href=admin/problem_edit.php?id=$id&getkey=".htmlentities($_SESSION[$OJ_NAME.'_'.'getkey'], ENT_QUOTES, 'UTF-8').">EDIT</a>";
 					echo "<a class='btn btn-success btn-sm' role='button' href=javascript:phpfm(".$row['problem_id'].")>TESTDATA</a>";
	      			if( isset($used_in_contests) && count($used_in_contests)>0 ){
					echo "<hr><br>$MSG_PROBLEM_USED_IN:";
					foreach($used_in_contests as $contests){
						echo "<a class='label label-warning' href='contest.php?cid=". intval($contests[0])."'>".htmlspecialchars($contests[1], ENT_QUOTES, 'UTF-8')." </a><br>";	
					
					}
					//echo "</div>";

				}
	      }
                    
				echo "</div>";
				echo "</center>";
				# end of head
				echo "</div>";

				echo "<!--StartMarkForVirtualJudge-->";
				?>

				<div class="panel panel-body">
					<div class='panel panel-default'>
						<div class='panel-heading'>
							<h4>
								<?php echo $MSG_Description?>
							</h4>
						</div>
						<div id="description" class='panel-body content'>
							<?php echo bbcode_to_html($row['description'])?>
						</div>
					</div>

					<?php 
        if($row['input']){?>
					<div class='panel panel-default'>
						<div class='panel-heading'>
							<h4>
								<?php echo $MSG_Input?>
							</h4>
						</div>
						<div id="input"  class='panel-body content'>
							<?php echo bbcode_to_html($row['input'])?>
						</div>
					</div>
					<?php }
        if($row['output']){?>
					<div class='panel panel-default'>
						<div class='panel-heading'>
							<h4>
								<?php echo $MSG_Output?>
							</h4>
						</div>
						<div id="output"  class='panel-body content'>
							<?php echo bbcode_to_html($row['output'])?>
						</div>
					</div>
					<?php }    
    $sinput=str_replace("<","&lt;",$row['sample_input']);
    $sinput=str_replace(">","&gt;",$sinput);
    $soutput=str_replace("<","&lt;",$row['sample_output']);
    $soutput=str_replace(">","&gt;",$soutput);

        if(strlen($sinput)){?>
					<div class='panel panel-default'>
						<div class='panel-heading'>
							<h4>
								<?php echo $MSG_Sample_Input?> 
								<a href="javascript:CopyToClipboard($('#sampleinput').text())">Copy</a>
							</h4>
						</div>
						<div class='panel-body'><pre  id="sinput" class=content><span id="sampleinput" class=sampledata><?php echo $sinput?></span></pre>
						</div>
					</div>
					<?php }

        if(strlen($soutput)){?>
					<div class='panel panel-default'>
						<div class='panel-heading'>
							<h4>
								<?php echo $MSG_Sample_Output?>
								<a href="javascript:CopyToClipboard($('#sampleoutput').text())">Copy</a>
							</h4>
						</div>
						<div class='panel-body'><pre  id="soutput" class=content ><span id='sampleoutput' class=sampledata><?php echo $soutput?></span></pre>
						</div>
					</div>
					<?php }

        if($row['hint']){?>
					<div class='panel panel-default'>
						<div class='panel-heading'>
							<h4>
								<?php echo $MSG_HINT?>
							</h4>
						</div>
						<div  id="hint" class='panel-body content hint'>
							<?php echo bbcode_to_html($row['hint'])?>
						</div>
					</div>
					<?php }

        if($pr_flag){?>
					<div class='panel panel-default'>
						<div class='panel-heading'>
							<h4>
								<?php echo $MSG_SOURCE?>
							</h4>
						</div>

						<div fd="source" style='word-wrap:break-word;' pid=<?php echo $row['problem_id']?> class='panel-body content'>
							<?php 
              $cats=explode(" ",$row['source']);
              foreach($cats as $cat){
								$hash_num=hexdec(substr(md5($cat),0,7));
								$label_theme=$color_theme[$hash_num%count($color_theme)];
								if($label_theme=="") $label_theme="default";
                echo "<a class='label label-$label_theme' style='display: inline-block;' href='problemset.php?search=".urlencode(htmlentities($cat,ENT_QUOTES,'utf-8'))."'>".htmlentities($cat,ENT_QUOTES,'utf-8')."</a>&nbsp;";
	            }?>
	          </div>

					</div>
					<?php }?>

				</div>
			<center>
				<!--EndMarkForVirtualJudge-->
				<div class='panel-footer'>
				<?php 
        if($pr_flag){
					echo "<a class='btn btn-info btn-sm' href='submitpage.php?id=$id' role='button'>$MSG_SUBMIT</a>";
        }else{
					echo "<a class='btn btn-info btn-sm' href='submitpage.php?cid=$cid&pid=$pid&langmask=$langmask' role='button'>$MSG_SUBMIT</a>";
        }
        if ($OJ_BBS) echo "<a class='btn btn-warning btn-sm' href='bbs.php?pid=".$row['problem_id']."$ucid'>$MSG_BBS</a>";
        ?>
				</div>
			</center>
		</div>
	</div>
	<!-- /container -->


	<!-- Bootstrap core JavaScript
  ================================================== -->
	<!-- Placed at the end of the document so the pages load faster -->
	<?php include("template/$OJ_TEMPLATE/js.php");?>
	<?php
if (!isset($_SESSION[$OJ_NAME . '_' . 'administrator']) && !isset($_SESSION[$OJ_NAME . '_' . 'contest_creator']) && $OJ_AINO) {
?>
<textarea id="hiddenCopy" style="position:absolute; left:-9999px; top:-9999px;"></textarea>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/problem-clipboard-guard.js"></script>
<?php
}
?>
<script>
window.OJ_CLIPBOARD_MSG = {
  ok: "The text is on the clipboard, try to paste it!",
  fail: "Your browser doesn't allow clipboard access!"
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/copy-to-clipboard.js"></script>
<script>
window.OJ_PROBLEM_TRANSFORM = {
  spj: <?php echo intval($row['spj']); ?>,
  sid: <?php echo isset($_GET['sid']) ? intval($_GET['sid']) : -1; ?>,
  spa: <?php echo isset($_GET['spa']) ? 'true' : 'false'; ?>
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/problem-transform.js"></script>
<script>
window.OJ_PHPFM_CFG = { dialog: false };
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/problem-phpfm.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/problem-auto-select.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/mathjax-render.js"></script>
<script>
window.OJ_PROBLEM_PAGE = <?php echo json_encode(array(
  'id' => intval($id),
  'spj' => intval($row['spj']),
  'markdown' => (isset($OJ_MARKDOWN) && $OJ_MARKDOWN) ? true : false,
  'markdownEngine' => isset($OJ_MARKDOWN) ? $OJ_MARKDOWN : '',
  'sampleInputLabel' => $MSG_Sample_Input,
  'sampleOutputLabel' => $MSG_Sample_Output,
  'callTransform' => (($row['spj'] > 1 || isset($_GET['sid']) || (isset($OJ_AUTO_SHOW_OFF) && $OJ_AUTO_SHOW_OFF)) && !isset($_GET['spa'])),
  'autoSelectOnReady' => ($row['spj'] > 1),
  'markdownAutoSelectOnReady' => false,
  'markdownAutoSelectAfterParse' => ($row['spj'] > 1),
  'notesDelay' => 0,
  'autoSelectDelay' => 0
), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); ?>;
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/problem-page.js"></script>

</body>
</html>
