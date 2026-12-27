<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
$show_title="Mail - $OJ_NAME"; ?>
<?php include("template/$OJ_TEMPLATE/header.php");?>
<div class="ui icon message">
  <i class="mail icon"></i>
  <div class="content">
<?php
if($view_content){
    echo "<center>
    <table>
    <tr>
    <td class=blue>".htmlentities($from_user, ENT_QUOTES, "UTF-8")." -&gt; ".htmlentities($to_user, ENT_QUOTES, "UTF-8")." [".htmlentities(str_replace("\n\r","\n",$view_title),ENT_QUOTES,"UTF-8")." ]</td>
    </tr>
    <tr><td><pre>". htmlentities(str_replace("\n\r","\n",$view_content),ENT_QUOTES,"UTF-8")."</pre>
    </td></tr>
    </table></center>";
}
?>
<table><form method="post" action="mail.php" >
        <tr><td>From:<?php echo htmlentities($from_user,ENT_QUOTES,"UTF-8")?>
         To:<input name=to_user size=10 value="<?php if ($from_user==$_SESSION[$OJ_NAME.'_user_id']||$from_user=="") echo htmlentities($to_user, ENT_QUOTES, "UTF-8") ;else echo htmlentities($from_user, ENT_QUOTES, "UTF-8");?>">
        Title:<input name=title size=20 value="<?php echo htmlentities($title, ENT_QUOTES, "UTF-8")?>">
        <input type=submit value=<?php echo $MSG_SUBMIT?>></td>
        </tr>
        <tr><td>
        <textarea name=content rows=10 cols=80 class="input input-xxlarge"></textarea>
        </td></tr>
        </form>
        </table>
        <table border=1>
        <tr><td>Mail ID<td>From:Title<td>Date</tr>
        <tbody>
        <?php
        $cnt=0;
        foreach($view_mail as $row){
                if ($cnt)
                        echo "<tr class='oddrow'>";
                else
                        echo "<tr class='evenrow'>";
                foreach($row as $table_cell){
                        echo "<td>";
                        echo "\t".$table_cell;
                        echo "</td>";
                }
                echo "</tr>";
                $cnt=1-$cnt;
        }
        ?>
        </tbody>
</table>
</center>
      </div>

    </div> <!-- /container -->


      <a href="#" onclick="history.go(-1);"><?php echo $MSG_BACK?></a>
    </p>
  </div>
</div>

<?php include("template/$OJ_TEMPLATE/footer.php");?>
