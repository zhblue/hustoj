<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
          if($pr_flag){
            $show_title="P$id - ".$row['title']." - $OJ_NAME";
          }else{
            $id=$row['problem_id'];
            $show_title="$MSG_PROBLEM ".$PID[$pid].": ".$row['title']." - $OJ_NAME";
          }
?>
<?php include("template/$OJ_TEMPLATE/header.php");?>
<style>
.ace_cursor {
  border-left-width: 1px !important;
  color: #000 !important;
}

#languages-menu::-webkit-scrollbar, #testcase-menu::-webkit-scrollbar {
    width: 0px;
    background: transparent;
}

div[class*=ace_br] {
    border-radius: 0 !important;
}

</style>
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/"?>clipboard.min.js"></script>

<div class="padding ">
<div class="ui center aligned grid">
    <div class="row">
      <h1 class="ui header">
        <?php
          if($pr_flag){
            echo "$id"."：".$row['title'];
            // <%= problem.title %><% if (problem.allowedEdit && !problem.is_public) { %><span class="ui tiny red label">未公开</span><% } %>";
            //echo "<title>$MSG_PROBLEM".$row['problem_id']."--". $row['title']."</title>";
            //echo "<center><h2><strong>$id: ".$row['title']."</strong></h2>";
          }else{
            $id=$row['problem_id'];
            //echo "<title>$MSG_PROBLEM ".$PID[$pid].": ".$row['title']." </title>";
            echo "$MSG_PROBLEM ".$PID[$pid]."：".$row['title'];
          }
          if(intval($row['coin'])>0) for($i=0;$i<min(intval($row['coin']),5);$i++) echo "<span style='color:orange'>✦</span>";
          if($row['defunct']=="Y")
          echo "<span class=\"p-label ui tiny red label\">$MSG_RESERVED</span>";
        ?>
      </h1>
    </div>
      <div class="row" style="margin-top: -15px">
           <span class="ui label"><?php echo "文件提交" ?>：<?php 
if(file_exists($solution_file)){
    echo("<span class='red-bold'>文件名：$filename</span>");
}else{
    echo("<span class='red-bold'>无需freopen</span>");
}
?></span>
<style>
    .red-bold {
    color: red;
    font-weight: bold;
}
</style>
          
	      
	  <span class="ui label" problem_id="<?php echo $id?>" ><?php echo $MSG_Memory_Limit ?>：<span tb="problem" fd="memory_limit"><?php echo $row['memory_limit']; ?></span> MB</span>
          <span class="ui label" problem_id="<?php echo $id?>" ><?php echo $MSG_Time_Limit ?>：<span tb="problem" fd="time_limit"><?php echo $row['time_limit']; ?></span> S</span>
         <!-- <span class="ui label">标准输入输出</span> -->
      </div>
      <div class="row" style="margin-top: -23px">
        <!--   <span class="ui label">题目类型：传统</span> -->
          <span class="ui label"><?php echo $MSG_JUDGE_STYLE ?>：<?php echo array($MSG_NJ,$MSG_SPJ,$MSG_RTJ,$MSG_INTERACT,$MSG_COMMUNICATION)[$row['spj']] ; ?> </span>
          <span class="ui label"><?php echo $MSG_Creator ?>：<span id='creator'></span></span>
      </div>
      <div class="row" style="margin-top: -23px">
          <span class="ui label"><?php echo $MSG_SUBMIT ?>：<?php echo $row['submit']; ?></span>
          <span class="ui label"><?php echo $MSG_SOVLED ?>：<?php echo $row['accepted']; ?></span>
      </div>
