<?php
require("admin-header.php");

if (!(isset($_SESSION[$skpre . '_administrator']) || isset($_SESSION[$skpre . '_problem_editor']))) {
    exit(1);
}
require_once("../include/problem_solution.inc.php");

if (isset($OJ_LANG)) {
    require_once("../lang/$OJ_LANG.php");
}

$notice = '';
$notice_type = 'success';
$valid_sources = array('admin', 'user', 'ai');

// 审核 / 删除操作（单条与批量）
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_once("../include/check_post_key.php");
    if (isset($_POST['batch_action'])) {
        $batch_act = (string)$_POST['batch_action'];
        $raw_ids = isset($_POST['ids']) && is_array($_POST['ids']) ? $_POST['ids'] : array();
        $ids = array();
        foreach ($raw_ids as $raw_id) {
            $v = intval($raw_id);
            if ($v > 0) $ids[$v] = $v;
        }
        $ids = array_values($ids);
        if (empty($ids)) {
            $notice = '请先勾选要操作的题解。';
            $notice_type = 'warning';
        } else if (!in_array($batch_act, array('approve', 'reject', 'delete'), true)) {
            $notice = '不支持的操作。';
            $notice_type = 'danger';
        } else {
            $done = 0;
            if ($batch_act === 'approve') {
                foreach ($ids as $sid) {
                    $done += intval(pdo_query("UPDATE `problem_solution` SET `status`=1, `update_time`=NOW() WHERE `id`=?", $sid));
                }
                $notice = "已批量通过 {$done} 篇题解。";
            } else if ($batch_act === 'reject') {
                foreach ($ids as $sid) {
                    $done += intval(pdo_query("UPDATE `problem_solution` SET `status`=2, `update_time`=NOW() WHERE `id`=?", $sid));
                }
                $notice = "已批量拒绝 {$done} 篇题解。";
            } else {
                foreach ($ids as $sid) {
                    $done += intval(pdo_query("DELETE FROM `problem_solution` WHERE `id`=?", $sid));
                }
                $notice = "已批量删除 {$done} 篇题解。";
            }
        }
    } else if (isset($_POST['action'], $_POST['id'])) {
        $act = $_POST['action'];
        $sid = intval($_POST['id']);
        if ($sid > 0) {
            if ($act === 'approve') {
                pdo_query("UPDATE `problem_solution` SET `status`=1, `update_time`=NOW() WHERE `id`=?", $sid);
                $notice = "题解 #{$sid} 已审核通过并发布。";
            } else if ($act === 'reject') {
                pdo_query("UPDATE `problem_solution` SET `status`=2, `update_time`=NOW() WHERE `id`=?", $sid);
                $notice = "题解 #{$sid} 已标记为拒绝。";
            } else if ($act === 'delete') {
                pdo_query("DELETE FROM `problem_solution` WHERE `id`=?", $sid);
                $notice = "题解 #{$sid} 已删除。";
            }
        }
    }
}

$filter_pid = isset($_GET['problem_id']) ? intval($_GET['problem_id']) : 0;
$filter_status = isset($_GET['status']) && $_GET['status'] !== '' ? intval($_GET['status']) : -1;
$filter_source = isset($_GET['source']) && in_array($_GET['source'], $valid_sources, true) ? $_GET['source'] : '';
$page = isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1;
$perpage = 25;
$offset = ($page - 1) * $perpage;

$where = array();
$params = array();
if ($filter_pid > 0) {
    $where[] = "s.`problem_id`=?";
    $params[] = $filter_pid;
}
if ($filter_status >= 0) {
    $where[] = "s.`status`=?";
    $params[] = $filter_status;
}
if ($filter_source !== '') {
    $where[] = "s.`source`=?";
    $params[] = $filter_source;
}
$where_sql = empty($where) ? "" : " WHERE " . implode(" AND ", $where);

$cnt_rows = pdo_query("SELECT COUNT(1) AS cnt FROM `problem_solution` s" . $where_sql, ...$params);
$total = (!empty($cnt_rows) && isset($cnt_rows[0]['cnt'])) ? intval($cnt_rows[0]['cnt']) : 0;
$pages = max(1, intval(ceil($total / $perpage)));
if ($page > $pages) $page = $pages;
$offset = ($page - 1) * $perpage;

