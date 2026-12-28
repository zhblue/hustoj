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

    <title><?php echo $OJ_NAME?></title>  
    <?php include("template/$OJ_TEMPLATE/css.php");?>	    


    <!-- HTML5 shim and Respond.js for IE8 support of HTML5 elements and media queries -->
    <!--[if lt IE 9]>
      <script src="http://cdn.bootcss.com/html5shiv/3.7.0/html5shiv.js"></script>
      <script src="http://cdn.bootcss.com/respond.js/1.4.2/respond.min.js"></script>
    <![endif]-->
  <style>
#source {
    width: 80%;
    height: 600px;
}
  </style>
  </head>
  <body>

    <div class="container">
    <?php include("template/$OJ_TEMPLATE/nav.php");?>	    
      <!-- Main component for a primary marketing message or call to action -->
      <div class="jumbotron">
 <center>
<script src="include/checksource.js"></script>
<form id=frmSolution action="submit.php" method="post" onsubmit='do_submit()'>
<?php if (isset($id)){?>
Problem <span class=blue><b><?php echo $id?></b></span>
<input id=problem_id type='hidden' value='<?php echo $id?>' name="id" ><br>
<?php }else{
//$PID="ABCDEFGHIJKLMNOPQRSTUVWXYZ";
//if ($pid>25) $pid=25;
?>
Problem <span class=blue><b><?php echo chr($pid+ord('A'))?></b></span> of Contest <span class=blue><b><?php echo $cid?></b></span><br>
<input id="cid" type='hidden' value='<?php echo $cid?>' name="cid">
<input id="pid" type='hidden' value='<?php echo $pid?>' name="pid">
<?php }?>
<span id="language_span">Language:
<select id="language" name="language" onChange="reloadtemplate($(this).val());" >
<?php
$lang_count=count($language_ext);
if(isset($_GET['langmask']))
$langmask=$_GET['langmask'];
else
$langmask=$OJ_LANGMASK;
$lang=(~((int)$langmask))&((1<<($lang_count))-1);
if(isset($_COOKIE['lastlang'])) $lastlang=$_COOKIE['lastlang'];
else $lastlang=0;
for($i=0;$i<$lang_count;$i++){
if($lang&(1<<$i))
echo"<option value=$i ".( $lastlang==$i?"selected":"").">
".$language_name[$i]."
</option>";
}
?>
</select>
<?php if($OJ_VCODE){?>
<?php echo $MSG_VCODE?>:
<input name="vcode" size=4 type=text  autocomplete=off  ><img id="vcode" alt="click to change" src="vcode.php" onclick="this.src='vcode.php?'+Math.random()">
<?php }?>

<br>
</span>
<?php if($OJ_ACE_EDITOR){ ?>
	<pre style="width:80%;height:600" cols=180 rows=20 id="source"><?php echo htmlentities($view_src,ENT_QUOTES,"UTF-8")?></pre><br>
	<input type=hidden id="hide_source" name="source" value=""/>
<?php }else{ ?>
	<textarea style="width:80%;height:600" cols=180 rows=20 id="source" name="source"><?php echo htmlentities($view_src,ENT_QUOTES,"UTF-8")?></textarea><br>
<?php }?>

<?php if (isset($OJ_TEST_RUN)&&$OJ_TEST_RUN){?>
<?php echo $MSG_Input?>:<textarea style="width:30%" cols=40 rows=5 id="input_text" name="input_text" ><?php echo $view_sample_input?></textarea>
<?php echo $MSG_Output?>:
<textarea style="width:30%" cols=10 rows=5 id="out" name="out" >SHOULD BE:
<?php echo $view_sample_output?>
</textarea>
<br>
<?php } ?>
<input id="Submit" class="btn btn-info" type=button value="<?php echo $MSG_SUBMIT?>" onclick="do_submit();" >
<?php if (isset($OJ_ENCODE_SUBMIT)&&$OJ_ENCODE_SUBMIT){?>
<input class="btn btn-success" title="WAF gives you reset ? try this." type=button value="Encoded <?php echo $MSG_SUBMIT?>"  onclick="encoded_submit();">
<input type=hidden id="encoded_submit_mark" name="reverse2" value="reverse"/>
<?php }?>