</div>  
<div class="ui grid">
  <div class="row" id="submit-buttons"> 
    <div class="column">
      <div class="ui buttons">
		  
          <?php
            if($pr_flag){
              echo "<a id='submit'  class=\"small ui primary button\" href=\"submitpage.php?id=$id\">$MSG_SUBMIT</a>";
              echo "<a class=\"small ui positive button\" href=\"status.php?problem_id=$id\">$MSG_SUBMIT_RECORD</a>";
              echo "<a class=\"small ui primary button\" href=\"problemstatus.php?id=$id\">$MSG_STATISTICS</a>";
              if (isset($OJ_AI_API_URL) && $OJ_AI_API_URL && (!isset($OJ_AI_TUTOR) || $OJ_AI_TUTOR) && empty($OJ_ON_SITE_CONTEST_ID)) echo "<a class=\"small ui teal button ai-tutor-float-trigger\" href=\"ai_tutor.php?pid=$id\" data-ai-tutor-pid=\"$id\">".(isset($MSG_AI_TUTOR)?$MSG_AI_TUTOR:'AI助教')."</a>";
              if (empty($OJ_ON_SITE_CONTEST_ID)) echo "<a class=\"small ui blue button\" href=\"problem_solution.php?pid=$id\">".(isset($MSG_PROBLEM_SOLUTION)?$MSG_PROBLEM_SOLUTION:'题解')."</a>";
              if($OJ_BBS)echo "<a class=\"small ui red button\" href=\"discuss.php?pid=$id\">$MSG_BBS</a>";
            }else{
              echo "<a href=\"contest.php?cid=$cid\" class=\"ui orange button\">$MSG_RETURN_CONTEST</a>";
              if($contest_is_over)
                      echo "<a id='submit'  class=\"small ui primary button\" href=\"submitpage.php?id=$id\">$MSG_SUBMIT</a>";
              else
                      echo "<a id='submit'  class=\"small ui primary button\" href=\"submitpage.php?cid=$cid&pid=$pid&langmask=$langmask\">$MSG_SUBMIT</a>";
              if(isset($_SESSION[$skpre.'_'.'source_browser'])||isset($_SESSION[$skpre.'_'.'administrator'])){
                   echo "<a class=\"small ui positive button\" href=\"status.php?problem_id=$id\">$MSG_GLOBAL$MSG_SUBMIT_RECORD</a>";
              }

              echo "<a class=\"small ui orange button\" href=\"status.php?problem_id=$PID[$pid]&cid=$cid\">$MSG_THIS_CONTEST$MSG_SUBMIT_RECORD</a>";

            }
              if(!file_exists($OJ_DATA."/".$id."/solution.name")) echo "<a class='small ui primary button' href='#' onclick='transform()' role='button'>$MSG_SHOW_OFF</a>";
          ?>

      </div>
     
      <?php
        if ( isset($_SESSION[$skpre.'_'.'administrator']) || isset($_SESSION[$skpre.'_'."p".$row['problem_id']])  ) {  //only  the original editor can edit this  problem
        
        require_once("include/set_get_key.php");
      ?>
      
        <div class="ui buttons right floated">
            <a class="small ui button" href="admin/problem_edit.php?id=<?php echo $id?>&getkey=<?php echo htmlentities($_SESSION[$skpre.'_'.'getkey'])?>"><?php echo $MSG_EDIT.$MSG_PROBLEM?></a>
            <a class="small ui button" href='javascript:phpfm(<?php echo $row['problem_id'];?>)'><?php echo $MSG_TEST_DATA?></a>
        </div>
      <?php }?>
			

<?php
  if (
    !isset($_SESSION[$skpre . '_' . 'administrator']) &&
    !isset($_SESSION[$skpre . '_' . 'contest_creator']) && $OJ_AINO
  ) {
?>
<textarea id="hiddenCopy" style="position:absolute; left:-9999px; top:-9999px;"></textarea>

<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/problem-clipboard-guard.js"></script>
<?php
  }