$rows = pdo_query(
    "SELECT s.*, p.title AS problem_title FROM `problem_solution` s LEFT JOIN `problem` p ON p.problem_id=s.problem_id" .
    $where_sql . " ORDER BY (s.`status`=0) DESC, s.`update_time` DESC, s.`id` DESC LIMIT $offset, $perpage",
    ...$params
);

$status_counts = array(0 => 0, 1 => 0, 2 => 0);
$sc_rows = pdo_query("SELECT `status`, COUNT(1) AS cnt FROM `problem_solution` GROUP BY `status`");
foreach ($sc_rows as $r) {
    $st = intval($r['status']);
    if (isset($status_counts[$st])) $status_counts[$st] = intval($r['cnt']);
}
$source_counts = array('admin' => 0, 'user' => 0, 'ai' => 0);
$src_rows = pdo_query("SELECT `source`, COUNT(1) AS cnt FROM `problem_solution` GROUP BY `source`");
foreach ($src_rows as $r) {
    $src = (string)$r['source'];
    if (isset($source_counts[$src])) $source_counts[$src] = intval($r['cnt']);
}

$query_keep = array();
if ($filter_pid > 0) $query_keep['problem_id'] = $filter_pid;
if ($filter_status >= 0) $query_keep['status'] = $filter_status;
if ($filter_source !== '') $query_keep['source'] = $filter_source;
?>
<title>Problem Solution List</title>
<hr>
<center><h3><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION) ? $MSG_PROBLEM_SOLUTION : '题解'); ?> - <?php echo htmlspecialchars(isset($MSG_LIST) ? $MSG_LIST : '列表'); ?></h3></center>

<div class="container">
<?php if ($notice !== ''): ?>
    <div class="alert alert-<?php echo htmlspecialchars($notice_type); ?>"><?php echo htmlspecialchars($notice); ?></div>
<?php endif; ?>

<div class="row" style="margin-bottom:10px;">
    <div class="col-md-12">
        <a class="btn btn-primary btn-sm" href="problem_solution_edit.php"><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_ADD) ? $MSG_PROBLEM_SOLUTION_ADD : '新增题解'); ?></a>
        <span style="margin-left:12px;">待审核：<strong><?php echo $status_counts[0]; ?></strong></span>
        <span style="margin-left:12px;">已发布：<strong><?php echo $status_counts[1]; ?></strong></span>
        <span style="margin-left:12px;">已拒绝：<strong><?php echo $status_counts[2]; ?></strong></span>
        <span style="margin-left:18px; color:#6b7280;">来源：管理员 <?php echo $source_counts['admin']; ?> / 用户 <?php echo $source_counts['user']; ?> / AI <?php echo $source_counts['ai']; ?></span>
    </div>
</div>

<form class="form-inline" method="get" action="problem_solution_list.php" style="margin-bottom:12px;">
    <div class="form-group">
        <input type="number" name="problem_id" class="form-control input-sm" placeholder="题目ID" value="<?php echo $filter_pid > 0 ? $filter_pid : ''; ?>">
    </div>
    <div class="form-group">
        <select name="status" class="form-control input-sm">
            <option value="" <?php echo $filter_status < 0 ? 'selected' : ''; ?>>全部状态</option>
            <option value="0" <?php echo $filter_status === 0 ? 'selected' : ''; ?>><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_PENDING) ? $MSG_PROBLEM_SOLUTION_PENDING : '待审核'); ?></option>
            <option value="1" <?php echo $filter_status === 1 ? 'selected' : ''; ?>><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_APPROVED) ? $MSG_PROBLEM_SOLUTION_APPROVED : '已发布'); ?></option>
            <option value="2" <?php echo $filter_status === 2 ? 'selected' : ''; ?>><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_REJECTED) ? $MSG_PROBLEM_SOLUTION_REJECTED : '已拒绝'); ?></option>
        </select>
    </div>
    <div class="form-group">
        <select name="source" class="form-control input-sm" id="ps-filter-source">
            <option value="" <?php echo $filter_source === '' ? 'selected' : ''; ?>>全部来源</option>
            <option value="admin" <?php echo $filter_source === 'admin' ? 'selected' : ''; ?>>管理员</option>
            <option value="user" <?php echo $filter_source === 'user' ? 'selected' : ''; ?>>用户</option>
            <option value="ai" <?php echo $filter_source === 'ai' ? 'selected' : ''; ?>>AI</option>
        </select>
    </div>
    <button type="submit" class="btn btn-default btn-sm"><?php echo htmlspecialchars(isset($MSG_SEARCH) ? $MSG_SEARCH : '搜索'); ?></button>
    <span style="margin-left:10px;color:#6b7280;">共 <strong><?php echo $total; ?></strong> 篇</span>
