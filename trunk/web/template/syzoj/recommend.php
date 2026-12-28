<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    // 当前文件就是用户直接请求的入口脚本
    http_response_code(403);
    exit('Direct access is not allowed.');
}
// 题目推荐页视图（syzoj 模板）
// 结构对齐 template/syzoj/skeleton.php：设置 $show_title -> include header.php -> 页面内容 -> include footer.php
// 交互内容（按钮 / 结果区）不放入 skeleton 的 .md 容器，避免被 marked 二次解析；
// 仅对 AI 异步返回的推荐结果单独用 marked 渲染，呈现更友好的排版。
// 独立渲染（回退模板）时 header.php 未必已被引入，先给 $path_fix 兜底
if (!isset($path_fix)) {
    $dir = basename(getcwd());
    $path_fix = ($dir == "discuss3") ? "../" : "";
}

$recent         = isset($view_recent)          ? $view_recent          : array();
$categories     = isset($view_categories)      ? $view_categories      : array();
$problem_count  = isset($view_problem_count)    ? intval($view_problem_count) : 0;

// 用户做过的分类（近期题目 source 标签的并集），用于把可用分类中“已练过”的标记为高亮
$done_categories = array();
foreach ($recent as $p) {
    foreach (preg_split('/\s+/', trim($p['source'] ?? '')) as $t) {
        $t = trim($t);
        if ($t !== '' && !in_array($t, $done_categories, true)) {
            $done_categories[] = $t;
        }
    }
}
$page_title     = isset($view_title)           ? $view_title           : '题目推荐';
$recent_json    = isset($view_recent_json)      ? $view_recent_json     : '[]';
$categories_json= isset($view_categories_json)  ? $view_categories_json : '[]';
$show_title     = $page_title . " - " . $OJ_NAME;
?>
<?php
if (file_exists(__DIR__ . "/../$OJ_TEMPLATE/header.php")) {
    include("template/$OJ_TEMPLATE/header.php");
}
?>
<div class='padding'>
    <h1 class="ui header"><?php echo htmlspecialchars($page_title); ?></h1>
    <p style="color:#6b7280;margin-top:-6px">
        <?php echo htmlspecialchars($OJ_NAME); ?> · 基于你的做题记录，由 AI 教练给出下一步练习建议
    </p>

    <div class="ui segment">
        <h3 class="ui header">你最近做过的 <?php echo count($recent); ?> 道题目</h3>
        <?php if (empty($recent)) { ?>
            <p style="color:#6b7280">还没有做题记录，先去题库做几道题，再来获取个性化推荐吧。</p>
        <?php } else { ?>
            <div class="ui relaxed divided list">
            <?php foreach ($recent as $p) { ?>
                <div class="item">
                    <i class="file alternate icon"></i>
                    <div class="content">
                        <div class="header"><?php echo htmlspecialchars($p['title']); ?></div>
                        <div class="description">分类：<?php
                            $tags = preg_split('/\s+/', trim($p['source'] ?? ''));
                            $first = true;
                            foreach ($tags as $t) {
                                $t = trim($t);
                                if ($t === '') continue;
                                if (!$first) echo ' ';
                                $first = false;
                                echo '<a href="problemset.php?search=' . urlencode($t) . '">' . htmlspecialchars($t) . '</a>';
                            }
                        ?></div>
                    </div>
                </div>
            <?php } ?>
            </div>
        <?php } ?>
    </div>

    <div class="ui segment">
        <h3 class="ui header"  onclick="$('#categories').toggle()" >系统中已有的题目分类</h3>
        <div style='display:none' id='categories'>
            <?php foreach ($categories as $c) {
                $done = in_array($c, $done_categories, true);
                $cls = $done ? 'ui primary label' : 'ui label';
                echo '<a class="' . $cls . '" href="problemset.php?search=' . urlencode($c) . '">' . htmlspecialchars($c) . '</a>';
            } ?>
        </div>
        <p style="color:#6b7280;margin-bottom:0">当前系统共有 <?php echo $problem_count; ?> 道可做的题目。</p>
    </div>

    <div class="ui segment">
        <button id="gen" class="ui primary button"><i class="magic icon"></i> 生成题目推荐</button>
        <span id="status" style="color:#6b7280;margin-left:12px"></span>
        <div id="result" class="md" style="margin-top:1.2em"></div>
    </div>
</div>

<link rel="stylesheet" href="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/css/"?>highlight.css">
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/js/"?>highlight.min.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/js/"?>marked.umd.js"></script>
<script src="<?php echo $OJ_CDN_URL.$path_fix."template/$OJ_TEMPLATE/js/"?>marked-highlight.umd.js"></script>
<script>
window.OJ_RECOMMEND = {
  recent: <?php echo $recent_json; ?>,
  categories: <?php echo $categories_json; ?>,
  problemCount: <?php echo intval($problem_count); ?>,
  apiUrl: <?php echo json_encode((isset($OJ_AI_API_URL) && $OJ_AI_API_URL) ? $OJ_AI_API_URL : 'aiapi/demo.php'); ?>
};
</script>
<script src="<?php echo $OJ_CDN_URL.$path_fix?>include/recommend-ai.js"></script>
<?php
if (file_exists(__DIR__ . "/../$OJ_TEMPLATE/footer.php")) {
    include("template/$OJ_TEMPLATE/footer.php");
}
?>
