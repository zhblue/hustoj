<?php
require("admin-header.php");

if (!(isset($_SESSION[$skpre . '_administrator']) || isset($_SESSION[$skpre . '_problem_editor']))) {
    exit(1);
}
require_once("../include/problem_solution.inc.php");
require_once("../include/markdown_editor.inc.php");

if (isset($OJ_LANG)) {
    require_once("../lang/$OJ_LANG.php");
}

$notice = '';
$error = '';
$id = isset($_GET['id']) ? intval($_GET['id']) : (isset($_POST['id']) ? intval($_POST['id']) : 0);
$problem_id = isset($_GET['pid']) ? intval($_GET['pid']) : 0;

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'save') {
    require_once("../include/check_post_key.php");
    $problem_id = isset($_POST['problem_id']) ? intval($_POST['problem_id']) : 0;
    $title = isset($_POST['title']) ? trim((string)$_POST['title']) : '';
    $content = isset($_POST['content']) ? trim((string)$_POST['content']) : '';
    $status = isset($_POST['status']) ? intval($_POST['status']) : 0;
    if (!in_array($status, array(0, 1, 2), true)) $status = 0;
    $title_len = function_exists('mb_strlen') ? mb_strlen($title, 'UTF-8') : strlen($title);

    $prows = $problem_id > 0 ? pdo_query("SELECT problem_id FROM `problem` WHERE `problem_id`=?", $problem_id) : array();
    if (empty($prows)) {
        $error = '题目ID不存在，请检查后重试。';
    } else if ($title === '') {
        $error = '请填写题解标题。';
    } else if ($title_len > 200) {
        $error = '题解标题不能超过 200 个字符。';
    } else if ($status === 1 && $content === '') {
        $error = '发布题解时内容不能为空。';
    } else {
        if ($id > 0) {
            pdo_query(
                "UPDATE `problem_solution` SET `problem_id`=?, `title`=?, `content`=?, `status`=?, `update_time`=NOW() WHERE `id`=?",
                $problem_id, $title, $content, $status, $id
            );
            $notice = '题解已保存。';
        } else {
            $uid = isset($_SESSION[$skpre . '_user_id']) ? $_SESSION[$skpre . '_user_id'] : 'admin';
            $new_id = intval(pdo_query(
                "INSERT INTO `problem_solution` (`problem_id`,`user_id`,`title`,`content`,`source`,`status`,`create_time`,`update_time`) VALUES (?,?,?,?,'admin',?,NOW(),NOW())",
                $problem_id, $uid, $title, $content, $status
            ));
            if ($new_id > 0) {
                $id = $new_id;
                $notice = '题解已创建。';
            } else {
                $error = '保存失败，请稍后重试。';
            }
        }
    }
}

$row = $id > 0 ? problem_solution_get($id) : false;
if ($row) {
    if ($problem_id <= 0) $problem_id = intval($row['problem_id']);
    if ($error === '' && !isset($title)) {
        $title = $row['title'];
        $content = $row['content'];
        $status = intval($row['status']);
    }
}
if (!isset($title)) $title = '';
if (!isset($content)) $content = '';
if (!isset($status)) $status = 0;

$problem_title = '';
if ($problem_id > 0) {
    $pr = pdo_query("SELECT title FROM `problem` WHERE `problem_id`=?", $problem_id);
    if (!empty($pr) && isset($pr[0]['title'])) $problem_title = $pr[0]['title'];
}

$ai_url = '';
if (!empty($OJ_AI_API_URL)) {
    $ai_url = preg_match('#^https?://#i', $OJ_AI_API_URL) ? $OJ_AI_API_URL : '../' . ltrim($OJ_AI_API_URL, '/');
}
$ps_edit_cfg = array(
    'apiUrl' => $ai_url,
    'ajaxUrl' => '../aiapi/ajax.php',
    'problemId' => $problem_id,
    'articleId' => $id,
    'strings' => array(
        'running' => isset($MSG_PROBLEM_SOLUTION_AI_RUNNING) ? $MSG_PROBLEM_SOLUTION_AI_RUNNING : 'AI 正在生成题解，请稍候…',
        'done' => isset($MSG_PROBLEM_SOLUTION_AI_DONE) ? $MSG_PROBLEM_SOLUTION_AI_DONE : 'AI 题解已生成，页面即将刷新。',
        'failed' => 'AI 生成失败，请稍后重试。',
        'timeout' => '等待超时，请稍后刷新页面查看。',
    ),
);
$ps_edit_cfg_json = json_encode($ps_edit_cfg, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
?>
<title>Problem Solution Edit</title>
<hr>
<center><h3><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_EDIT) ? $MSG_PROBLEM_SOLUTION_EDIT : '编辑题解'); ?></h3></center>

<div class="container">
<?php if ($notice !== ''): ?>
    <div class="alert alert-success"><?php echo htmlspecialchars($notice); ?></div>
<?php endif; ?>
<?php if ($error !== ''): ?>
    <div class="alert alert-danger"><?php echo htmlspecialchars($error); ?></div>
<?php endif; ?>

