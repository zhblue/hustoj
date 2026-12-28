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
    <?php $page_title = "提交"; ?>
    <?php include('_includes/head.php') ?>
    <style>
    #source {
        width: 90%;
        height: 600px;
    }
    </style>
</head>

<body class="mdui-drawer-body-left mdui-theme-primary-indigo mdui-theme-accent-indigo mdui-appbar-with-toolbar">
    <?php include('_includes/header.php'); ?>
    <?php include('_includes/sidebar.php'); ?>
    <div class="mdui-container">
        <div class="mdui-card">
            <center>
                <script src="include/checksource.js"></script>
                <div class="mdui-card-primary">
                    <div class="mdui-card-primary-title">提交代码</div>
                    <div class="mdui-card-primary-subtitle">题目编号：<?php echo isset($id) ? $id : chr($pid+ord('A')) . "(Contest " . $cid . ")" ; ?></div>
                </div>
                <div class="mdui-card-content">
                    <form id="frmSolution" action="submit.php" method="post" onsubmit='do_submit()'>
                        <?php if (isset($id)){?>
                            <input id="problem_id" type="hidden" value="<?php echo $id; ?>" name="id">
                        <?php } else { ?>
                            <input id="cid" type="hidden" value="<?php echo $cid?>" name="cid">
                            <input id="pid" type="hidden" value="<?php echo $pid?>" name="pid">
                        <?php }?>

                        <span id="language_span">语言：
                            <select id="language" class="mdui-select"
                                name="language" onChange="reloadtemplate($(this).val());">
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
                                        echo"<option value=$i ".( $lastlang==$i?"selected":"").">".$language_name[$i]."</option>";
                                    }
                                ?>
                            </select>
                        </span>

                        <?php if($OJ_ACE_EDITOR) { ?>
                            <pre style="width: 90%; height: 600; font-size: 13pt;" cols=180 rows=20
                                id="source"><?php echo htmlentities($view_src,ENT_QUOTES,"UTF-8")?></pre>
                            <input type=hidden id="hide_source" name="source" value="" />
                        <?php } else { ?>
                            <textarea style="width:80%; height:600" cols=180 rows=20 id="source"
                                name="source"><?php echo htmlentities($view_src,ENT_QUOTES,"UTF-8")?></textarea>
                        <?php }?>

                        <?php if (isset($OJ_TEST_RUN) && $OJ_TEST_RUN){?>
                            <div class="mdui-row-sm-1 mdui-row-md-2 mdui-m-a-2" style="width: 80%; text-align: left;">
                                <div class="mdui-col mdui-textfield mdui-textfield-floating-label">
                                    <label class="mdui-textfield-label">输入</label>
                                    <textarea id="input_text" name="input_text" class="mdui-textfield-input"><?php echo $view_sample_input?></textarea>
                                </div>
                                <div class="mdui-col mdui-textfield mdui-textfield-floating-label">
                                    <label class="mdui-textfield-label">输出</label>
                                    <textarea id="out" name="out" class="mdui-textfield-input" disabled>SHOULD BE:<?php echo $view_sample_output?></textarea>
                                </div>
                            </div>
                        <?php } ?>

                        <?php if($OJ_VCODE) {?>
                            <div>
                                <div class="mdui-textfield mdui-textfield-floating-label" style="max-width: 200px; text-align: left; display: inline-block;">
                                    <label class="mdui-textfield-label">验证码</label>
                                    <input id="vcode-input" class="mdui-textfield-input" name="vcode" type="text" autocomplete=off  required>
                                    <div class="mdui-textfield-error">请输入验证码</div>
                                </div>
                                <img id="vcode" alt="click to change" class="mdui-m-b-4 mdui-m-x-3" onclick="this.src='vcode.php?'+Math.random()">
                            </div>
                        <?php } ?>

                        <div class="mdui-card-actions">
                            <div class="mdui-float-right" style="display: inline-block;">
                            <?php if (isset($OJ_ENCODE_SUBMIT) && $OJ_ENCODE_SUBMIT) {?>
                                <input  type="hidden" id="encoded_submit_mark" name="reverse2" value="reverse">
                                <button type="button" class="mdui-btn mdui-ripple mdui-color-teal-500" onclick="encoded_submit();">提交</button>
                            <?php } else { ?>
                                <button type="button" class="mdui-btn mdui-ripple mdui-color-teal-500" onclick="do_submit();">提交</button>
                            <?php } ?>
                            </div>
                            <?php if (isset($OJ_TEST_RUN)&&$OJ_TEST_RUN){?>
                                <div class="mdui-float-left" style="display: inline-block;">
                                    <button id="TestRun" class="mdui-btn mdui-ripple mdui-color-deep-purple" type="button"
                                        onclick="do_test_run()">自测调试</button>
                                    <div id="spinner" class="mdui-spinner" style="display: none; margin-bottom: -10px;"></div>
                                    <span id="result"></span>
                                </div>
                            <?php }?>
                        </div>
                    </form>
                </div>
            </center>
        </div>
    </div>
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
  lastlang: <?php echo intval(isset($lastlang) ? $lastlang : 0); ?>,
  fancyMp3: <?php echo json_encode(isset($OJ_FANCY_MP3) ? $OJ_FANCY_MP3 : ''); ?>,
  breakTimeMsg: <?php echo json_encode(str_replace("10", (isset($OJ_SUBMIT_COOLDOWN_TIME) ? $OJ_SUBMIT_COOLDOWN_TIME : 10), $MSG_BREAK_TIME), JSON_UNESCAPED_UNICODE); ?>,
  noipKeyword: <?php echo json_encode(isset($OJ_NOIP_KEYWORD) ? $OJ_NOIP_KEYWORD : ''); ?>,
  submitSuccessLockMsg: <?php echo json_encode(isset($MSG_SUBMIT) ? $MSG_SUBMIT : '' . (isset($MSG_SUCCESS) ? $MSG_SUCCESS : '') . (isset($contest_locks[4]) ? $contest_locks[4] : ''), JSON_UNESCAPED_UNICODE); ?>,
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
  vcodeSelector: <?php echo $OJ_VCODE ? json_encode('#vcode-input') : "''"; ?>,
  vcodeMsg: <?php echo json_encode('请输入验证码！', JSON_UNESCAPED_UNICODE); ?>,
  alertStyle: "mdui",
  longLoginRefresh: <?php echo (isset($OJ_LONG_LOGIN) && $OJ_LONG_LOGIN && isset($_COOKIE[$OJ_NAME."_user"]) && isset($_COOKIE[$OJ_NAME."_check"])) ? 'true' : 'false'; ?>,
  minSourceLen: 5,
  shortSourceMsg: <?php echo json_encode('这么短的代码能行吗？', JSON_UNESCAPED_UNICODE); ?>,
  spinner: "#spinner",
  confirmReloadMsg: <?php echo (isset($OJ_APPENDCODE) && $OJ_APPENDCODE) ? json_encode($MSG_LOAD_TEMPLATE_CONFIRM, JSON_UNESCAPED_UNICODE) : '""'; ?>,
  msgSubmit: <?php echo json_encode(isset($MSG_SUBMIT) ? $MSG_SUBMIT : '提交', JSON_UNESCAPED_UNICODE); ?>,
  msgTR: <?php echo json_encode(isset($MSG_TR) ? $MSG_TR : '自测调试', JSON_UNESCAPED_UNICODE); ?>
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/submit-page.js"></script>

    <script src="/include/base64.js"></script>

    <?php if($OJ_ACE_EDITOR){ ?>
        <?php if(isset($MDUI_OFFLINE) && $MDUI_OFFLINE) { ?>
               <script src="<?php echo $OJ_CDN_URL?>ace/ace.js"></script>
               <script src="<?php echo $OJ_CDN_URL?>ace/ext-language_tools.js"></script>
        <script>
                if (window.ace && window.ace.config) {
                    ace.config.set('basePath', '<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE"; ?>/assets/ace/');
                }
            </script>
        <?php } else { ?>
            <script src="https://cdn.jsdelivr.net/npm/ace-builds@1.4.12/src-noconflict/ace.min.js"></script>
            <script src="https://cdn.jsdelivr.net/npm/ace-builds@1.4.12/src-noconflict/ext-language_tools.min.js"></script>
            <script>
                if (window.ace && window.ace.config) {
                    ace.config.set('basePath', 'https://cdn.jsdelivr.net/npm/ace-builds@1.4.12/src-min-noconflict/');
                }
            </script>
        <?php } ?>
        <script>
window.OJ_SUBMIT_EDITOR_BASIC = {
  lastlang: <?php echo intval(isset($lastlang) ? $lastlang : 0); ?>,
  theme: "ace/theme/chrome",
  fontSize: "20px",
  liveAutocompletion: false
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/submit-editor-basic.js"></script>
    <?php }?>

    <?php if ($OJ_VCODE) { ?>
    <script>
        document.addEventListener('DOMContentLoaded', (event) => { $("#vcode").attr("src", "vcode.php?" + Math.random()); });
    </script>
    <?php } ?>
</body>

</html>
