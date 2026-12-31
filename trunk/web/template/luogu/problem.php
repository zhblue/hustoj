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

<div class="lg-problem">
<section class="lg-card lg-problem-head">
    <div class="lg-problem-head-main">
      <h1 class="lg-problem-title">
        <?php
          if($pr_flag){
            echo "P$id"."：".$row['title'];
          }else{
            $id=$row['problem_id'];
            echo "$MSG_PROBLEM ".$PID[$pid]."：".$row['title'];
          }
          if(intval($row['coin'])>0) for($i=0;$i<min(intval($row['coin']),5);$i++) echo "<span style='color:#f39c11'>✦</span>";
          if($row['defunct']=="Y")
          echo "<span class=\"p-label ui tiny red label\">$MSG_RESERVED</span>";
        ?>
      </h1>
      <div class="lg-problem-meta">
          <span>文件提交：<strong><?php 
if(file_exists($solution_file)){
    echo "$filename";
}else{
    echo "无需 freopen";
}
?></strong></span>
          <span problem_id="<?php echo $id?>" ><?php echo $MSG_Memory_Limit ?>：<strong><span tb="problem" fd="memory_limit"><?php echo $row['memory_limit']; ?></span> MB</strong></span>
          <span problem_id="<?php echo $id?>" ><?php echo $MSG_Time_Limit ?>：<strong><span tb="problem" fd="time_limit"><?php echo $row['time_limit']; ?></span> S</strong></span>
          <span><?php echo $MSG_JUDGE_STYLE ?>：<strong><?php echo array($MSG_NJ,$MSG_SPJ,$MSG_RTJ,$MSG_INTERACT,$MSG_COMMUNICATION)[$row['spj']] ; ?></strong></span>
      </div>
    </div>
    <div class="lg-problem-head-actions" id="submit-buttons">
          <?php
            if($pr_flag){
              echo "<a id='submit' class=\"lg-btn lg-btn-primary\" href=\"submitpage.php?id=$id\">$MSG_SUBMIT</a>";
              echo "<a class=\"lg-btn lg-btn-ghost\" href=\"status.php?problem_id=$id\">$MSG_SUBMIT_RECORD</a>";
              echo "<a class=\"lg-btn lg-btn-ghost\" href=\"problemstatus.php?id=$id\">$MSG_STATISTICS</a>";
              if (isset($OJ_AI_API_URL) && $OJ_AI_API_URL && (!isset($OJ_AI_TUTOR) || $OJ_AI_TUTOR) && empty($OJ_ON_SITE_CONTEST_ID)) echo "<a class=\"lg-btn lg-btn-ghost ai-tutor-float-trigger\" href=\"ai_tutor.php?pid=$id\" data-ai-tutor-pid=\"$id\">".(isset($MSG_AI_TUTOR)?$MSG_AI_TUTOR:'AI助教')."</a>";
              if (empty($OJ_ON_SITE_CONTEST_ID)) echo "<a class=\"lg-btn lg-btn-ghost\" href=\"problem_solution.php?pid=$id\">".(isset($MSG_PROBLEM_SOLUTION)?$MSG_PROBLEM_SOLUTION:'题解')."</a>";
              if($OJ_BBS)echo "<a class=\"lg-btn lg-btn-ghost\" href=\"discuss.php?pid=$id\">$MSG_BBS</a>";
            }else{
              echo "<a href=\"contest.php?cid=$cid\" class=\"lg-btn lg-btn-ghost\">$MSG_RETURN_CONTEST</a>";
              if($contest_is_over)
                      echo "<a id='submit' class=\"lg-btn lg-btn-primary\" href=\"submitpage.php?id=$id\">$MSG_SUBMIT</a>";
              else
                      echo "<a id='submit' class=\"lg-btn lg-btn-primary\" href=\"submitpage.php?cid=$cid&pid=$pid&langmask=$langmask\">$MSG_SUBMIT</a>";
              if(isset($_SESSION[$skpre.'_'.'source_browser'])||isset($_SESSION[$skpre.'_'.'administrator'])){
                   echo "<a class=\"lg-btn lg-btn-ghost\" href=\"status.php?problem_id=$id\">$MSG_GLOBAL$MSG_SUBMIT_RECORD</a>";
              }

              echo "<a class=\"lg-btn lg-btn-ghost\" href=\"status.php?problem_id=$PID[$pid]&cid=$cid\">$MSG_THIS_CONTEST$MSG_SUBMIT_RECORD</a>";

            }
              if(!file_exists($OJ_DATA."/".$id."/solution.name")) echo "<a class='lg-btn lg-btn-ghost' href='#' onclick='transform()' role='button'>$MSG_SHOW_OFF</a>";
          ?>
          <?php
            if ( isset($_SESSION[$skpre.'_'.'administrator']) || isset($_SESSION[$skpre.'_'."p".$row['problem_id']])  ) {
              require_once("include/set_get_key.php");
          ?>
              <a class="lg-btn lg-btn-ghost" href="admin/problem_edit.php?id=<?php echo $id?>&getkey=<?php echo htmlentities($_SESSION[$skpre.'_'.'getkey'])?>"><?php echo $MSG_EDIT.$MSG_PROBLEM?></a>
              <a class="lg-btn lg-btn-ghost" href='javascript:phpfm(<?php echo $row['problem_id'];?>)'><?php echo $MSG_TEST_DATA?></a>
          <?php }?>
    </div>
