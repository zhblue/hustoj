<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
$show_title="$MSG_PROBLEMS $MSG_STATISTICS - $OJ_NAME"; ?>
<?php include("template/$OJ_TEMPLATE/header.php");?>
<style>
#avatar_container:before {
    content: "";
    display: block;
    padding-top: 100%;
}
</style>


<div class="padding">
<div class="ui grid">
    <div class="row">
        <div class="five wide column">
            <div class="ui card" style="width: 100%; " id="user_card">
                <div class="">
                <div class="column">
                      <h4 class="ui top attached block header"><?php echo $MSG_STATISTICS ?></h4>
                      <div class="ui bottom attached segment">
                        <div id="pie_chart_legend"></div>
                        <div style="width: 260px; height: 260px; margin-left: 15.5px; "><canvas style="width: 260px; height: 260px; " id="pie_chart"></canvas></div>
                      </div>
                  </div>
                </div>

            </div>

        </div>
        <div class="eleven wide column">
            <div class="ui grid">
                <div class="row">
                    <div class="column">
                        <h4 class="ui top attached block header"><?php echo $MSG_RANKLIST ?></h4>
                        <div class="ui bottom attached segment">
                            <table class="ui unstackable very basic table">
                              <thead>
                                <tr>
                                  <th><?php echo $MSG_RANKLIST ?></th>
                                  <th><?php echo $MSG_RUNID ?></th>
                                  <th><?php echo $MSG_USER ?></th>
                                  <th><?php echo $MSG_MEMORY ?></th>
                                  <th><?php echo $MSG_TIME ?></th>
                                  <th><?php echo $MSG_LANG ?></th>
                                  <th><?php echo $MSG_CODE_LENGTH ?></th>
                                  <th><?php echo $MSG_SUBMIT_TIME ?></th>
                                </tr>
                              </thead>
                            <tbody>
                            <?php
                            foreach($view_solution as $row){
                            echo "<tr>";
                            foreach($row as $table_cell){
                            echo "<td>";
                            echo "\t".$table_cell;
                            echo "</td>";
                            }
                            echo "</tr>";
                            }
                            ?>
                            
                            </table>
                            <div style="margin-bottom: 10px; ">
  
                                <div style="text-align: center; ">
                                <div class="ui pagination menu" style="box-shadow: none; ">
                                  <?php

                                    echo "<a class=\"item\" href='problemstatus.php?id=$id'><?php echo $MSG_HOME ?></a>";
                                    if ($page>$pagemin){
                                      $page--;
                                      echo "<a class=\"item\" href='problemstatus.php?id=$id&page=$page'> $MSG_PREV_PAGE </a>";
                                      $page++;
                                    }
                                    if ($page<$pagemax){
                                      $page++;
                                      echo "<a class=\"item\" href='problemstatus.php?id=$id&page=$page'> $MSG_NEXT_PAGE </a>";
                                      $page--;
                                      }

                                  ?>
                                </div>
                                </div>
                              </div>

                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
</div>


<script>
window.OJ_PROBLEM_STATUS_CHART = {
  data: [<?php foreach ($view_problem_number as $row) { echo $row . ","; } ?>],
  labels: [<?php foreach ($view_problem_title as $row) { echo json_encode($row, JSON_UNESCAPED_UNICODE) . ","; } ?>],
  legendTexts: <?php echo json_encode(array(
    "$MSG_SUBMIT_RECORD: " . $view_problem[0][1],
    "$MSG_USER ($MSG_SUBMIT): " . $view_problem[1][1],
    "$MSG_USER ($MSG_SOVLED): " . $view_problem[2][1]
  ), JSON_UNESCAPED_UNICODE); ?>
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/problem-status-chart.js"></script>

<?php include("template/$OJ_TEMPLATE/footer.php");?>