<form method="post" action="problem_solution_edit.php">
    <input type="hidden" name="action" value="save">
    <input type="hidden" name="id" value="<?php echo intval($id); ?>">
    <?php require("../include/set_post_key.php"); ?>

    <div class="form-group">
        <label>题目ID</label>
        <input type="number" class="form-control" name="problem_id" value="<?php echo $problem_id > 0 ? $problem_id : ''; ?>" required style="width:180px;display:inline-block;">
        <?php if ($problem_title !== ''): ?>
            <a href="problem_edit.php?id=<?php echo intval($problem_id); ?>" target="_blank" style="margin-left:8px;">#<?php echo intval($problem_id); ?> <?php echo htmlspecialchars($problem_title); ?></a>
        <?php endif; ?>
    </div>

    <div class="form-group">
        <label><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_TITLE) ? $MSG_PROBLEM_SOLUTION_TITLE : '题解标题'); ?></label>
        <input type="text" class="form-control" name="title" maxlength="200" required value="<?php echo htmlspecialchars($title); ?>">
    </div>

    <div class="form-group">
        <label><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_STATUS) ? $MSG_PROBLEM_SOLUTION_STATUS : '状态'); ?></label>
        <select name="status" class="form-control" style="width:220px;">
            <option value="0" <?php echo $status === 0 ? 'selected' : ''; ?>><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_PENDING) ? $MSG_PROBLEM_SOLUTION_PENDING : '待审核'); ?></option>
            <option value="1" <?php echo $status === 1 ? 'selected' : ''; ?>><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_APPROVED) ? $MSG_PROBLEM_SOLUTION_APPROVED : '已发布'); ?></option>
            <option value="2" <?php echo $status === 2 ? 'selected' : ''; ?>><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_REJECTED) ? $MSG_PROBLEM_SOLUTION_REJECTED : '已拒绝'); ?></option>
        </select>
    </div>

    <div class="form-group">
        <label><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_CONTENT) ? $MSG_PROBLEM_SOLUTION_CONTENT : '题解内容'); ?></label>
        <textarea class="form-control" name="content" rows="24" data-markdown-editor="1" data-draft-key="solution-admin-<?php echo $id > 0 ? intval($id) : 'new-' . intval($problem_id); ?>" style="font-family:Consolas,Monaco,monospace;line-height:1.6;"><?php echo htmlspecialchars($content); ?></textarea>
    </div>

    <div class="form-group">
        <button type="submit" class="btn btn-primary"><?php echo htmlspecialchars(isset($MSG_SAVE) ? $MSG_SAVE : '保存'); ?></button>
        <a class="btn btn-default" href="problem_solution_list.php">返回列表</a>
        <?php if ($id > 0): ?>
            <a class="btn btn-default" target="_blank" href="../problem_solution.php?id=<?php echo intval($id); ?>"><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_VIEW) ? $MSG_PROBLEM_SOLUTION_VIEW : '查看'); ?></a>
        <?php endif; ?>
        <?php if ($ai_url !== '' && $id > 0 && $problem_id > 0): ?>
            <button type="button" class="btn btn-info" id="ps-ai-btn"><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_AI) ? $MSG_PROBLEM_SOLUTION_AI : 'AI 生成题解'); ?></button>
            <span id="ps-ai-status" style="margin-left:10px;color:#6b7280;"></span>
        <?php elseif ($id <= 0): ?>
            <span class="help-block" style="display:inline;margin-left:10px;">保存题解后可使用 AI 生成内容。</span>
        <?php endif; ?>
    </div>
</form>

<?php if ($row): ?>
    <p class="text-muted">
        作者：<?php echo htmlspecialchars($row['user_id']); ?>
        · 来源：<?php echo htmlspecialchars(problem_solution_source_label($row['source'])); ?>
        · 创建：<?php echo htmlspecialchars($row['create_time']); ?>
        · 更新：<?php echo htmlspecialchars($row['update_time']); ?>
    </p>
<?php endif; ?>
</div>

<script>
window.OJ_PS_EDIT = <?php echo $ps_edit_cfg_json; ?>;
(function () {
  var cfg = window.OJ_PS_EDIT || {};
  var btn = document.getElementById('ps-ai-btn');
  var statusEl = document.getElementById('ps-ai-status');
  if (!btn || !cfg.apiUrl) return;
  var strings = cfg.strings || {};
  function setStatus(t) { if (statusEl) statusEl.textContent = t || ''; }
  function fail(msg) {
    btn.disabled = false;
    setStatus(msg || strings.failed || 'AI 生成失败');
  }
  btn.addEventListener('click', function () {
    if (btn.disabled) return;
    btn.disabled = true;
    setStatus(strings.running || 'AI 正在生成题解，请稍候…');
    var fd = new FormData();
    fd.append('action', 'problem_solution');
    fd.append('problem_id', String(cfg.problemId || 0));
    fd.append('article_id', String(cfg.articleId || 0));
    fetch(cfg.apiUrl, { method: 'POST', body: fd, credentials: 'same-origin' })
      .then(function (r) { return r.text(); })
      .then(function (text) {
        var t = (text || '').trim();
        if (!/^\d+$/.test(t) || parseInt(t, 10) <= 0) {
          fail(t || strings.failed);
          return;
        }
        poll(parseInt(t, 10));
      })
      .catch(function () { fail(strings.failed); });
  });
  function poll(id) {
    var deadline = Date.now() + 180000;
    var timer = setInterval(function () {
      if (Date.now() > deadline) {
        clearInterval(timer);
        fail(strings.timeout || '等待超时');
        return;
      }
      fetch((cfg.ajaxUrl || '../aiapi/ajax.php') + '?id=' + encodeURIComponent(id), { credentials: 'same-origin' })
        .then(function (r) { return r.text(); })
        .then(function (text) {
          var t = (text || '').trim();
          if (t === '' || t === 'waiting') return;
          clearInterval(timer);
          if (/^(AI 任务失败|not your ai answer|login required)/.test(t)) {
            fail(t);
            return;
          }
          setStatus(strings.done || 'AI 题解已生成');
          setTimeout(function () {
            window.location.href = 'problem_solution_edit.php?id=' + encodeURIComponent(cfg.articleId || 0);
          }, 1000);
        })
        .catch(function () { /* 网络抖动，下一轮继续 */ });
    }, 2000);
  }
})();
</script>
<?php echo oj_markdown_editor_assets('../'); ?>