<?php if (isset($OJ_TEST_RUN)&&$OJ_TEST_RUN){?>
<input id="TestRun" class="btn btn-info" type=button value="<?php echo $MSG_TR?>" onclick=do_test_run();>
<span class="btn" id=result>状态</span>
<?php }?>
<?php if (isset($OJ_BLOCKLY)&&$OJ_BLOCKLY){?>
	<input id="blockly_loader" type=button class="btn" onclick="openBlockly()" value="<?php echo $MSG_BLOCKLY_OPEN?>" style="color:white;background-color:rgb(169,91,128)">
	<input id="transrun" type=button  class="btn" onclick="loadFromBlockly() " value="<?php echo $MSG_BLOCKLY_TEST?>" style="display:none;color:white;background-color:rgb(90,164,139)">
<div id="blockly" class="center">Blockly</div>
<?php }?>
</form>
</center>
     </div>

    </div> <!-- /container -->


    <!-- Bootstrap core JavaScript
    ================================================== -->
    <!-- Placed at the end of the document so the pages load faster -->
    <?php include("template/$OJ_TEMPLATE/js.php");?>	    
 <?php
$appendsource = "";
if (isset($id)) {
  $append_file = "$OJ_DATA/$id/append.sql";
  if (isset($OJ_APPENDCODE) && $OJ_APPENDCODE && file_exists($append_file)) {
    $appendsource .= "\n" . file_get_contents($append_file);
  }
}
?>
<script>
window.OJ_SUBMIT = {
  judgeResult: <?php echo json_encode(array_merge(array_values($judge_result), array('')), JSON_UNESCAPED_UNICODE); ?>,
  languageExt: <?php echo json_encode(isset($language_ext[$lastlang]) ? $language_ext[$lastlang] : (isset($language_ext[1]) ? $language_ext[1] : 'txt')); ?>,
  lastlang: <?php echo intval($lastlang); ?>,
  fancyMp3: <?php echo json_encode(isset($OJ_FANCY_MP3) ? $OJ_FANCY_MP3 : ''); ?>,
  breakTimeMsg: <?php echo json_encode(str_replace("10", (isset($OJ_SUBMIT_COOLDOWN_TIME) ? $OJ_SUBMIT_COOLDOWN_TIME : 10), $MSG_BREAK_TIME), JSON_UNESCAPED_UNICODE); ?>,
  noipKeyword: <?php echo json_encode(isset($OJ_NOIP_KEYWORD) ? $OJ_NOIP_KEYWORD : ''); ?>,
  submitSuccessLockMsg: <?php echo json_encode($MSG_SUBMIT . $MSG_SUCCESS . (isset($contest_locks[4]) ? $contest_locks[4] : ''), JSON_UNESCAPED_UNICODE); ?>,
  contestLockMsg: <?php echo json_encode(isset($contest_locks[4]) ? $contest_locks[4] : '', JSON_UNESCAPED_UNICODE); ?>,
  fancyResult: <?php echo (isset($OJ_FANCY_RESULT) && $OJ_FANCY_RESULT) ? 'true' : 'false'; ?>,
  isContest: <?php echo isset($id) ? 'false' : 'true'; ?>,
  problemId: <?php echo isset($id) ? intval($id) : 0; ?>,
  contestId: <?php echo isset($cid) ? intval($cid) : 0; ?>,
  spa: <?php echo isset($_GET['spa']) ? 'true' : 'false'; ?>,
  solutionName: <?php echo !empty($solution_name) ? 'true' : 'false'; ?>,
  cooldown: <?php echo isset($OJ_SUBMIT_COOLDOWN_TIME) ? intval($OJ_SUBMIT_COOLDOWN_TIME) : 5; ?>,
  remoteJudge: <?php echo (isset($OJ_REMOTE_JUDGE) && $OJ_REMOTE_JUDGE) ? 'true' : 'false'; ?>,
  appendSQL: <?php echo json_encode($appendsource); ?>,
  msgSubmit: <?php echo json_encode($MSG_SUBMIT, JSON_UNESCAPED_UNICODE); ?>,
  msgTR: <?php echo json_encode(isset($MSG_TR) ? $MSG_TR : 'Test Run', JSON_UNESCAPED_UNICODE); ?>
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/submit-page.js"></script>
<script language="Javascript" type="text/javascript" src="include/base64.js"></script>
<?php if($OJ_ACE_EDITOR){ ?>
<script src="ace/ace.js"></script>
<script src="ace/ext-language_tools.js"></script>
<script>
window.OJ_SUBMIT_EDITOR_BASIC = {lastlang: <?php echo intval($lastlang); ?>};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/submit-editor-basic.js"></script>
<?php }?>

  </body>
</html>
