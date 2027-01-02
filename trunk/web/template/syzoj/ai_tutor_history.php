<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    http_response_code(403);
    exit('Direct access is not allowed.');
}
require_once(__DIR__ . "/../../include/markdown_editor.inc.php");
if (!isset($path_fix)) {
    $dir = basename(getcwd());
    $path_fix = ($dir == "discuss3") ? "../" : "";
}
$ah_title = isset($view_title) ? $view_title : '我的 AI 助教记录';
$ah_items = isset($view_items) && is_array($view_items) ? $view_items : array();
$ah_total = isset($view_total) ? intval($view_total) : 0;
$ah_page = isset($view_page) ? intval($view_page) : 1;
$ah_pages = isset($view_pages) ? intval($view_pages) : 1;
$show_title = $ah_title . " - " . $OJ_NAME;
?>
<?php
if (file_exists(__DIR__ . "/../$OJ_TEMPLATE/header.php")) {
    include("template/$OJ_TEMPLATE/header.php");
}
?>
<style>
.ah-wrap { max-width: 900px; margin: 0 auto; }
.ah-head { margin-bottom: 4px; }
.ah-sub { color: #6b7280; margin-top: -4px; font-size: 14px; }
.ah-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 10px; padding: 14px 16px; margin-top: 14px; }
.ah-meta { font-size: 13px; color: #6b7280; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 8px; }
.ah-question { background: #e8f0fe; border: 1px solid #c7dafc; border-radius: 8px; padding: 9px 12px; white-space: pre-wrap; font-size: 14px; line-height: 1.6; margin-bottom: 10px; }
.ah-answer { border-top: 1px dashed #e5e7eb; padding-top: 8px; }
.ah-answer-empty { color: #6b7280; font-size: 14px; padding: 6px 0; }
.ah-pager { margin-top: 16px; text-align: center; }
.ah-pager a, .ah-pager span { display: inline-block; padding: 4px 10px; margin: 0 2px; border: 1px solid #d1d5db; border-radius: 6px; color: #374151; text-decoration: none; font-size: 13px; }
.ah-pager .cur { background: #2563eb; border-color: #2563eb; color: #fff; }
.ah-empty { text-align: center; color: #6b7280; padding: 40px 0; }
</style>
<div class="padding ah-wrap">
    <h1 class="ui header ah-head"><?php echo htmlspecialchars($ah_title); ?></h1>
    <p class="ah-sub">共 <?php echo $ah_total; ?> 条提问记录，仅显示本人的 AI 助教对话。 <a href="ai_tutor.php">返回 AI 助教</a></p>

    <?php if (empty($ah_items)): ?>
        <div class="ah-empty">还没有 AI 助教提问记录，去 <a href="ai_tutor.php">AI 助教</a> 问问吧。</div>
    <?php else: foreach ($ah_items as $idx => $it): ?>
        <div class="ah-card">
            <div class="ah-meta">
                <span class="label <?php echo htmlspecialchars($it['status_class']); ?>"><?php echo htmlspecialchars($it['status']); ?></span>
                <span><?php echo htmlspecialchars($it['create_date']); ?></span>
                <?php if (intval($it['problem_id']) > 0): ?>
                    <span>题目：<a href="problem.php?id=<?php echo intval($it['problem_id']); ?>">#<?php echo intval($it['problem_id']); ?> <?php echo htmlspecialchars($it['problem_title']); ?></a></span>
                <?php else: ?>
                    <span>通用答疑</span>
                <?php endif; ?>
            </div>
            <div class="ah-question"><?php echo htmlspecialchars($it['question'] !== '' ? $it['question'] : '（无法解析提问内容）'); ?></div>
            <?php if (intval($it['status_code']) === 2 && $it['answer'] !== ''): ?>
                <div class="md-editor-preview ah-answer" data-idx="<?php echo intval($idx); ?>"></div>
            <?php elseif (intval($it['status_code']) === 3): ?>
                <div class="ah-answer ah-answer-empty">生成失败<?php echo $it['error'] !== '' ? '：' . htmlspecialchars($it['error']) : ''; ?></div>
            <?php else: ?>
                <div class="ah-answer ah-answer-empty"><?php echo htmlspecialchars($it['status']); ?>，回答完成后可在此查看。</div>
            <?php endif; ?>
        </div>
    <?php endforeach; endif; ?>

    <?php if ($ah_pages > 1): ?>
        <div class="ah-pager">
            <?php for ($i = 1; $i <= $ah_pages; $i++): ?>
                <?php if ($i === $ah_page): ?><span class="cur"><?php echo $i; ?></span><?php else: ?><a href="ai_tutor_history.php?page=<?php echo $i; ?>"><?php echo $i; ?></a><?php endif; ?>
            <?php endfor; ?>
        </div>
    <?php endif; ?>
</div>

<?php echo oj_markdown_editor_assets($path_fix); ?>
<script>
(function () {
  var ITEMS = <?php echo json_encode(array_map(function ($it) { return array('answer' => $it['answer']); }, $ah_items), JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT); ?>;
  var nodes = document.querySelectorAll('.ah-answer[data-idx]');
  for (var i = 0; i < nodes.length; i++) {
    var idx = parseInt(nodes[i].getAttribute('data-idx'), 10);
    var text = ITEMS[idx] ? ITEMS[idx].answer : '';
    if (window.OJProblemSolution && typeof window.OJProblemSolution.render === 'function') {
      window.OJProblemSolution.render(nodes[i], text);
    } else {
      nodes[i].textContent = text;
      nodes[i].style.whiteSpace = 'pre-wrap';
    }
  }
})();
</script>
<?php
if (file_exists(__DIR__ . "/../$OJ_TEMPLATE/footer.php")) {
    include("template/$OJ_TEMPLATE/footer.php");
}
?>
