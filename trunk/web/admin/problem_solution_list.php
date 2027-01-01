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

// 审核 / 删除操作
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action'], $_POST['id'])) {
    require_once("../include/check_post_key.php");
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

$filter_pid = isset($_GET['problem_id']) ? intval($_GET['problem_id']) : 0;
$filter_status = isset($_GET['status']) && $_GET['status'] !== '' ? intval($_GET['status']) : -1;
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
?>
<title>Problem Solution List</title>
<hr>
<center><h3><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION) ? $MSG_PROBLEM_SOLUTION : '题解'); ?> - <?php echo htmlspecialchars(isset($MSG_LIST) ? $MSG_LIST : '列表'); ?></h3></center>

<div class="container">
<?php if ($notice !== ''): ?>
    <div class="alert alert-success"><?php echo htmlspecialchars($notice); ?></div>
<?php endif; ?>

<div class="row" style="margin-bottom:10px;">
    <div class="col-md-8">
        <a class="btn btn-primary btn-sm" href="problem_solution_edit.php"><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_ADD) ? $MSG_PROBLEM_SOLUTION_ADD : '新增题解'); ?></a>
        <span style="margin-left:12px;">待审核：<strong><?php echo $status_counts[0]; ?></strong></span>
        <span style="margin-left:12px;">已发布：<strong><?php echo $status_counts[1]; ?></strong></span>
        <span style="margin-left:12px;">已拒绝：<strong><?php echo $status_counts[2]; ?></strong></span>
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
    <button type="submit" class="btn btn-default btn-sm"><?php echo htmlspecialchars(isset($MSG_SEARCH) ? $MSG_SEARCH : '搜索'); ?></button>
</form>

<table class="table table-bordered table-condensed" style="text-align:center;">
    <thead>
        <tr>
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
        <tr><td colspan="8">暂无题解</td></tr>
    <?php else: ?>
        <?php foreach ($rows as $r):
            $st = intval($r['status']);
            $badge = $st === 1 ? 'label-success' : ($st === 2 ? 'label-danger' : 'label-warning');
        ?>
        <tr>
            <td><?php echo intval($r['id']); ?></td>
            <td>
                <a href="problem_edit.php?id=<?php echo intval($r['problem_id']); ?>" target="_blank">#<?php echo intval($r['problem_id']); ?></a>
                <?php if (!empty($r['problem_title'])): ?><br><small><?php echo htmlspecialchars($r['problem_title']); ?></small><?php endif; ?>
            </td>
            <td style="text-align:left;">
                <a href="problem_solution_edit.php?id=<?php echo intval($r['id']); ?>"><?php echo htmlspecialchars($r['title'] !== '' ? $r['title'] : '（无标题）'); ?></a>
            </td>
            <td><?php echo htmlspecialchars(problem_solution_author_label($r['user_id'])); ?></td>
            <td><?php echo htmlspecialchars(problem_solution_source_label($r['source'])); ?></td>
            <td><span class="label <?php echo $badge; ?>"><?php echo htmlspecialchars(problem_solution_status_label($st)); ?></span></td>
            <td><?php echo htmlspecialchars($r['update_time']); ?></td>
            <td style="white-space:nowrap;">
                <a class="btn btn-xs btn-default" target="_blank" href="../problem_solution.php?id=<?php echo intval($r['id']); ?>"><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_VIEW) ? $MSG_PROBLEM_SOLUTION_VIEW : '查看'); ?></a>
                <?php if ($st !== 1): ?>
                    <form method="post" style="display:inline;" onsubmit="return true;">
                        <?php require("../include/set_post_key.php"); ?>
                        <input type="hidden" name="id" value="<?php echo intval($r['id']); ?>">
                        <input type="hidden" name="action" value="approve">
                        <button type="submit" class="btn btn-xs btn-success"><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_APPROVE) ? $MSG_PROBLEM_SOLUTION_APPROVE : '通过'); ?></button>
                    </form>
                <?php endif; ?>
                <?php if ($st !== 2): ?>
                    <form method="post" style="display:inline;">
                        <?php require("../include/set_post_key.php"); ?>
                        <input type="hidden" name="id" value="<?php echo intval($r['id']); ?>">
                        <input type="hidden" name="action" value="reject">
                        <button type="submit" class="btn btn-xs btn-warning"><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_REJECT) ? $MSG_PROBLEM_SOLUTION_REJECT : '拒绝'); ?></button>
                    </form>
                <?php endif; ?>
                <form method="post" style="display:inline;" onsubmit="return confirm('确定删除这篇题解吗？');">
                    <?php require("../include/set_post_key.php"); ?>
                    <input type="hidden" name="id" value="<?php echo intval($r['id']); ?>">
                    <input type="hidden" name="action" value="delete">
                    <button type="submit" class="btn btn-xs btn-danger"><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_DELETE) ? $MSG_PROBLEM_SOLUTION_DELETE : '删除'); ?></button>
                </form>
            </td>
        </tr>
        <?php endforeach; ?>
    <?php endif; ?>
    </tbody>
</table>

<?php if ($pages > 1): ?>
<nav class="center">
    <ul class="pagination pagination-sm">
        <?php for ($i = 1; $i <= $pages; $i++): ?>
            <li class="<?php echo $i === $page ? 'active' : ''; ?>"><a href="problem_solution_list.php?page=<?php echo $i; ?>&problem_id=<?php echo $filter_pid; ?>&status=<?php echo $filter_status >= 0 ? $filter_status : ''; ?>"><?php echo $i; ?></a></li>
        <?php endfor; ?>
    </ul>
</nav>
<?php endif; ?>
</div>