?>
    </div>
  </div>

  <div class="row">
    <div class="column">
      <h4 class="ui top attached block header"><?php if(!(str_contains($row['description'],"问题描述")|| str_contains($row['description'],$MSG_Description))) echo $MSG_Description?></h4>
      <div id="description" class="ui bottom attached segment font-content">
		<?php if (str_contains($row['description'],"md auto_select")|| str_contains($row['description'],"<svg") ){
                                 echo escape_cpp_headers($row['description']);
                      }else{
                                 echo $OJ_BBCODE_IN_PROBLEM?bbcode_to_html($row['description']):$row['description'] ;
                      }
                ?></div>
	   </div>
  </div>
  <?php if(!(empty($row['input']) || $row['input']=="<span class='md'>\n</span>" )||isset($_GET['spa'])){ ?>
    <div class="row">
      <div class="column">
          <h4 class="ui top attached block header"><?php echo $MSG_Input?></h4>
          <div id='input' class="ui bottom attached segment font-content"><?php echo str_contains($row['input'],"<svg")?$row['input']:($OJ_BBCODE_IN_PROBLEM?bbcode_to_html($row['input']):$row['input']); ?></div>
      </div>
    </div>
  <?php }?>
  <?php if(!(empty($row['output']) || $row['output']=="<span class='md'>\n</span>" )||isset($_GET['spa'])){ ?>
    <div class="row">
        <div class="column">
          <h4 class="ui top attached block header"><?php echo $MSG_Output?></h4>
          <div id='output' class="ui bottom attached segment font-content"><?php echo str_contains($row['output'],"<svg")?$row['output']:($OJ_BBCODE_IN_PROBLEM?bbcode_to_html($row['output']):$row['output']); ?></div>
        </div>
    </div>
  <?php }?>

  <?php
    $sinput=str_replace("<","&lt;",$row['sample_input']);
    $sinput=str_replace(">","&gt;",$sinput);
    $soutput=str_replace("<","&lt;",$row['sample_output']);
    $soutput=str_replace(">","&gt;",$soutput);
  ?>
  <?php if(strlen($sinput)>0 && $sinput!="\n"||isset($_GET['spa'])){ ?>
    <div class="row">
        <div class="column">
          <h4 class="ui top attached block header"><?php echo $MSG_Sample_Input?> 
          </h4>
          <!-- <span class=copy id=\"copyin\" data-clipboard-text=\"".($sinput)."\"><?php echo $MSG_COPY; ?></span> -->
          <div class="ui bottom attached segment font-content">
            <!-- <pre><?php echo ($sinput); ?></pre> -->
            <pre style="margin-top: 0; margin-bottom: 0; "><code id='sinput' class="lang-plain"><?php echo ($sinput); ?></code></pre>
          </div>
        </div>
    </div>
  <?php }?>
  <?php if(strlen($soutput)>0 && $soutput!="\n"||isset($_GET['spa'])){ ?>
    <div class="row">
        <div class="column">
          <h4 class="ui top attached block header"><?php echo $MSG_Sample_Output?>
          </h4>
          <!-- <span class=copy id=\"copyout\" data-clipboard-text=\"".($soutput)."\"><?php echo $MSG_COPY; ?></span> -->
          <div class="ui bottom attached segment font-content">
            <!-- <div class="ui existing segment"> -->
              <pre style="margin-top: 0; margin-bottom: 0; "><code id='soutput' class="lang-plain"><?php echo ($soutput); ?></code></pre>
            <!-- </div> -->
          </div>
        </div>
    </div>
  <?php }
   if(file_exists($OJ_DATA."/".$id."/sample.zip")) echo "<a class='small ui success button' href='download.php?id=$id' role='button'>$MSG_DOWNLOAD $MSG_Sample_Zip</a>";  
  ?>
  <?php if(!(empty($row['hint']) || $row['hint']=="<span class='md'>\n</span>" )||isset($_GET['spa'])){ ?>
    <div class="row">
        <div class="column">
          <h4 class="ui top attached block header"><?php echo $MSG_HINT?></h4>
          <div id='hint' class="ui bottom attached segment font-content hint"><?php echo str_contains($row['hint'],"<svg")?escape_cpp_headers($row['hint']):($OJ_BBCODE_IN_PROBLEM?bbcode_to_html($row['hint']):$row['hint']); ?></div>
        </div>
    </div>
  <?php }?>
  <?php
    $color=array("blue","teal","orange","pink","olive","red","violet","yellow","green","purple");
    $tcolor=0;
  ?>
  <?php if($row['source'] && !isset($_GET['cid']) ){
    $cats=explode(" ",$row['source']);
  ?>
    <div class="row">
      <div class="column">
        <h4 class="ui block header top attached" id="show_tag_title_div" style="margin-bottom: 0; margin-left: -1px; margin-right: -1px; ">
        <?php echo $MSG_SOURCE?>
        </h4>
        <div fd="source" pid="<?php echo $id?>" class="ui bottom attached segment" id="show_tag_div">
          <?php foreach($cats as $cat){
            if(trim($cat)=="") continue;
            $label_theme=$color[$tcolor%count($color)];
            $tcolor++;
            ?>
            <a href="<?php
                if(mb_ereg("^http",$cat))    // remote oj pop links
                        echo htmlentities($cat,ENT_QUOTES,'utf-8').'" target="_blank' ;
                else
                        echo "problemset.php?search=".urlencode(htmlentities($cat,ENT_QUOTES,'utf-8')) ;
            ?>" class="ui medium <?php echo $label_theme; ?> label">
              <?php echo htmlentities($cat,ENT_QUOTES,'utf-8'); ?>
            </a>
          <?php } ?>
        </div>
     
      </div>
    </div>
  <?php } ?>
  
     <div class="ui buttons">

          <?php
            if($pr_flag){
              echo "<a id='submit'  class=\"small ui primary button\" href=\"submitpage.php?id=$id\">$MSG_SUBMIT</a>";
              echo "<a class=\"small ui positive button\" href=\"status.php?problem_id=$id\">$MSG_SUBMIT_RECORD</a>";
              echo "<a class=\"small ui primary button\" href=\"problemstatus.php?id=$id\">$MSG_STATISTICS</a>";
              if (isset($OJ_AI_API_URL) && $OJ_AI_API_URL && (!isset($OJ_AI_TUTOR) || $OJ_AI_TUTOR) && empty($OJ_ON_SITE_CONTEST_ID)) echo "<a class=\"small ui teal button ai-tutor-float-trigger\" href=\"ai_tutor.php?pid=$id\" data-ai-tutor-pid=\"$id\">".(isset($MSG_AI_TUTOR)?$MSG_AI_TUTOR:'AI助教')."</a>";
              if (empty($OJ_ON_SITE_CONTEST_ID)) echo "<a class=\"small ui blue button\" href=\"problem_solution.php?pid=$id\">".(isset($MSG_PROBLEM_SOLUTION)?$MSG_PROBLEM_SOLUTION:'题解')."</a>";
	      if($OJ_BBS)echo "<a class=\"small ui red button\" href=\"discuss.php?pid=$id\">$MSG_BBS</a>";
            }else{
              echo "<a href=\"contest.php?cid=$cid\" class=\"ui orange button\">$MSG_RETURN_CONTEST</a>"; 
              if($contest_is_over)
                        echo "<a id='submit'  class=\"small ui primary button\" href=\"submitpage.php?id=$id\">$MSG_SUBMIT</a>";
              else
                        echo "<a id='submit'  class=\"small ui primary button\" href=\"submitpage.php?cid=$cid&pid=$pid&langmask=$langmask\">$MSG_SUBMIT</a>";
              echo "<a class=\"small ui positive button\" href=\"status.php?problem_id=$PID[$pid]&cid=$cid\">$MSG_SUBMIT_RECORD</a>";
            }
	    if(!file_exists($OJ_DATA."/".$id."/solution.name"))   echo "<a class='small ui primary button' href='#' onclick='transform()' role='button'>$MSG_SHOW_OFF</a>";
          ?>
          
      </div>
