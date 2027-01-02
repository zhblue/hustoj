<?php
require_once("admin-header.php");
require_once("../include/audit_log.inc.php");

if (!isset($_SESSION[$skpre . '_administrator'])) {
    echo "<div style='padding:20px;'>仅管理员可查看操作审计日志。</div>";
    exit(1);
}

function al_e($s) {
    return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
}

$dates = audit_log_list_files();
$date = isset($_GET['date']) ? preg_replace('/[^0-9]/', '', (string)$_GET['date']) : '';
if (strlen($date) === 8 && ctype_digit($date)) {
    // ok
} elseif (!empty($dates)) {
    $date = $dates[0];
} else {
    $date = date('Ymd');
}
$filter_action = isset($_GET['action']) ? trim((string)$_GET['action']) : '';
$filter_user = isset($_GET['user']) ? trim((string)$_GET['user']) : '';
$limit = isset($_GET['limit']) ? intval($_GET['limit']) : 300;
if ($limit < 10 || $limit > 2000) $limit = 300;

$log_dir = audit_log_dir(false);
$entries = audit_log_read($date, $limit);
$filtered = array();
foreach ($entries as $e) {
    if ($filter_action !== '' && stripos(isset($e['action']) ? (string)$e['action'] : '', $filter_action) === false) continue;
    if ($filter_user !== '' && stripos(isset($e['user']) ? (string)$e['user'] : '', $filter_user) === false) continue;
    $filtered[] = $e;
}
?>
<title>Audit Log</title>
<hr>
<center><h3>操作审计日志</h3></center>

<div class="container">
    <p class="text-muted" style="margin-bottom:10px;">
        日志目录：<code><?php echo al_e($log_dir !== '' ? $log_dir : '(不可用)'); ?></code>
        <span style="margin-left:12px;">文件：<code>audit_<?php echo al_e($date); ?>.log</code></span>
        <span style="margin-left:12px;">共读取最近 <?php echo intval($limit); ?> 条，符合条件 <?php echo count($filtered); ?> 条</span>
    </p>

    <?php if (!empty($dates)): ?>
    <div style="margin-bottom:10px;">
        可用日期：
        <?php foreach (array_slice($dates, 0, 30) as $d): ?>
            <a class="btn btn-xs <?php echo $d === $date ? 'btn-primary' : 'btn-default'; ?>" href="audit_log.php?date=<?php echo al_e($d); ?>"><?php echo al_e(substr($d, 0, 4) . '-' . substr($d, 4, 2) . '-' . substr($d, 6, 2)); ?></a>
        <?php endforeach; ?>
    </div>
    <?php endif; ?>

    <form class="form-inline" method="get" action="audit_log.php" style="margin-bottom:12px;">
        <input type="hidden" name="date" value="<?php echo al_e($date); ?>">
        <div class="form-group">
            <input type="text" name="action" class="form-control input-sm" placeholder="操作类型包含…" value="<?php echo al_e($filter_action); ?>">
        </div>
        <div class="form-group">
            <input type="text" name="user" class="form-control input-sm" placeholder="操作用户包含…" value="<?php echo al_e($filter_user); ?>">
        </div>
        <div class="form-group">
            <select name="limit" class="form-control input-sm">
                <?php foreach (array(100, 300, 500, 1000, 2000) as $n): ?>
                    <option value="<?php echo $n; ?>" <?php echo $limit === $n ? 'selected' : ''; ?>>最近 <?php echo $n; ?> 条</option>
                <?php endforeach; ?>
            </select>
        </div>
        <button type="submit" class="btn btn-default btn-sm">筛选</button>
    </form>

    <table class="table table-bordered table-condensed" style="font-size:13px;">
        <thead>
            <tr>
                <th style="width:140px;">时间</th>
                <th style="width:100px;">用户</th>
                <th style="width:110px;">IP</th>
                <th style="width:140px;">操作</th>
                <th style="width:180px;">对象</th>
                <th style="width:60px;">结果</th>
                <th>详情</th>
            </tr>
        </thead>
        <tbody>
        <?php if (empty($filtered)): ?>
            <tr><td colspan="7" style="text-align:center;">该日期没有符合条件的审计记录</td></tr>
        <?php else: foreach ($filtered as $e): ?>
            <tr>
                <td><?php echo al_e(isset($e['time']) ? $e['time'] : ''); ?></td>
                <td><?php echo al_e(isset($e['user']) ? $e['user'] : ''); ?></td>
                <td><?php echo al_e(isset($e['ip']) ? $e['ip'] : ''); ?></td>
                <td><?php echo al_e(isset($e['action']) ? $e['action'] : ''); ?></td>
                <td><?php echo al_e(isset($e['target']) ? $e['target'] : ''); ?></td>
                <td><?php echo al_e(isset($e['result']) ? $e['result'] : ''); ?></td>
                <td style="text-align:left;">
                    <?php if (isset($e['detail']) && $e['detail'] !== '' && $e['detail'] !== null):
                        $detail_text = is_array($e['detail']) ? json_encode($e['detail'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : (string)$e['detail'];
                        if (strlen($detail_text) > 500) $detail_text = substr($detail_text, 0, 500) . '…';
                    ?>
                        <code style="white-space:pre-wrap;word-break:break-all;background:transparent;padding:0;color:#374151;"><?php echo al_e($detail_text); ?></code>
                    <?php endif; ?>
                </td>
            </tr>
        <?php endforeach; endif; ?>
        </tbody>
    </table>
</div>
