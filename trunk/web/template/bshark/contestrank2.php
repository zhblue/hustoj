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
        <?php echo $MSG_STANDING; ?> - <?php echo $OJ_NAME; ?>
    </title>
    <?php require("./template/bshark/header-files.php"); ?>
</head>

<body>
    <?php require("./template/bshark/nav.php"); ?>
    <div class="card" style="margin: 3% 8% 5% 8%">
        <div class="card-body">
            <h2>
                <?php echo $title ?> - <?php echo $MSG_STANDING; ?>(滚榜)
            </h2>
            <a class="ui button blue" href="contestrank.xls.php?cid=<?php echo $cid ?>">下载xls文件</a>
            <table id=rank class="ui center aligned table">
                <thead>
                    <tr class=toprow align=center>
                        <th class="{sorter:'false'}">Rank
                        <th width=10%>User</th>
                        <th>Nick</th>
                        <th>Solved</th>
                        <th>Penalty</th>
                        <?php
                        $rank = 1;
                        for ($i = 0; $i < $pid_cnt; $i++)
                            echo "<th><a href=problem.php?cid=$cid&pid=$i>$PID[$i]</a></th>";
                        echo "</thead>\n<tbody>";
                        if (false)
                            for ($i = 0; $i < $user_cnt; $i++) {
                                echo "<tr>\n";
                                echo "<td>";
                                $uuid = $U[$i]->user_id;
                                $nick = $U[$i]->nick;
                                if ($nick[0] != "*")
                                    echo $rank++;
                                else
                                    echo "*";
                                $usolved = $U[$i]->solved;
                                if (isset($_GET['user_id']) && $uuid == $_GET['user_id'])
                                    echo "<td bgcolor=#ffff77>";
                                else
                                    echo "<td>";
                                echo "<a name=\"$uuid\" href=userinfo.php?user=$uuid>$uuid</a>";
                                echo "<td><a href=userinfo.php?user=$uuid>" . htmlentities($U[$i]->nick, ENT_QUOTES, "UTF-8") . "</a>";
                                echo "<td><a href=status.php?user_id=$uuid&cid=$cid>$usolved</a>";
                                echo "<td>" . sec2str($U[$i]->time);
                                for ($j = 0; $j < $pid_cnt; $j++) {
                                    $bg_color = "eeeeee";
                                    if (isset($U[$i]->p_ac_sec[$j]) && $U[$i]->p_ac_sec[$j] > 0) {
                                        $aa = 0x33 + $U[$i]->p_wa_num[$j] * 32;
                                        $aa = $aa > 0xaa ? 0xaa : $aa;
                                        $aa = dechex($aa);
                                        $bg_color = "$aa" . "ff" . "$aa";
                                        //$bg_color="aaffaa";
                                        if ($uuid == $first_blood[$j]) {
                                            $bg_color = "aaaaff";
                                        }
                                    } else if (isset($U[$i]->p_wa_num[$j]) && $U[$i]->p_wa_num[$j] > 0) {
                                        $aa = 0xaa - $U[$i]->p_wa_num[$j] * 10;
                                        $aa = $aa > 16 ? $aa : 16;
                                        $aa = dechex($aa);
                                        $bg_color = "ff$aa$aa";
                                    }
                                    echo "<td class=well style='background-color:#$bg_color'>";
                                    if (isset($U[$i])) {
                                        if (isset($U[$i]->p_ac_sec[$j]) && $U[$i]->p_ac_sec[$j] > 0)
                                            echo sec2str($U[$i]->p_ac_sec[$j]);
                                        if (isset($U[$i]->p_wa_num[$j]) && $U[$i]->p_wa_num[$j] > 0)
                                            echo "(-" . $U[$i]->p_wa_num[$j] . ")";
                                    }
                                }
                                echo "</tr>\n";
                            }
                        echo "</tbody></table>";
                        ?>
        </div>
    </div>
    <script>
window.OJ_REPLAY = {
  solutions: <?php echo isset($solution_json) ? $solution_json : '[]'; ?>,
  showMetal: true,
  classes: {top: "label yellow ui", second: "ui label", third: "ui label red", rest: "ui label teal"}
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/contest-replay.js"></script>
    <?php require("./template/bshark/footer.php"); ?>
    <?php require("./template/bshark/footer-files.php"); ?>
</body>

</html>