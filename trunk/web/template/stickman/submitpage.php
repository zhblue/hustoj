<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
?>

<?php $show_title="$MSG_SUBMIT - $OJ_NAME"; ?>
<?php include("template/$OJ_TEMPLATE/header.php");?>

  <style>
#source {
    width: 80%;
    height: 600px;
    background-color:rgb(255,225,225,0.5);
}

.ace-chrome .ace_marker-layer .ace_active-line{   /*当前行*/
   background-color: rgba(0,0,199,0.3);
}
            .button, input, optgroup, select, textarea {  /*选择题的题号大小*/
    font-family: sans-serif;
    font-size: 150%;
    line-height: 1.2;

}
<?php if (time() < strtotime('2025-3-31')) { ?>
body{
        background: url("http://m.hustoj.com:8090/bg/nz.gif") 0% 0% / 100% no-repeat;
}
<?php } ?>
 /* 定义错误行的样式 */
  .ace_error_marker {
    position: absolute;
    background-color: rgba(255, 0, 0, 0.3); /* 红色半透明背景 */
  }
  </style>
    
<center>

<script src="<?php echo $OJ_CDN_URL?>include/checksource.js"></script>
<form id=frmSolution action="submit.php<?php if (isset($_GET['spa'])) echo "?spa" ?>" method="post" onsubmit='do_submit()' enctype="multipart/form-data" >
<?php if (!isset($_GET['spa']) || $solution_name ) {?>
        <input type='file' name='answer' placeholder='Upload answer file' >
<?php } ?>

<?php if (isset($id)){?>
<span style="color:#0000ff">Problem <b><?php echo $id?></b></span>
<input id=problem_id type='hidden' value='<?php echo $id?>' name="id" >
<?php }else{
//$PID="ABCDEFGHIJKLMNOPQRSTUVWXYZ";
//if ($pid>25) $pid=25;
?>
Problem <span class=blue><b><?php echo chr($pid+ord('A'))?></b></span> of Contest <span class=blue><b><?php echo $cid?></b></span>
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
$langmask|=$OJ_LANGMASK;

$lang=(~((int)$langmask))&((1<<($lang_count))-1);
//$lastlang=$_COOKIE['lastlang'];
//if($lastlang=="undefined") $lastlang=1;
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
<input name="vcode" size=4 type=text autocomplete=off ><img id="vcode" alt="click to change" src="vcode.php" onclick="this.src='vcode.php?'+Math.random()">
<?php }?>
<button  id="Submit" type="button" class="ui primary icon button"  onclick="do_submit();"><?php echo $MSG_SUBMIT?></button> 
<label id="countDown" ></label>
<?php if (isset($OJ_ENCODE_SUBMIT)&&$OJ_ENCODE_SUBMIT){?>
<input id="Encoded" class="btn btn-success" title="WAF gives you reset ? try this." type=button value="Encoded <?php echo $MSG_SUBMIT?>" >
<input type=hidden id="encoded_submit_mark" name="reverse2" value="reverse"/>
<?php }?>
<?php if (isset($_SESSION[$OJ_NAME.'_administrator'])){?>
<input class="btn btn-danger" title="AI everythin..." type=button value="AI一下"  onclick="ai_gen('Main.'+$('#language option:selected').text().trim());" id='ai_bt'>
<?php }?>
<!--选择题状态-->
<?php if ($spj>1 || !$OJ_TEST_RUN ){?>
<span class="btn" id=result><?php echo $MSG_STATUS?></span>	
<?php }?>
</span>
<?php if($spj <= 1 &&  !$solution_name){ ?>
    <button onclick="toggleTheme(event)" style="background-color: bisque; position: absolute; top: 5px; right:70px;" v-if="false">
        <i>🌗</i>
    </button>
    <button onclick="increaseFontSize(event)" style="background-color: bisque; position: absolute; top: 5px; right:40px;" v-if="false">
        <i>➕</i>
    </button>
    <button onclick="decreaseFontSize(event)" style="background-color: bisque; position: absolute; top: 5px; right:10px;" v-if="false">
        <i>➖</i>
    </button>
<?php } ?>

<?php 
        if(!$solution_name){
                if($OJ_ACE_EDITOR){
                        if (isset($OJ_TEST_RUN)&&$OJ_TEST_RUN)
                                $height="400px";
                        else
                                $height="500px";
                ?>
                <pre style="width:99%;height:<?php echo $height?>" cols=180 rows=16 id="source"><?php echo htmlentities($view_src,ENT_QUOTES,"UTF-8")?></pre>
                <input type=hidden id="hide_source" name="source" value=""/>

        <?php }else{ ?>
                <textarea style="width:80%;height:600" cols=180 rows=30 id="source" name="source"><?php echo htmlentities($view_src,ENT_QUOTES,"UTF-8")?></textarea>
        <?php }

        }else{
                echo "<br><h2>指定上传文件：$solution_name</h2>";

        }

	?>
<style>
            .button, input, optgroup, select, textarea {
    font-family: sans-serif;
    font-size: 150%;
    line-height: 1.15;
    margin: 0;
    background: border-box;
}
        #reinfo {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(90px, 1fr));
            gap: 8px;
            margin-top: 10px;
        }

        #reinfo div {
            border-radius: 4px;
            padding: 1px;
            box-shadow: 0 1px 3px rgba(0,0,0,0.08);
            transition: all 0.15s;
            cursor: default;
	    opacity: 0.95;
        }
        </style>
         <div class="row">
            <div class="column" style="display: flex;">
