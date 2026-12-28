<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
if (!isset($path_fix)) { $path_fix = ""; }
$page_title = $MSG_REVIEW_CONTESTRANK . ' - ' . ($title ?? '');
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
      <div class="mdui-card-primary"><div class="mdui-card-primary-title"><?php echo htmlentities($view_title ?? $MSG_REVIEW_CONTESTRANK, ENT_QUOTES, 'UTF-8'); ?></div></div>
      <div class="mdui-card-content">
    <h3>Contest<?php echo intval($cid); ?> -- <?php echo htmlentities((string)($title ?? ''), ENT_QUOTES, 'UTF-8'); ?> -- <?php echo $MSG_REVIEW_CONTESTRANK; ?></h3>
    <p>
      <button class="mdui-btn mdui-btn-dense" type="button" onclick="$('tr[class!=active]').toggle();"><?php echo $MSG_SHOW; ?>/<?php echo $MSG_HIDE; ?></button>
      <a class="mdui-btn mdui-btn-dense mdui-color-theme-accent" href="contestrank-oi.php?cid=<?php echo intval($cid); ?>"><?php echo $MSG_BACK; ?></a>
    </p>
    <div id="rankdiv" style="overflow:auto">
    <?php if (!empty($user_cnt)) { ?>
      <table class="mdui-table mdui-table-hoverable" style="margin-top:20px">
        <thead>
          <tr class="active">
            <th class="text-center"><?php echo $MSG_STANDING; ?></th>
            <th class="text-center"><?php echo $MSG_USER; ?></th>
            <th class="text-center"><?php echo $MSG_NICK; ?></th>
            <th class="text-center"><?php echo $MSG_SOVLED; ?></th>
            <th class="text-center"><?php echo $MSG_CONTEST_PENALTY; ?></th>
            <th class="text-center"><?php echo isset($MSG_MARK) ? $MSG_MARK : 'Mark'; ?></th>
            <?php for ($i = 0; $i < $pid_cnt; $i++) { ?>
              <th class="text-center"><a href="problem.php?id=<?php echo intval($pida[$i] ?? 0); ?>"><?php echo $PID[$i]; ?></a></th>
            <?php } ?>
          </tr>
        </thead>
        <tbody>
        <?php
        $rank = 1;
        for ($i = 0; $i < $user_cnt; $i++) {
            $uuid = $U[$i]->user_id;
            $nick = $U[$i]->nick;
            $usolved = $U[$i]->solved;
            $rowcls = ($i % 2) ? 'oddrow' : 'evenrow';
            echo "<tr class=\"$rowcls\">";
            echo "<td class=\"text-center\">";
            if ($nick !== '' && $nick[0] != '*') {
                $rank_cls = '';
                if ($rank == 1) $rank_cls = 'label label-warning';
                else if ($rank == 2) $rank_cls = 'label label-info';
                else if ($rank == 3) $rank_cls = 'label label-danger';
                if ($rank_cls !== '') echo "<span class=\"$rank_cls\">" . $rank . "</span>";
                else echo $rank;
                $rank++;
            } else {
                echo "*";
            }
            echo "</td>";
            echo "<td><a href=\"userinfo.php?user=" . htmlentities($uuid, ENT_QUOTES, 'UTF-8') . "\">" . htmlentities($uuid, ENT_QUOTES, 'UTF-8') . "</a></td>";
            echo "<td>" . htmlentities((string)$nick, ENT_QUOTES, 'UTF-8') . "</td>";
            echo "<td><a href=\"status.php?user_id=" . htmlentities($uuid, ENT_QUOTES, 'UTF-8') . "&cid=" . intval($cid) . "\">" . intval($usolved) . "</a></td>";
            echo "<td>" . sec2str($U[$i]->time) . "</td>";
            echo "<td><a href=\"status.php?user_id=" . htmlentities($uuid, ENT_QUOTES, 'UTF-8') . "&cid=" . intval($cid) . "\">" . htmlentities((string)($U[$i]->total ?? ''), ENT_QUOTES, 'UTF-8') . "</a></td>";
            for ($k = 0; $k < $pid_cnt; $k++) {
                $j = isset($pida[$k]) ? $pida[$k] : 0;
                if (isset($U[$i]->p_ac_sec[$j]) && $U[$i]->p_ac_sec[$j] > 0) {
                    $wa = isset($U[$i]->p_wa_num[$j]) ? intval($U[$i]->p_wa_num[$j]) : 0;
                    $r = min(255, 150 + 12 * $wa);
                    $g = min(255, 150 + 8 * $wa);
                    echo "<td style=\"background: rgb($r, 255, $g);\">";
                    if (!empty($first_blood[$j]) && $uuid == $first_blood[$j]) {
                        echo "<span class=\"label label-danger\">1st</span> ";
                    }
                    $rate = isset($U[$i]->p_pass_rate[$j]) ? $U[$i]->p_pass_rate[$j] : 1;
                    echo round($rate * 100, 2) . "<br><small>" . sec2str($U[$i]->p_ac_sec[$j]) . "</small>";
                    echo "</td>";
                } else if (isset($U[$i]->p_wa_num[$j]) && $U[$i]->p_wa_num[$j] > 0) {
                    $wa = intval($U[$i]->p_wa_num[$j]);
                    $g = min(255, 240 - 9 * $wa);
                    $rate = isset($U[$i]->p_pass_rate[$j]) ? $U[$i]->p_pass_rate[$j] : 0;
                    echo "<td style=\"background: rgb(255, $g, $g);\">" . round($rate * 100, 2) . "</td>";
                } else {
                    echo "<td></td>";
                }
            }
            echo "</tr>";
        }
        ?>
        </tbody>
      </table>
    <?php } else { ?>
      <div class="mdui-card-content"><?php echo $MSG_NO_SUBMISSION ?? '暂无选手提交'; ?></div>
    <?php } ?>
    </div>
      </div>
    </div>
  </div>
</body>
</html>
