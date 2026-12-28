<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}

?><!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="">
    <meta name="author" content="">
    <link rel="icon" href="../../favicon.ico">

    <title><?php echo $OJ_NAME?></title>  
    <?php include("template/$OJ_TEMPLATE/css.php");?>	    


    <!-- HTML5 shim and Respond.js for IE8 support of HTML5 elements and media queries -->
    <!--[if lt IE 9]>
      <script src="template/<?php echo $OJ_TEMPLATE?>/js/html5shiv.js"></script>
      <script src="template/<?php echo $OJ_TEMPLATE?>/js/respond.min.js"></script>
    <![endif]-->
  </head>

  <body>

    <div class="container">
    <?php include("template/$OJ_TEMPLATE/nav.php");?>	    
      <!-- Main component for a primary marketing message or call to action -->
      <div class="jumbotron">
<?php
$rank=1;
?>
<center><h3>Contest Team RankList -- <?php echo $title?></h3>
<!-- <a href="contestrank.xls.php?cid=<?php echo $cid?>" >Download</a> -->
<?php
if($OJ_MEMCACHE)
{
    if (isset($_SESSION[$OJ_NAME.'_'.'administrator'])) {
        echo ' | <a href="contestrank3.php?cid='.$cid.'">滚榜</a>';
    }
    echo '<a href="contestrank2.php?cid='.$cid.'">Replay</a>';
}
 ?>
</center>
<div style="overflow: auto">
<table id=rank><thead><tr class=toprow align=center><td class="{sorter:'false'}" width=5%>Rank<th width=10%>Team</th><th width=5%>Num</th><th width=5%>Solved</th><th width=5%>Average</th><th width=5%>Penalty</th>
<?php
for ($i=0;$i<$pid_cnt;$i++)
echo "<td><a href=problem.php?cid=$cid&pid=$i>$PID[$i]</a></td>";
echo "</tr></thead>\n<tbody>";
for ($i=0;$i<$school_cnt;$i++){
if ($i&1) echo "<tr class=oddrow align=center>\n";
else echo "<tr class=evenrow align=center>\n";
echo "<td>";
$school=$S[$i]->school;
$renshu=$S[$i]->renshu;
$usolved=$S[$i]->solved;
$avg=intval($usolved)/intval($renshu);
$format_avg = sprintf("%.2f",$avg);
if($school[0]!="*")
echo $rank++;
else
echo "*";
echo"<td>";
echo "$school";
echo "<td>$renshu";
echo "<td>$usolved";
echo "<td>$format_avg";
echo "<td>".sec2str($S[$i]->time);
for ($j=0;$j<$pid_cnt;$j++){
    $bg_color="eeeeee";
    if (isset($S[$i]->p_ac_num[$j])&&$S[$i]->p_ac_num[$j]>0){
      $aa=0x33+$S[$i]->p_wa_num[$j]*32;
      $aa=$aa>0xaa?0xaa:$aa;
      $aa=dechex($aa);
      $bg_color="$aa"."ff"."$aa";
      //$bg_color="aaffaa";
    }
    else if(isset($S[$i]->p_wa_num[$j])&&$S[$i]->p_wa_num[$j]>0) {
      $aa=0xaa-$S[$i]->p_wa_num[$j]*10;
      $aa=$aa>16?$aa:16;
      $aa=dechex($aa);
      $bg_color="ff$aa$aa";
    }
    echo "<td class=well style='background-color:#$bg_color'>";
    if(isset($S[$i])){
      if (isset($S[$i]->p_ac_num[$j])&&$S[$i]->p_ac_num[$j]>0)
        echo $S[$i]->p_ac_num[$j]."/".$renshu;
      else if (isset($S[$i]->p_wa_num[$j])&&$S[$i]->p_wa_num[$j]>0)
        echo "(-".$S[$i]->p_wa_num[$j].")";
    }
}
echo "</tr>\n";
}
echo "</tbody></table>";
?>
</div>
      </div>

    </div> <!-- /container -->


    <!-- Bootstrap core JavaScript
    ================================================== -->
    <!-- Placed at the end of the document so the pages load faster -->
    <?php include("template/$OJ_TEMPLATE/js.php");?>	    
<script type="text/javascript" src="include/jquery.tablesorter.js"></script>
<script>
window.OJ_RANK = {pidCnt: <?php echo intval($pid_cnt); ?>, callMetal: true};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/rank-tablesorter.js"></script>
<script>
window.OJ_RANK_MEDAL = {teamTotal: <?php echo isset($OJ_ON_SITE_TEAM_TOTAL) ? intval($OJ_ON_SITE_TEAM_TOTAL) : 0; ?>};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/rank-medal.js"></script>
<style>
.well{
   background-image:none;
   padding:1px;
}
td{
   white-space:nowrap;

}
</style>
  </body>
</html>