</div>
<style>
    #dragButton {
  width: 10px;
  height: 10%;
  background-color: gray;
  position: absolute;
  top:350px;
  left: 0;
  cursor: col-resize; /* 显示可调整宽度的光标 */
}
</style>
  <script>
  window.OJ_PROBLEM_TRANSFORM = {
    spj: <?php echo intval($row['spj']); ?>,
    sid: <?php echo isset($_GET['sid']) ? intval($_GET['sid']) : -1; ?>,
    spa: <?php echo isset($_GET['spa']) ? 'true' : 'false'; ?>
  };
  </script>
  <script src="<?php echo $OJ_CDN_URL.$path_fix?>include/problem-transform.js"></script>
  <script src="<?php echo $OJ_CDN_URL.$path_fix?>include/problem-editor.js"></script>


    
<?php include("template/$OJ_TEMPLATE/footer.php");?>

<link rel="stylesheet" href="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/css/"?>highlight.css">
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/js/"?>highlight.min.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/js/"?>marked.umd.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/js/"?>marked-highlight.umd.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/marked-setup.js"></script>
  <script src="<?php echo $OJ_CDN_URL.$path_fix?>include/problem-admin-edit.js"></script>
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
    'callTransform' => (($row['spj']==2 || isset($_GET['sid']) || (isset($OJ_AUTO_SHOW_OFF)&&$OJ_AUTO_SHOW_OFF)) && !isset($_GET['spa'])),
    'autoSelectOnReady' => ($row['spj']>1),
    'markdownAutoSelectOnReady' => false,
    'markdownAutoSelectAfterParse' => ($row['spj']>1),
    'notesDelay' => 200,
    'autoSelectDelay' => 100
  ), JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES); ?>;
  </script>
  <script src="<?php echo $OJ_CDN_URL.$path_fix?>include/problem-page.js"></script>   


<style>
  .copy {
    position: absolute;
    top: 5px;
    right: 5px;
    background-color: #f1f1f1;
    padding: 5px 10px;
    border-radius: 5px;
    cursor: pointer;
    font-size: 12px;
    z-index: 10;
  }
  .pre-wrapper {
    position: relative;
    display: inline-block;
    width: 100%;
  }
</style>
<script>
window.OJ_COPY_MSG = {
  copy: <?php echo json_encode($MSG_COPY, JSON_UNESCAPED_UNICODE); ?>,
  success: <?php echo json_encode($MSG_COPY.$MSG_SUCCESS, JSON_UNESCAPED_UNICODE); ?>,
  fail: <?php echo json_encode($MSG_COPY.$MSG_FAIL, JSON_UNESCAPED_UNICODE); ?>
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/code-copy.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/ai-tutor-float.js"></script>
<?php if (isset($OJ_MATHJAX)&&$OJ_MATHJAX){?>
    <!--以下为了加载公式的使用而既加入-->
<script>
window.OJ_MATHJAX = {typeset: true, extended: true};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/mathjax-config.js"></script>

<script id="MathJax-script" async src="template/syzoj/js/tex-chtml.js"></script>
<style>
.jumbotron1{
  font-size: 18px;
}
</style>

<?php } ?>
