<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
$show_title="Contest".$view_cid." - ".$view_title." - $OJ_NAME"; ?>
<?php include("template/$OJ_TEMPLATE/header.php");?>
<style>
.ui.label.pointing.below.left::before {
    left: 12%;
}

.ui.label.pointing.below.right::before {
    left: 88%;
}

.ui.label.pointing.below.left {
    margin-bottom: 0;
}

.ui.label.pointing.below.right {
    margin-bottom: 0;
    float: right;
}

#back_to_contest {
    display: none;
}
</style>

<div class="padding">
    <div class="lg-page-head">
        <h1><?php echo $view_title ?></h1>
        <p>比赛编号 #<?php echo $view_cid?> · <?php echo $view_start_time?> ~ <?php echo $view_end_time?></p>
    </div>

    <div id="timer-progress" class="ui tiny indicating progress success" data-percent="50">
        <div class="bar" style="width: 0%; transition-duration: 300ms;"></div>
    </div>

    <div class="ui grid">
        <div class="row">
            <div class="column">
                <div class="ui buttons">
                    <a class="ui small primary button" href="contestrank.php?cid=<?php echo $view_cid?>">ACM<?php echo $MSG_STANDING?></a>
                    <a class="ui small teal button" href="contest_clarification.php?cid=<?php echo $view_cid?>">提问</a>
                    <a class="ui small button" href="contestrank-oi.php?cid=<?php echo $view_cid?>">OI<?php echo $MSG_STANDING?></a>
                    <a class="ui small button" href="status.php?cid=<?php echo $view_cid?>"><?php echo $MSG_STATUS?></a>
                    <!-- <a class="ui small pink button" href="conteststatistics.php?cid=<?php echo $view_cid?>"><?php echo $MSG_STATISTICS?></a> -->
                </div>
                <div class="ui buttons right floated">

                    <?php
          if ($now>$end_time)
          echo "<span class=\"ui small button grey\">$MSG_Ended</span>";
          else if ($now<$start_time)
          echo "<span class=\"ui small button red\">$MSG_Contest_Pending</span>";
          else
          echo "<span class=\"ui small button green\">$MSG_Running</span>";
          ?>
                    <?php
          if ($view_private=='0')
          echo "<span class=\"ui small button blue\">$MSG_Public</span>";
          else
          echo "<span class=\"ui small button pink\">$MSG_Private</span>";
          ?>
        <?php if(isset($_SESSION[$skpre.'_'.'administrator']) || isset($_SESSION[$skpre.'_m'.$cid ])) {?>
          <a href="suspect_list.php?cid=<?php echo $view_cid?>" class="ui small blue button"><?php echo $MSG_IP_VERIFICATION?></a>
          <a href="user_set_ip.php?cid=<?php echo $view_cid?>" class="ui small green button"><?php echo $MSG_SET_LOGIN_IP?></a>
          <a target="_blank" href="../../admin/contest_edit.php?cid=<?php echo $view_cid?>" class="ui small red button"><?php echo "$MSG_EDIT"?></a>
          <a target="_blank" href="group_statistics.php?list=<?php echo $pids?>" class="ui small blue button"><?php echo "$MSG_GROUP_NAME $MSG_STATISTICS"?></a>
        <?php } ?>

                    <span class="ui small button"><?php echo $MSG_Server_Time ?>:<span id=nowdate><?php echo date("Y-m-d H:i:s")?></span></span>
                </div>
            </div>
        </div>
        <?php if($view_description){ ?>
        <div class="row">
            <div class="column">
                <h4 class="ui top attached block header"><?php echo $MSG_Contest_Infomation ?></h4>
                <div class="ui bottom attached segment font-content">
                    <?php echo $view_description?>
                </div>
            </div>
        </div>
        <?php } ?>
        <div class="row">
            <div class="column">
                <div class="table-scroll">
                <table class="ui unstackable selectable celled table">
                    <thead>
                        <tr>
                            <th class="one wide" style="text-align: center">
                                    <?php if(isset($_SESSION[$skpre.'_'.'user_id'])) echo "状态" ?>
                            </th>
                            <th class="two wide" style="text-align: center"><?php echo $MSG_PROBLEM_ID ?></th>
                            <th><?php echo $MSG_TITLE ?></th>
                            <!-- <th><?php //echo $MSG_SOURCE ?></th>  -->
                            <th class="one wide center aligned"><?php echo $MSG_AC ?></th>
                            <th class="one wide center aligned"><?php echo $MSG_SUBMIT_NUM ?></th>
                        </tr>
                    </thead>
                    <tbody>
                   
                        <?php
                        foreach($view_problemset as $row){
                          echo "<tr>";
                          foreach($row as $table_cell){
                            echo "<td>".$table_cell."</td>";
                          }
                          echo "</tr>";
                        }
                        ?>
                       
                    </tbody>
                </table>
                </div>
            </div>
        </div>
    </div>
</div>

<script>
window.OJ_CONTEST_TIMER = {
  start: <?php echo intval(strtotime($view_start_time)); ?>,
  total: <?php echo intval(strtotime($view_end_time) - strtotime($view_start_time)); ?>
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/contest-timer.js"></script>
<script src="include/sortTable.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/js/"?>marked.min.js"></script>
<script>
window.OJ_SERVER_TIME = "<?php echo date("Y/m/d H:i:s")?>";
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/server-clock.js"></script>
<?php if(isset($time_left)){ ?>
<script>
window.OJ_CONTEST_COUNTDOWN = {
  timeLeft: <?php echo intval($time_left); ?>,
  msgLeft: <?php echo json_encode($MSG_LeftTime, JSON_UNESCAPED_UNICODE); ?>,
  msgMinutes: <?php echo json_encode($MSG_MINUTES, JSON_UNESCAPED_UNICODE); ?>,
  msgSeconds: <?php echo json_encode($MSG_SECONDS, JSON_UNESCAPED_UNICODE); ?>
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/contest-countdown.js"></script>
<?php } ?>
<script>
window.OJ_MARKDOWN = {
  selector: ".md",
  useText: false,
  async: true,
  sampleInputLabel: <?php echo json_encode($MSG_Input, JSON_UNESCAPED_UNICODE); ?>,
  sampleOutputLabel: <?php echo json_encode($MSG_Output, JSON_UNESCAPED_UNICODE); ?>,
  tableStyle: "md"
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/markdown-render.js"></script>

<?php include("template/$OJ_TEMPLATE/footer.php");?>