</form>

<form method="post" id="ps-batch-form" style="margin-bottom:10px;"
      onsubmit="return psBatchSubmit(this, event);">
    <?php require("../include/set_post_key.php"); ?>
    <button type="submit" name="batch_action" value="approve" class="btn btn-success btn-sm">批量通过所选</button>
    <button type="submit" name="batch_action" value="reject" class="btn btn-warning btn-sm">批量拒绝所选</button>
    <button type="submit" name="batch_action" value="delete" class="btn btn-danger btn-sm">批量删除所选</button>
    <span style="margin-left:10px;color:#6b7280;" id="ps-batch-hint"></span>
</form>

<table class="table table-bordered table-condensed" style="text-align:center;">
    <thead>
        <tr>
            <th style="width:28px;"><input type="checkbox" id="ps-check-all" title="全选本页"></th>
            <th>ID</th>
            <th>题目</th>
            <th>标题</th>
            <th>作者</th>
            <th>来源</th>
            <th>状态</th>
            <th>更新时间</th>
            <th>操作</th>
        </tr>
    </thead>
    <tbody>
    <?php if (empty($rows)): ?>
        <tr><td colspan="9">暂无题解</td></tr>
    <?php else: ?>
        <?php foreach ($rows as $r):
            $st = intval($r['status']);
            $badge = $st === 1 ? 'label-success' : ($st === 2 ? 'label-danger' : 'label-warning');
            $rid = intval($r['id']);
        ?>
        <tr>
            <td><input type="checkbox" class="ps-row-check" name="ids[]" value="<?php echo $rid; ?>" form="ps-batch-form"></td>
            <td><?php echo $rid; ?></td>
            <td>
                <a href="problem_edit.php?id=<?php echo intval($r['problem_id']); ?>" target="_blank">#<?php echo intval($r['problem_id']); ?></a>
                <?php if (!empty($r['problem_title'])): ?><br><small><?php echo htmlspecialchars($r['problem_title']); ?></small><?php endif; ?>
            </td>
            <td style="text-align:left;">
                <a href="problem_solution_edit.php?id=<?php echo $rid; ?>"><?php echo htmlspecialchars($r['title'] !== '' ? $r['title'] : '（无标题）'); ?></a>
            </td>
            <td><?php echo htmlspecialchars(problem_solution_author_label($r['user_id'])); ?></td>
            <td><?php echo htmlspecialchars(problem_solution_source_label($r['source'])); ?></td>
            <td><span class="label <?php echo $badge; ?>"><?php echo htmlspecialchars(problem_solution_status_label($st)); ?></span></td>
            <td><?php echo htmlspecialchars($r['update_time']); ?></td>
            <td style="white-space:nowrap;">
                <a class="btn btn-xs btn-default" target="_blank" href="../problem_solution.php?id=<?php echo $rid; ?>"><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_VIEW) ? $MSG_PROBLEM_SOLUTION_VIEW : '查看'); ?></a>
                <button type="button" class="btn btn-xs btn-info ps-preview-toggle" data-target="ps-preview-<?php echo $rid; ?>">预览</button>
                <?php if ($st !== 1): ?>
                    <form method="post" style="display:inline;" onsubmit="return true;">
                        <?php require("../include/set_post_key.php"); ?>
                        <input type="hidden" name="id" value="<?php echo $rid; ?>">
                        <input type="hidden" name="action" value="approve">
                        <button type="submit" class="btn btn-xs btn-success"><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_APPROVE) ? $MSG_PROBLEM_SOLUTION_APPROVE : '通过'); ?></button>
                    </form>
                <?php endif; ?>
                <?php if ($st !== 2): ?>
                    <form method="post" style="display:inline;">
                        <?php require("../include/set_post_key.php"); ?>
                        <input type="hidden" name="id" value="<?php echo $rid; ?>">
                        <input type="hidden" name="action" value="reject">
                        <button type="submit" class="btn btn-xs btn-warning"><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_REJECT) ? $MSG_PROBLEM_SOLUTION_REJECT : '拒绝'); ?></button>
                    </form>
                <?php endif; ?>
                <form method="post" style="display:inline;" onsubmit="return confirm('确定删除这篇题解吗？');">
                    <?php require("../include/set_post_key.php"); ?>
                    <input type="hidden" name="id" value="<?php echo $rid; ?>">
                    <input type="hidden" name="action" value="delete">
                    <button type="submit" class="btn btn-xs btn-danger"><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_DELETE) ? $MSG_PROBLEM_SOLUTION_DELETE : '删除'); ?></button>
                </form>
            </td>
        </tr>
        <tr id="ps-preview-<?php echo $rid; ?>" class="ps-preview-row" style="display:none;">
            <td colspan="9" style="text-align:left;background:#f8fafc;">
                <div style="white-space:pre-wrap;line-height:1.65;max-height:360px;overflow:auto;font-family:Consolas,Monaco,monospace;font-size:13px;"><?php echo htmlspecialchars((string)$r['content']); ?></div>
            </td>
        </tr>
        <?php endforeach; ?>
    <?php endif; ?>
    </tbody>
