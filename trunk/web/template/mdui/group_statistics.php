<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
if (!isset($path_fix)) { $path_fix = ""; }
$show_title = "$view_title - $OJ_NAME";
if (!isset($path_fix)) { $path_fix = ""; }
$group_name = isset($group_name) ? (string)$group_name : (isset($_GET['group_name']) ? basename((string)$_GET['group_name']) : '');
$pids = isset($pids) ? (string)$pids : '';
$gs_groups = pdo_query("select distinct group_name from users where defunct='N' and expiry_date >= curdate() and group_name is not null and group_name<>''");
$gs_groups = is_array($gs_groups) ? array_column($gs_groups, 'group_name') : array();
$page_title = $view_title ?? ($MSG_GROUP_NAME . $MSG_STATISTICS);
?>
<!DOCTYPE html>
<html lang="cn">
<head>
  <?php include('_includes/head.php'); ?>
</head>
<body class="mdui-drawer-body-left mdui-theme-primary-indigo mdui-theme-accent-indigo mdui-appbar-with-toolbar">
  <?php include('_includes/header.php'); ?>
  <?php include('_includes/sidebar.php'); ?>
  <div class="mdui-container">
    <div class="mdui-card">
      <div class="mdui-card-primary"><div class="mdui-card-primary-title"><?php echo $MSG_GROUP_NAME . $MSG_STATISTICS; ?></div></div>
      <div class="mdui-card-content">
        <form action="group_statistics.php" method="get" style="margin-bottom:12px">
  <label for="group_name"><?php echo $MSG_GROUP_NAME; ?></label>
  <select id="group_name" name="group_name" onchange="this.form.submit()">
    <?php if ($group_name === '') echo '<option value="" selected>请选择</option>'; ?>
    <?php foreach ($gs_groups as $group) { ?>
      <option value="<?php echo htmlentities($group, ENT_QUOTES, 'UTF-8'); ?>" <?php echo ($group === $group_name) ? 'selected' : ''; ?>><?php echo htmlentities($group, ENT_QUOTES, 'UTF-8'); ?></option>
    <?php } ?>
  </select>
  <input type="hidden" name="list" value="<?php echo htmlentities($pids, ENT_QUOTES, 'UTF-8'); ?>">
  <a class="mdui-btn mdui-btn-dense" href="javascript:history.go(-1);">Back</a>
</form>
<?php if (!empty($result)) { ?>
  <div style="overflow:auto">
  <table id="statistics" class="mdui-table" style="width:100%; border:1px solid #ddd">
    <thead>
      <tr>
        <th><?php echo $MSG_USER_ID; ?></th>
        <th><?php echo $MSG_NICK; ?></th>
        <th><?php echo $MSG_AC; ?></th>
        <?php foreach ((array)$pida as $pid) { ?>
          <th><a href="problem.php?id=<?php echo intval($pid); ?>" target="_blank"><?php echo htmlspecialchars((string)($ptitle[$pid] ?? $pid), ENT_QUOTES, 'UTF-8', false); ?></a></th>
        <?php } ?>
      </tr>
    </thead>
    <tbody>
    <?php foreach ((array)$result as $row) { ?>
      <tr>
        <td><a href="userinfo.php?user=<?php echo urlencode($row['user_id']); ?>"><?php echo htmlentities((string)$row['user_id'], ENT_QUOTES, 'UTF-8'); ?></a></td>
        <td><?php echo htmlspecialchars((string)($row['nick'] ?? ''), ENT_QUOTES, 'UTF-8', false); ?></td>
        <?php
          $ac = 0;
          foreach ((array)$pida as $pid) {
              $v = isset($row["P$pid"]) ? $row["P$pid"] : 15;
              if ($v == 4) $ac++;
          }
        ?>
        <td><?php echo $ac; ?></td>
        <?php foreach ((array)$pida as $pid) {
          $v = isset($row["P$pid"]) ? $row["P$pid"] : 15;
          echo '<td>';
          if ($v == 4) echo '<span class="label label-success">AC</span>';
          else if ($v == 15) echo '&nbsp;';
          else echo '<span class="label label-danger">WA</span>';
          echo '</td>';
        } ?>
      </tr>
    <?php } ?>
    </tbody>
  </table>
  </div>
<?php } ?>

      </div>
    </div>
  </div>
  <?php include("template/$OJ_TEMPLATE/js.php"); ?>
</body>
</html>
