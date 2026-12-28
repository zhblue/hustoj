<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">

<head>
	<meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
	<title>
		<?php echo $MSG_SUBMIT; ?> - <?php echo $OJ_NAME; ?>
	</title>
	<?php require("./template/bshark/header-files.php"); ?>
	<style>
		#source {
			width: 100%;
			height: 600px;
			margin: 0;
		}
	</style>
</head>

<body>
	<?php require("./template/bshark/nav.php"); ?>
	<div class="ui container bsharkMain">
		<div class="ui stackable grid">
			<div class="eleven wide column">
				<div class="card" style="display: none; height: 600px;" id="blockly" class="center">Blockly</div>
				<div class="card" style="padding: 0; height: 600px;">
					<div style="">
						<?php if ($OJ_ACE_EDITOR) { ?>
							<pre style="width:100%;height:600px;font-size:15px" cols=180 rows=20
								id="source"><?php echo htmlentities($view_src, ENT_QUOTES, "UTF-8") ?></pre><br>
							<input form="frmSolution" type=hidden id="hide_source" name="source" value="" />
						<?php } else { ?>
							<textarea form="frmSolution" style="width:100%;height:600px" cols=180 rows=20 id="source"
								name="source"><?php echo htmlentities($view_src, ENT_QUOTES, "UTF-8") ?></textarea><br>
						<?php } ?>
					</div>
				</div>
				<?php if (isset($OJ_TEST_RUN) && $OJ_TEST_RUN) { ?>
					<div class="card">
						<div class="card-body">
							<div class="ui two column grid">
								<div class="column">
									<?php echo $MSG_Input ?>:<textarea form="frmSolution" class="form-control"
										style="width:100%" cols=40 rows=5 id="input_text"
										name="input_text"><?php echo $view_sample_input ?></textarea>
								</div>
								<div class="column">
									<?php echo $MSG_Output ?>:
									<textarea form="frmSolution" class="form-control" style="width:100%" cols=10 rows=5
										id="out" name="out" disabled="true"><?php echo $view_sample_output ?></textarea>
								</div>
							</div>
						</div>
					</div>
				<?php } ?>
			</div>

			<div class="five wide column">
				<div class="card">
					<div class="card-body">
						<script src="<?php echo $OJ_CDN_URL ?>include/checksource.js"></script>
						<form id=frmSolution action="submit.php" method="post" onsubmit='do_submit()' class="ui form">
							<?php if (isset($id)) { ?>
								Problem <span class=blue><b><?php echo $id ?></b></span>
								<input id=problem_id type='hidden' value='<?php echo $id ?>' name="id"><br>
							<?php } else {
								//$PID="ABCDEFGHIJKLMNOPQRSTUVWXYZ";
//if ($pid>25) $pid=25;
								?>
								<?php echo $MSG_PROBLEM; ?> <span class=blue><b>
										<?php echo chr($pid + ord('A')) ?>
									</b></span> of <?php echo $MSG_CONTEST; ?> <span class=blue><b>
										<?php echo $cid ?>
									</b></span><br>
								<input id="cid" type='hidden' value='<?php echo $cid ?>' name="cid">
								<input id="pid" type='hidden' value='<?php echo $pid ?>' name="pid">
							<?php } ?>
							<div class="field">
								<label>
									<?php echo $MSG_LANG; ?>
								</label>
								<div class="ui selection dropdown">
									<?php
									$lang_count = count($language_ext);
									if (isset($_GET['langmask']))
										$langmask = $_GET['langmask'];
									else
										$langmask = $OJ_LANGMASK;
									$lang = (~((int) $langmask)) & ((1 << ($lang_count)) - 1);
									$lastlang = 1;
									if (isset($_COOKIE['lastlang']))
										$lastlang = $_COOKIE['lastlang'];
									if ($lastlang == "undefined")
										$lastlang = 1;
									?>
									<input type="hidden" name="language" id="language"
										onChange="reloadtemplate($(this).val());" value="<?php echo $lastlang; ?>">
									<i class="dropdown icon"></i>
									<div class="default text">
										<?php echo $MSG_LANG; ?>
									</div>
									<div class="scrollhint menu">
										<?php
										for ($i = 0; $i < $lang_count; $i++) {
											if ($lang & (1 << $i))
												echo "<div data-value='$i' class='item " . ($lastlang == $i ? "active" : "") . "'>
" . $language_name[$i] . "
</div>";
										}
										?>
									</div>
								</div>
							</div>
							<?php if ($OJ_VCODE) { ?>
								<div class="field">
									<label><?php echo $MSG_VCODE ?></label>
									<input name="vcode" size=4 type=text  autocomplete=off ><img id="vcode" alt="click to change"
										onclick="this.src='vcode.php?'+Math.random()">
								</div>
							<?php } ?>
							<div class="field">
								<input id="Submit" class="ui button primary" type=button
									value="<?php echo $MSG_SUBMIT ?>" onclick="do_submit();">
								<?php if (isset($OJ_ENCODE_SUBMIT) && $OJ_ENCODE_SUBMIT) { ?>
									<input class="ui button green" title="WAF gives you reset ? try this." type=button
										value="Encoded <?php echo $MSG_SUBMIT ?>" onclick="encoded_submit();">
									<input type=hidden id="encoded_submit_mark" name="reverse2" value="reverse" />
								<?php } ?>

								<?php if (isset($OJ_TEST_RUN) && $OJ_TEST_RUN) { ?>
									<input id="TestRun" class="ui button yellow" type=button value="<?php echo $MSG_TR ?>"
										onclick=do_test_run();>
									<span class="btn" id=result>
										<?php echo $MSG_STATUS; ?>
									</span>
								<?php } ?>
								<?php if (isset($OJ_BLOCKLY) && $OJ_BLOCKLY) { ?>
									<input id="blockly_loader" type=button class="ui button red" onclick="openBlockly()"
										value="<?php echo $MSG_BLOCKLY_OPEN ?>">
									<input id="transrun" type=button class="ui button violet" onclick="loadFromBlockly() "
										value="<?php echo $MSG_BLOCKLY_TEST ?>">
								<?php } ?>
							</div>
						</form>
					</div>
				</div>
				<div class="card" style="padding: 0;">
					<div class="ui vertical fluid menu problemAction">
						<a href="<?php if (isset($id)) {
							echo "problem.php?id=$id";
						} else {
							echo "problem.php?cid=$cid&pid=$pid";
						} ?>" class="item" aria-current="true">
							返回<?php echo $MSG_PROBLEM; ?>
						</a>
					</div>
				</div>
			</div>
		</div>
	</div>
	<?php require("./template/bshark/footer.php"); ?>
	<?php require("./template/bshark/footer-files.php"); ?>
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
	<?php if ($OJ_ACE_EDITOR) { ?>
		<script src="ace/ace.js"></script>
		<script src="ace/ext-language_tools.js"></script>
		<script>
window.OJ_SUBMIT_EDITOR_BASIC = {
  lastlang: <?php echo intval($lastlang); ?>,
  autoSave: true,
  isContest: <?php echo isset($id) ? 'false' : 'true'; ?>,
  userId: <?php echo json_encode(isset($_SESSION[$OJ_NAME.'_user_id']) ? htmlentities($_SESSION[$OJ_NAME.'_user_id']) : ''); ?>,
  draftDialog: "swal"
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/submit-editor-basic.js"></script>
	<?php } ?>
	<?php if ($OJ_VCODE) { ?>
	<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/vcode-refresh.js"></script>
	<?php } ?>
</body>

</html>