</table>

<?php if ($pages > 1): ?>
<nav class="center">
    <ul class="pagination pagination-sm">
        <?php for ($i = 1; $i <= $pages; $i++):
            $link_q = $query_keep;
            $link_q['page'] = $i;
        ?>
            <li class="<?php echo $i === $page ? 'active' : ''; ?>"><a href="problem_solution_list.php?<?php echo htmlspecialchars(http_build_query($link_q)); ?>"><?php echo $i; ?></a></li>
        <?php endfor; ?>
    </ul>
</nav>
<?php endif; ?>
</div>

<script>
(function () {
  var all = document.getElementById('ps-check-all');
  var checks = Array.prototype.slice.call(document.querySelectorAll('.ps-row-check'));
  var hint = document.getElementById('ps-batch-hint');
  function selectedCount() {
    var n = 0;
    checks.forEach(function (c) { if (c.checked) n++; });
    return n;
  }
  function refresh() {
    var n = selectedCount();
    if (hint) hint.textContent = n > 0 ? ('已选择 ' + n + ' 篇') : '';
    if (all) {
      all.checked = n > 0 && n === checks.length;
      all.indeterminate = n > 0 && n < checks.length;
    }
  }
  if (all) {
    all.addEventListener('change', function () {
      checks.forEach(function (c) { c.checked = all.checked; });
      refresh();
    });
  }
  checks.forEach(function (c) { c.addEventListener('change', refresh); });
  window.psBatchSubmit = function (form, ev) {
    var action = ev && ev.submitter ? ev.submitter.value : '';
    var n = selectedCount();
    if (n === 0) {
      alert('请先勾选要操作的题解。');
      return false;
    }
    if (action === 'delete' && !confirm('确定批量删除所选的 ' + n + ' 篇题解吗？此操作不可恢复。')) {
      return false;
    }
    return true;
  };
  Array.prototype.slice.call(document.querySelectorAll('.ps-preview-toggle')).forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-target');
      var row = document.getElementById(id);
      if (!row) return;
      var show = row.style.display === 'none';
      row.style.display = show ? '' : 'none';
      btn.textContent = show ? '收起' : '预览';
    });
  });
})();
</script>