</section>
<div class="lg-problem-layout">
  <div class="lg-problem-main">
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

  <section class="lg-problem-section">
      <h3 class="lg-section-title"><?php echo $MSG_Description?></h3>
      <div id="description" class="lg-section-body font-content">
		<?php if (str_contains($row['description'],"md auto_select")|| str_contains($row['description'],"<svg") ){
                                 echo escape_cpp_headers($row['description']);
                      }else{
                                 echo $OJ_BBCODE_IN_PROBLEM?bbcode_to_html($row['description']):$row['description'] ;
                      }
                ?></div>
  </section>
  <?php if(!(empty($row['input']) || $row['input']=="<span class='md'>\n</span>" )||isset($_GET['spa'])){ ?>
    <section class="lg-problem-section">
          <h3 class="lg-section-title"><?php echo $MSG_Input?></h3>
          <div id='input' class="lg-section-body font-content"><?php echo str_contains($row['input'],"<svg")?$row['input']:($OJ_BBCODE_IN_PROBLEM?bbcode_to_html($row['input']):$row['input']); ?></div>
    </section>
  <?php }?>
  <?php if(!(empty($row['output']) || $row['output']=="<span class='md'>\n</span>" )||isset($_GET['spa'])){ ?>
    <section class="lg-problem-section">
          <h3 class="lg-section-title"><?php echo $MSG_Output?></h3>
          <div id='output' class="lg-section-body font-content"><?php echo str_contains($row['output'],"<svg")?$row['output']:($OJ_BBCODE_IN_PROBLEM?bbcode_to_html($row['output']):$row['output']); ?></div>
    </section>
  <?php }?>

  <?php
    $sinput=str_replace("<","&lt;",$row['sample_input']);
    $sinput=str_replace(">","&gt;",$sinput);
    $soutput=str_replace("<","&lt;",$row['sample_output']);
    $soutput=str_replace(">","&gt;",$soutput);
  ?>
  <?php if(strlen($sinput)>0 && $sinput!="\n"||isset($_GET['spa'])){ ?>
    <section class="lg-problem-section">
          <h3 class="lg-section-title"><?php echo $MSG_Sample_Input?></h3>
          <pre class="lg-sample"><code id='sinput' class="lang-plain"><?php echo ($sinput); ?></code></pre>
    </section>
  <?php }?>
  <?php if(strlen($soutput)>0 && $soutput!="\n"||isset($_GET['spa'])){ ?>
    <section class="lg-problem-section">
          <h3 class="lg-section-title"><?php echo $MSG_Sample_Output?></h3>
          <pre class="lg-sample"><code id='soutput' class="lang-plain"><?php echo ($soutput); ?></code></pre>
    </section>
  <?php }?>
  <?php if(!(empty($row['hint']) || $row['hint']=="<span class='md'>\n</span>" )||isset($_GET['spa'])){ ?>
    <section class="lg-problem-section">
          <h3 class="lg-section-title"><?php echo $MSG_HINT?></h3>
          <div id='hint' class="lg-section-body font-content hint"><?php echo str_contains($row['hint'],"<svg")?escape_cpp_headers($row['hint']):($OJ_BBCODE_IN_PROBLEM?bbcode_to_html($row['hint']):$row['hint']); ?></div>
    </section>
  <?php }?>
  </div><!-- .lg-problem-main -->

  <aside class="lg-problem-side">
    <section class="lg-card lg-side-card">
      <h3 class="lg-side-title">题目信息</h3>
      <div class="lg-info-row"><span class="lg-info-key">题目编号</span><span class="lg-info-val">P<?php echo $id?></span></div>
      <div class="lg-info-row"><span class="lg-info-key"><?php echo $MSG_SUBMIT?></span><span class="lg-info-val"><a href="status.php?problem_id=<?php echo $id?>"><?php echo $row['submit']; ?></a></span></div>
      <div class="lg-info-row"><span class="lg-info-key"><?php echo $MSG_SOVLED?></span><span class="lg-info-val"><a href="status.php?problem_id=<?php echo $id?>&jresult=4"><?php echo $row['accepted']; ?></a></span></div>
      <div class="lg-info-row"><span class="lg-info-key"><?php echo $MSG_PASS_RATE?></span><span class="lg-info-val"><?php
        $lg_submit = intval($row['submit']);
        $lg_accepted = intval($row['accepted']);
        $lg_rate = $lg_submit > 0 ? round(100 * $lg_accepted / $lg_submit, 2) : 0;
        echo rtrim(rtrim(number_format($lg_rate, 2, '.', ''), '0'), '.'), '%';
      ?></span></div>
      <div class="lg-info-row"><span class="lg-info-key"><?php echo $MSG_Creator?></span><span class="lg-info-val" id='creator'></span></div>
    </section>

  <?php
    $color=array("blue","teal","orange","pink","olive","red","violet","yellow","green","purple");
    $tcolor=0;
  ?>
  <?php if($row['source'] && !isset($_GET['cid']) ){
    $cats=explode(" ",$row['source']);
  ?>
    <section class="lg-card lg-side-card">
      <h3 class="lg-side-title" id="show_tag_title_div"><?php echo $MSG_SOURCE?></h3>
      <div fd="source" pid="<?php echo $id?>" class="lg-side-tags" id="show_tag_div">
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
    </section>
  <?php } ?>

  <?php if(file_exists($OJ_DATA."/".$id."/sample.zip")){ ?>
    <section class="lg-card lg-side-card">
      <h3 class="lg-side-title">附件</h3>
      <div class="lg-side-actions">
        <a class="lg-btn lg-btn-ghost" href="download.php?id=<?php echo $id?>"><?php echo $MSG_DOWNLOAD?> <?php echo $MSG_Sample_Zip?></a>
      </div>
    </section>
  <?php } ?>
  </aside>
</div><!-- .lg-problem-layout -->
</div><!-- .lg-problem -->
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
  <script src="<?php echo $OJ_CDN_URL.$path_fix?>include/problem-transform-lg.js"></script>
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
    'callTransform' => (($row['spj']>1 || isset($_GET['sid']) || (isset($OJ_AUTO_SHOW_OFF)&&$OJ_AUTO_SHOW_OFF)) && !isset($_GET['spa'])),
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

<script id="MathJax-script" async src="template/<?php echo $OJ_TEMPLATE?>/js/tex-chtml.js"></script>
<style>
.jumbotron1{
  font-size: 18px;
}
</style>

<?php } ?>
