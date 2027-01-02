<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    http_response_code(403);
    exit('Direct access is not allowed.');
}
// AI助教页视图（syzoj 模板，其它模板无同名视图时复用本文件，header/footer 按当前模板加载）
if (!isset($path_fix)) {
    $dir = basename(getcwd());
    $path_fix = ($dir == "discuss3") ? "../" : "";
}

$tutor_title = isset($view_title) ? $view_title : 'AI助教';
$tutor_problem = isset($view_problem) && is_array($view_problem) ? $view_problem : null;
$tutor_notice = isset($view_notice) ? $view_notice : '';
$tutor_ai_enabled = !empty($view_ai_enabled);
$tutor_disabled = !empty($view_tutor_disabled);
$tutor_price = isset($view_price) ? intval($view_price) : 0;
$tutor_coin = isset($view_coin) ? intval($view_coin) : 0;
$tutor_can_ask = !empty($view_can_ask);
$tutor_has_sub = !empty($view_has_submission);
$tutor_cfg_json = isset($view_config_json) ? $view_config_json : '{}';
$show_title = $tutor_title . " - " . $OJ_NAME;
$tutor_spa = !empty($view_spa);
$tutor_link_target = $tutor_spa ? ' target="_top"' : '';

$tutor_css = <<<'CSS'
.ai-tutor-wrap { max-width: 900px; margin: 0 auto; }
.ai-tutor-head { margin-bottom: 4px; }
.ai-tutor-sub { color: #6b7280; margin-top: -4px; }
.ai-tutor-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 10px; padding: 16px; margin-top: 16px; }
.ai-tutor-ctx { background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px 12px; margin-bottom: 12px; font-size: 14px; }
.ai-tutor-ctx label { display: inline-flex; align-items: center; gap: 6px; margin-top: 6px; cursor: pointer; }
.ai-tutor-notice { background: #fff7e6; border: 1px solid #f5d19a; color: #8a5a00; border-radius: 8px; padding: 10px 12px; margin-top: 12px; font-size: 14px; }
.ai-tutor-messages { min-height: 220px; max-height: 55vh; overflow-y: auto; padding: 6px 2px; display: flex; flex-direction: column; gap: 12px; }
.ai-tutor-msg { display: flex; }
.ai-tutor-msg.user { justify-content: flex-end; }
.ai-tutor-bubble { max-width: 86%; padding: 10px 13px; border-radius: 12px; line-height: 1.65; font-size: 14px; word-break: break-word; }
.ai-tutor-msg.user .ai-tutor-bubble { background: #e8f0fe; border: 1px solid #c7dafc; white-space: pre-wrap; }
.ai-tutor-msg.assistant .ai-tutor-bubble { background: #f5f6f8; border: 1px solid #e5e7eb; }
.ai-tutor-msg.notice .ai-tutor-bubble { background: #fff7e6; border: 1px solid #f5d19a; color: #8a5a00; }
.ai-tutor-bubble pre { background: #111827; color: #f3f4f6; padding: 10px 12px; border-radius: 8px; overflow-x: auto; margin: 8px 0; font-size: 13px; }
.ai-tutor-bubble code { font-family: Consolas, Monaco, monospace; }
.ai-tutor-bubble :not(pre) > code { background: #e5e7eb; padding: 1px 5px; border-radius: 4px; }
.ai-tutor-bubble mjx-container { max-width: 100%; overflow-x: auto; overflow-y: hidden; }
.ai-tutor-bubble mjx-container[display="true"] { display: block; padding: 2px 0; }
.ai-tutor-suggest { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.ai-tutor-suggest button { border: 1px solid #d1d5db; background: #fff; color: #374151; border-radius: 999px; padding: 5px 12px; font-size: 13px; cursor: pointer; }
.ai-tutor-suggest button:hover { background: #f3f4f6; }
.ai-tutor-input-row { display: flex; gap: 10px; align-items: flex-end; margin-top: 12px; }
.ai-tutor-input-row textarea { flex: 1; min-height: 76px; resize: vertical; border: 1px solid #d1d5db; border-radius: 8px; padding: 10px 12px; font-size: 14px; line-height: 1.5; font-family: inherit; }
.ai-tutor-actions { display: flex; flex-direction: column; gap: 8px; min-width: 96px; }
.ai-tutor-actions button { cursor: pointer; border-radius: 8px; padding: 9px 12px; font-size: 14px; border: 1px solid #d1d5db; background: #fff; color: #374151; }
.ai-tutor-actions button.primary { background: #2563eb; border-color: #2563eb; color: #fff; }
.ai-tutor-actions button:disabled { opacity: .55; cursor: not-allowed; }
.ai-tutor-status { font-size: 13px; color: #6b7280; margin-top: 8px; min-height: 18px; }
.ai-tutor-note { font-size: 12px; color: #6b7280; margin-top: 8px; }
@media (max-width: 640px) {
  .ai-tutor-input-row { flex-direction: column; align-items: stretch; }
  .ai-tutor-actions { flex-direction: row; }
  .ai-tutor-bubble { max-width: 94%; }
}
/* 悬浮窗 iframe 内嵌模式（ai_tutor.php?spa）：隐藏模板页头页脚，内容撑满可视区域 */
html, body { margin: 0; padding: 0; height: 100%; }
body.ai-tutor-spa { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", sans-serif; color: #1f2937; background: #fff; overflow: hidden; }
body.ai-tutor-spa .ai-tutor-wrap { max-width: none; margin: 0; padding: 8px 10px; height: 100vh; box-sizing: border-box; display: flex; flex-direction: column; overflow: hidden; }
body.ai-tutor-spa .ai-tutor-head, body.ai-tutor-spa .ai-tutor-sub { display: none; }
body.ai-tutor-spa .ai-tutor-card { margin-top: 0; border: none; border-radius: 0; padding: 0; background: transparent; display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; overflow: hidden; }
body.ai-tutor-spa .ai-tutor-ctx { margin-bottom: 8px; padding: 7px 9px; font-size: 13px; flex: 0 0 auto; }
body.ai-tutor-spa .ai-tutor-notice { margin: 0 0 8px; padding: 8px 10px; font-size: 13px; flex: 0 0 auto; }
body.ai-tutor-spa .ai-tutor-messages { flex: 1 1 auto; min-height: 80px; max-height: none; overflow-y: auto; }
body.ai-tutor-spa .ai-tutor-suggest { margin-top: 6px; gap: 6px; flex: 0 0 auto; }
body.ai-tutor-spa .ai-tutor-suggest button { padding: 4px 10px; font-size: 12px; }
body.ai-tutor-spa .ai-tutor-input-row { margin-top: 8px; gap: 8px; flex: 0 0 auto; flex-direction: row; align-items: flex-end; }
body.ai-tutor-spa .ai-tutor-input-row textarea { min-height: 58px; padding: 8px 10px; font-size: 13px; }
body.ai-tutor-spa .ai-tutor-actions { min-width: 76px; gap: 6px; flex-direction: column; }
body.ai-tutor-spa .ai-tutor-actions button { padding: 7px 10px; font-size: 13px; }
body.ai-tutor-spa .ai-tutor-note { margin: 6px 0 0; font-size: 11px; flex: 0 0 auto; }
CSS;

// 选择可用的 MathJax 脚本（用于渲染 AI 回答中的 LaTeX 公式）
$mathjax_src = '';
if (!isset($OJ_MATHJAX) || $OJ_MATHJAX) {
    $mathjax_candidates = array(
        "template/$OJ_TEMPLATE/js/tex-chtml.js",
        "template/$OJ_TEMPLATE/tex-chtml.js",
        "template/syzoj/js/tex-chtml.js",
        "template/bs3/tex-chtml.js",
    );
    foreach ($mathjax_candidates as $c) {
        if (file_exists(__DIR__ . "/../../" . $c)) {
            $mathjax_src = $OJ_CDN_URL . $path_fix . $c;
            break;
        }
    }
}

// 选择一个可用的 marked 脚本（用于渲染 AI 返回的 Markdown）
$marked_src = '';
$marked_candidates = array(
    "template/$OJ_TEMPLATE/js/marked.umd.js",
    "template/syzoj/js/marked.umd.js",
    "template/bs3/marked.min.js",
);
foreach ($marked_candidates as $c) {
    if (file_exists(__DIR__ . "/../../" . $c)) {
        $marked_src = $OJ_CDN_URL . $path_fix . $c;
        break;
    }
}
?>
<?php if ($tutor_spa): ?>
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?php echo htmlspecialchars($show_title); ?></title>
<style>
<?php echo $tutor_css; ?>
</style>
</head>
<body class="ai-tutor-spa">
<?php else: ?>
<?php
if (file_exists(__DIR__ . "/../$OJ_TEMPLATE/header.php")) {
    include("template/$OJ_TEMPLATE/header.php");
}
?>
<style>
<?php echo $tutor_css; ?>
</style>
<?php endif; ?>

<div class="<?php echo $tutor_spa ? 'ai-tutor-wrap' : 'padding ai-tutor-wrap'; ?>">
    <?php if (!$tutor_spa): ?>
    <h1 class="ui header ai-tutor-head"><?php echo htmlspecialchars($tutor_title); ?></h1>
    <p class="ai-tutor-sub">
        遇到看不懂的题意、想不出思路或代码报错时，可以和 AI 助教逐步讨论；助教会用提示引导你自己找到答案。
        <a href="ai_tutor_history.php" style="margin-left:8px;">查看我的提问记录</a>
    </p>
    <?php endif; ?>

    <?php if (!$tutor_ai_enabled): ?>
        <?php if ($tutor_disabled): ?>
            <div class="ai-tutor-notice">AI 助教已被管理员关闭，暂时无法使用。</div>
        <?php else: ?>
            <div class="ai-tutor-notice">AI 接口未配置（<code>$OJ_AI_API_URL</code>），暂时无法使用 AI 助教。</div>
        <?php endif; ?>
    <?php elseif (!$tutor_can_ask): ?>
        <div class="ai-tutor-notice">积分不足：当前余额 <?php echo intval($tutor_coin); ?> 积分，每次提问需要 <?php echo intval($tutor_price); ?> 积分。先去做题赚取积分吧。</div>
    <?php endif; ?>
    <?php if ($tutor_notice !== ''): ?>
        <div class="ai-tutor-notice"><?php echo htmlspecialchars($tutor_notice); ?></div>
    <?php endif; ?>

    <div class="ai-tutor-card">
        <?php if ($tutor_problem !== null): ?>
            <div class="ai-tutor-ctx">
                当前题目：
                <a href="problem.php?id=<?php echo intval($tutor_problem['id']); ?>"<?php echo $tutor_link_target; ?>>
                    <strong>#<?php echo intval($tutor_problem['id']); ?> <?php echo htmlspecialchars($tutor_problem['title']); ?></strong>
                </a>
                &nbsp;·&nbsp;<a href="ai_tutor.php<?php echo $tutor_spa ? '?spa' : ''; ?>">切换为通用提问</a>
                <?php if ($tutor_has_sub): ?>
                    <br>
                    <label>
                        <input type="checkbox" id="ai-tutor-attach" checked>
                        附带我最近一次提交的代码与报错（仅本人提交）
                    </label>
                <?php else: ?>
                    <br><span style="color:#6b7280">你在本题还没有提交记录，可直接向助教询问思路。</span>
                <?php endif; ?>
            </div>
        <?php else: ?>
            <div class="ai-tutor-ctx">
                当前为通用编程答疑模式，没有关联具体题目。
                <?php if (file_exists("problemset.php")) { ?>
                    &nbsp;·&nbsp;<a href="problemset.php"<?php echo $tutor_link_target; ?>>去题库选一道题</a>
                <?php } ?>
            </div>
        <?php endif; ?>

        <div id="ai-tutor-messages" class="ai-tutor-messages" aria-live="polite"></div>

        <div class="ai-tutor-suggest" id="ai-tutor-suggest">
            <button type="button" data-prompt="请帮我梳理一下这道题的题意，并告诉我输入输出有哪些容易忽略的细节。">帮我读懂题意</button>
            <button type="button" data-prompt="先不要给出完整代码，请给我几个循序渐进的思路提示。">给我思路提示</button>
            <button type="button" data-prompt="我应该从哪里开始分析这个问题？可以问我几个引导性的问题吗？">一步步引导我</button>
            <button type="button" data-prompt="请帮我分析这道题可能用到的算法、数据结构和时间复杂度。">分析算法与复杂度</button>
        </div>

        <div class="ai-tutor-input-row">
            <textarea id="ai-tutor-input" maxlength="1000" placeholder="输入你的问题，例如：为什么我的代码会超时？这个状态转移方程怎么理解？（Enter 发送，Shift+Enter 换行）"<?php echo $tutor_can_ask ? '' : ' disabled'; ?>></textarea>
            <div class="ai-tutor-actions">
                <button type="button" id="ai-tutor-send" class="primary"<?php echo $tutor_can_ask ? '' : ' disabled'; ?>>发送</button>
                <button type="button" id="ai-tutor-clear">清空对话</button>
            </div>
        </div>
        <div class="ai-tutor-status" id="ai-tutor-status"></div>
        <p class="ai-tutor-note">
            提示：AI 回答仅供学习参考，请先独立思考、不要直接照抄。
            <?php if (!empty($view_tutor_privileged)): ?>你拥有 AI 助教权限，提问不消耗积分。<?php elseif ($tutor_price > 0): ?>每次提问消耗 <?php echo intval($tutor_price); ?> 积分（当前余额 <?php echo intval($tutor_coin); ?>）。<?php endif; ?>
        </p>
    </div>
</div>

<?php if ($marked_src !== ''): ?>
<script src="<?php echo htmlspecialchars($marked_src); ?>"></script>
<?php endif; ?>
<?php if ($mathjax_src !== ''): ?>
<script>
window.OJ_MATHJAX = {typeset: false, extended: true};
</script>
<script src="<?php echo $OJ_CDN_URL . $path_fix; ?>include/mathjax-config.js"></script>
<script id="MathJax-script" async src="<?php echo htmlspecialchars($mathjax_src); ?>"></script>
<?php endif; ?>
<script>
window.OJ_AI_TUTOR = <?php echo $tutor_cfg_json; ?>;
<?php if ($mathjax_src !== ''): ?>
window.OJ_AI_TUTOR.mathjax = true;
<?php endif; ?>
</script>
<script src="<?php echo $OJ_CDN_URL . $path_fix; ?>include/ai-tutor.js?v=<?php echo intval(@filemtime(dirname(dirname(__DIR__)) . '/include/ai-tutor.js')); ?>"></script>
<?php
if ($tutor_spa) {
    echo "</body></html>";
} elseif (file_exists(__DIR__ . "/../$OJ_TEMPLATE/footer.php")) {
    include("template/$OJ_TEMPLATE/footer.php");
}
?>
