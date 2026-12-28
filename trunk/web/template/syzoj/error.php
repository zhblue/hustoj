<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
?><?php
  $show_title=(isset($MSG_ERROR_INFO)?$MSG_ERROR_INFO:"")." - ".(isset($OJ_NAME)?$OJ_NAME:"");
  if(isset($OJ_MEMCACHE)) include(dirname(__FILE__)."/header.php");
  if(isset($mark)&&$mark==100) {
        $ui_class="positive";
        $ui_icon="check";
  }else{
        $ui_class="negative";
        $ui_icon="remove";
  }
 
?>
   <div class="ui <?php echo $ui_class?> icon message">
   <i class="<?php echo $ui_icon?> icon"></i>

  <div class="content">
    <div class="header" style="margin-bottom: 10px; " ondblclick='$(this).load("refresh-privilege.php")'>
      <?php echo isset($view_errors)?$view_errors:"";?>
      <?php if (isset($OJ_LANG) && $OJ_LANG=="cn" && isset($spj[0][0]) && $spj[0][0]!=2 )  echo "<br>如果你是管理员，希望解决这个问题，请打开
                        <a href='http://hustoj.com' target='_blank'>HUSTOJ常见问题</a>，按Ctrl+F查找上面错误信息中的关键词。<br>\n
                        如果你不是管理员，可以联系管理员".(isset($OJ_ADMIN)?$OJ_ADMIN:"")." 。";?>
    </div>
      <!-- <p><%= err.details %></p> -->
    <p>
      <!-- <a href="<%= err.nextUrls[text] %>" style="margin-right: 5px; "><%= text %></a> -->

      <a href="javascript:history.go(-1)"><?php echo isset($MSG_BACK)?$MSG_BACK:"Back";?></a>
    </p>
  </div>
</div>

<?php include(dirname(__FILE__)."/footer.php");?>
