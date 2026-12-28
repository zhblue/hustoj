<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
?>
<!-- jQuery文件。务必在bootstrap.min.js 之前引入 -->
<script src="<?php echo $OJ_CDN_URL.$path_fix ?>include/jquery-latest.js"></script>

<!-- 最新的 Bootstrap 核心 JavaScript 文件 -->
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/"?>bootstrap.min.js"></script>


<!--<script src="--><?php //echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/js/"?><!--vendors.js"></script>-->

<!--<script src="--><?php //echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/js/"?><!--index.js"></script>-->
<!--<script src="--><?php //echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/js/"?><!--login.js"></script>-->




<?php
if(file_exists("./admin/msg/$domain.txt"))
      $view_marquee_msg=file_get_contents("./admin/msg/$domain.txt");


?>
<!--  to enable mathjax in hustoj:
svn export http://github.com/mathjax/MathJax/trunk /home/judge/src/web/mathjax
<script type="text/javascript"
  src="mathjax/MathJax.js?config=TeX-AMS-MML_HTMLorMML">
</script>
or
<script type="text/javascript"
  src="https://cdn.mathjax.org/mathjax/latest/MathJax.js?config=TeX-AMS-MML_HTMLorMML">
</script>

-->
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/theme-console.js"></script>

