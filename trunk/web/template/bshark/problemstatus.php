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
  <title><?php echo $MSG_PROBLEM . " : " . $id . " " . $MSG_STATISTICS; ?> - <?php echo $OJ_NAME; ?></title>
  <?php require("./template/bshark/header-files.php"); ?>
</head>
<body>
  <?php require("./template/bshark/nav.php"); ?>
  <div class="ui container bsharkMain">
    <div class="card"><div class="card-body">
      <center>
      <h3><?php echo $MSG_PROBLEM . " : " . $id . " " . $MSG_STATISTICS; ?></h3>
      <hr>
      <table align="center" width="70%">
        <tr>
          <td>
            <table id="statics" class="table-hover table-striped" align="center" width="90%">
              <?php
              $cnt = 0;
              foreach ($view_problem as $row) {
                  echo $cnt ? "<tr class='oddrow'>" : "<tr class='evenrow'>";
                  $i = 1;
                  foreach ($row as $table_cell) {
                      echo ($i == 1) ? "<td class='text-center'>" : "<td class='text-right'>";
                      echo $table_cell;
                      echo "</td>";
                      $i++;
                  }
                  echo "</tr>";
                  $cnt = 1 - $cnt;
              }
              ?>
              <tr id="pie" bgcolor="white">
                <td colspan="2">
                  <center>
                    <div id="PieDiv" style="position:relative; height:150px; width:200px;"></div>
                  </center>
                </td>
              </tr>
            </table>
            <br>
            <?php if (isset($view_recommand) && !empty($view_recommand)) { ?>
            <table id="recommand" class="table-hover table-striped" align="center" width="90%">
              <tr>
                <td class="text-center">
                  Recommanded Next Problem
                  <br>
                  <?php
                  $cnt = 1;
                  foreach ($view_recommand as $row) {
                      echo "<a href='problem.php?id=" . intval($row[0]) . "'>" . intval($row[0]) . "</a>&nbsp;";
                      if ($cnt % 5 == 0) echo "<br>";
                      $cnt++;
                  }
                  ?>
                </td>
              </tr>
            </table>
            <?php } ?>
          </td>
          <td>
            <table id="problemstatus" class="table-hover table-striped" align="center" width="100%">
              <thead>
                <tr class="toprow">
                  <th class="text-center" width="10%"><?php echo $MSG_Number; ?></th>
                  <th class="text-center" width="10%"><?php echo $MSG_RUNID; ?></th>
                  <th class="text-center" width="15%"><?php echo $MSG_USER; ?></th>
                  <th class="text-center" width="10%"><?php echo $MSG_MEMORY; ?></th>
                  <th class="text-center" width="10%"><?php echo $MSG_TIME; ?></th>
                  <th class="text-center" width="10%"><?php echo $MSG_LANG; ?></th>
                  <th class="text-center" width="10%"><?php echo $MSG_CODE_LENGTH; ?></th>
                  <th class="text-center" width="20%"><?php echo $MSG_SUBMIT_TIME; ?></th>
                </tr>
              </thead>
              <tbody>
              <?php
              $cnt = 0;
              foreach ($view_solution as $row) {
                  echo $cnt ? "<tr class='oddrow'>" : "<tr class='evenrow'>";
                  $i = 1;
                  foreach ($row as $table_cell) {
                      if ($i == 1 || $i == 8) echo "<td class='text-center'>";
                      else if ($i == 2 || $i == 4 || $i == 5 || $i == 6 || $i == 7) echo "<td class='text-right'>";
                      else echo "<td>";
                      echo $table_cell . "&nbsp;";
                      echo "</td>";
                      $i++;
                  }
                  echo "</tr>";
                  $cnt = 1 - $cnt;
              }
              ?>
              </tbody>
            </table>
            <br>
            <center>
            <?php
            echo "<a href='problemstatus.php?id=$id'>[TOP]</a>";
            if ($page > $pagemin) {
                $p = $page - 1;
                echo "&nbsp;&nbsp;<a href='problemstatus.php?id=$id&page=$p'>[PREV]</a>";
            }
            if ($page < $pagemax) {
                $p = $page + 1;
                echo "&nbsp;&nbsp;<a href='problemstatus.php?id=$id&page=$p'>[NEXT]</a>";
            }
            ?>
            </center>
          </td>
        </tr>
      </table>
      </center>
    </div></div>
  </div>
  <?php require("./template/bshark/footer.php"); ?>
  <?php require("./template/bshark/footer-files.php"); ?>
  <script src="include/wz_jsgraphics.js"></script>
  <script src="include/pie.js"></script>
  <script src="<?php echo $OJ_CDN_URL . $path_fix; ?>include/user-statics-pie.js"></script>
  <script src="include/jquery.tablesorter.js"></script>
  <script src="<?php echo $OJ_CDN_URL . $path_fix; ?>include/problem-status-tablesorter.js"></script>
</body>
</html>
