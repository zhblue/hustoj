<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
$show_title="$MSG_RECENT_CONTEST - $OJ_NAME"; ?>
<?php include("template/$OJ_TEMPLATE/header.php");?>


    <div class="padding">

    <table class="ui very basic center aligned table">
      <thead>
        <tr>
        <th>OJ</th>
        <th><?php echo $MSG_CONTEST_NAME ?></th>
        <th><?php echo $MSG_START_TIME ?></th>
        <th>星期</th>
        <th><?php echo $MSG_CONTEST_OPEN ?></th>
        </tr>
      </thead>
        <tbody id="contest-list">


        </tbody>
    </table>
    <div>数据来源：<a href="https://algcontest.rainng.com/contests.json" target="_blank">https://algcontest.rainng.com/contests.json</a>&nbsp;&nbsp;&nbsp;&nbsp;作者：<a href="https://www.rainng.com/"  target="_blank" >Azure99</a></div>
    </div>
        <script src="<?php echo $OJ_CDN_URL.$path_fix?>include/recent-contest.js"></script>
<?php include("template/$OJ_TEMPLATE/footer.php");?>