<?php if ( isset($OJ_TEST_RUN) && $OJ_TEST_RUN && $spj!=2 && !$solution_name  ){?>
<div style="
   
     margin-left: 60px;
    width: 40%;
     padding: 14px;
    flex-direction: column;">
        <div style="  
        display: flex;
    border-radius: 8px;
    background-color: rgb(255,255,255,0.4);" id="language_span"><?php echo $MSG_Input?></div>
         <textarea style="width:100%;font-family:monospace" cols=40 rows=5 id="input_text" name="input_text" ><?php echo $view_sample_input?></textarea>
    </div>
    <div style="
   
    width: 40%;
    flex-direction: column;
    ">
         <div style="    display: flex;
   
    border-radius: 8px;
    background-color: rgb(255,255,255,0.4);justify-content: space-between;" id="language_span"><?php echo $MSG_Output ?>
    
   <span class="btn" id=result><?php echo $MSG_STATUS?></span>	
    
    </div>

	<span id='reinfo' style="display:none"></span>
          <textarea style="width:100%;background-color:white;font-family:monospace" 
			  cols=30 rows=5 id="out" name="out" disabled="true" placeholder='<?php echo htmlentities($view_sample_output,ENT_QUOTES,'UTF-8')?>' ></textarea>    
     </div>
<?php }else{  ?>
   <div style="margin-left: 5px; width: 95%; padding: 14px; flex-direction: column;">
	<span id='reinfo' style="display:none"></span>
   </div>
<?php }	 ?>
<?php if (isset($OJ_TEST_RUN)&&$OJ_TEST_RUN && $spj!=2 && !$solution_name  ){?>
        <!--运行按钮-->
            <input style="
             margin-top: 30px;
            margin-left: 15px ;
            width: 7%;background-color: #22ba46a3;border-color: #00fff470;height: 130px;
            " id="TestRun" class="btn btn-info" type=button value="<?php echo $MSG_TR?>" onclick=do_test_run();>
            
            <?php }?>
            
        </div>
 </div>
        </div>
         <input type="hidden" value="0" id="problem_id" name="problem_id"/>
    </form>
<?php if (isset($OJ_BLOCKLY)&&$OJ_BLOCKLY){?>
	<input id="blockly_loader" type=button class="btn" onclick="openBlockly()" value="<?php echo $MSG_BLOCKLY_OPEN?>" style="color:white;background-color:rgb(169,91,128)">
	<input id="transrun" type=button  class="btn" onclick="loadFromBlockly() " value="<?php echo $MSG_BLOCKLY_TEST?>" style="display:none;color:white;background-color:rgb(90,164,139)">
<div id="blockly" class="center">Blockly</div>
<?php }?> 
</form>
</center>
<script type="module" src="<?php echo $OJ_CDN_URL?>sqlite/sqlite3.js"></script>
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
<script language="Javascript" type="text/javascript" src="<?php echo $OJ_CDN_URL?>include/base64.js"></script>
<?php if (!empty($remote_oj)){
                echo "<iframe src=remote.php height=0px width=0px ></iframe>";
      }
?>
<?php if($OJ_ACE_EDITOR){ ?>
<script src="<?php echo $OJ_CDN_URL?>ace/ace.js"></script>
<script src="<?php echo $OJ_CDN_URL?>ace/ext-language_tools.js"></script>
<script>
window.OJ_SUBMIT_EDITOR = {
  lastlang: <?php echo intval($lastlang); ?>,
  isContest: <?php echo isset($id) ? 'false' : 'true'; ?>,
  userId: <?php echo json_encode(isset($_SESSION[$OJ_NAME.'_user_id']) ? htmlentities($_SESSION[$OJ_NAME.'_user_id']) : ''); ?>
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/submit-editor.js"></script>
<script>
window.OJ_ACE_INDENT = <?php echo (isset($OJ_INDENT) && $OJ_INDENT) ? 'true' : 'false'; ?>;
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/submit-ace-tools.js"></script>
<?php }?>
<?php
$countDown = 0;
if (isset($cid) && $cid > 0) {
  $sql = "select unix_timestamp(end_time)-unix_timestamp(now()) from contest where contest_id=?";
  $countStart = pdo_query($sql, $cid);
  if (!empty($countStart)) {
    $countDown = intval($countStart[0][0]);
    if ($countDown < 0) $countDown = 0;
  }
}
?>
<script>
window.OJ_SUBMIT_AI = {
  countDown: <?php echo $countDown; ?>,
  msgLeftTime: <?php echo json_encode($MSG_LeftTime, JSON_UNESCAPED_UNICODE); ?>,
  msgSeconds: <?php echo json_encode($MSG_SECONDS, JSON_UNESCAPED_UNICODE); ?>,
  aiApiUrl: <?php echo json_encode(isset($OJ_AI_API_URL) ? $OJ_AI_API_URL : ''); ?>,
  problemId: <?php echo isset($id) ? intval($id) : 0; ?>
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/submit-ai.js"></script>

  </body>
</html>
<?php //include("template/$OJ_TEMPLATE/footer.php");?>
