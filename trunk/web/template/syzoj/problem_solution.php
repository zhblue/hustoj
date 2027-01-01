<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    http_response_code(403);
    exit('Direct access is not allowed.');
}
// 题目题解列表/详情视图（syzoj 模板，其它模板无同名视图时复用本文件）
if (!isset($path_fix)) {
    $dir = basename(getcwd());
    $path_fix = ($dir == "discuss3") ? "../" : "";
}

$ps_error = isset($view_error) ? $view_error : '';
$ps_problem = isset($view_problem) && is_array($view_problem) ? $view_problem : null;
$ps_solution = isset($view_solution) && is_array($view_solution) ? $view_solution : null;
$ps_solutions = isset($view_solutions) && is_array($view_solutions) ? $view_solutions : array();
$ps_other = isset($view_other_solutions) && is_array($view_other_solutions) ? $view_other_solutions : array();
$ps_can_submit = !empty($view_can_submit);
$ps_can_edit = !empty($view_can_edit);
$ps_submit_reason = isset($view_submit_reason) ? $view_submit_reason : '';
$ps_notice = isset($view_notice) ? $view_notice : '';
$ps_is_manager = !empty($view_is_manager);
$ps_user_id = isset($view_user_id) ? $view_user_id : '';
$ps_solution_json = isset($view_solution_json) ? $view_solution_json : 'null';
$ps_title = isset($view_title) ? $view_title : (isset($MSG_PROBLEM_SOLUTION) ? $MSG_PROBLEM_SOLUTION : '题解');
$show_title = $ps_title . " - " . $OJ_NAME;

$ps_msg_solution = isset($MSG_PROBLEM_SOLUTION) ? $MSG_PROBLEM_SOLUTION : '题解';
$ps_msg_list = isset($MSG_PROBLEM_SOLUTION_LIST) ? $MSG_PROBLEM_SOLUTION_LIST : '题解列表';
$ps_msg_submit = isset($MSG_PROBLEM_SOLUTION_SUBMIT) ? $MSG_PROBLEM_SOLUTION_SUBMIT : '写题解';
$ps_msg_edit = isset($MSG_PROBLEM_SOLUTION_EDIT) ? $MSG_PROBLEM_SOLUTION_EDIT : '编辑题解';
$ps_msg_empty = isset($MSG_PROBLEM_SOLUTION_EMPTY) ? $MSG_PROBLEM_SOLUTION_EMPTY : '这道题还没有题解。';
$ps_msg_need_ac = isset($MSG_PROBLEM_SOLUTION_NEED_AC) ? $MSG_PROBLEM_SOLUTION_NEED_AC : '';
$ps_msg_disabled = isset($MSG_PROBLEM_SOLUTION_DISABLED) ? $MSG_PROBLEM_SOLUTION_DISABLED : '';

// marked / MathJax 资源
$ps_marked_src = '';
foreach (array("template/$OJ_TEMPLATE/js/marked.umd.js", "template/syzoj/js/marked.umd.js", "template/bs3/marked.min.js") as $c) {
    if (file_exists(__DIR__ . "/../../" . $c)) {
        $ps_marked_src = $OJ_CDN_URL . $path_fix . $c;
        break;
    }
}
$ps_mathjax_src = '';
if (!isset($OJ_MATHJAX) || $OJ_MATHJAX) {
    foreach (array("template/$OJ_TEMPLATE/js/tex-chtml.js", "template/$OJ_TEMPLATE/tex-chtml.js", "template/syzoj/js/tex-chtml.js", "template/bs3/tex-chtml.js") as $c) {
        if (file_exists(__DIR__ . "/../../" . $c)) {
            $ps_mathjax_src = $OJ_CDN_URL . $path_fix . $c;
            break;
        }
    }
}
?>
<?php
if (file_exists(__DIR__ . "/../$OJ_TEMPLATE/header.php")) {
    include("template/$OJ_TEMPLATE/header.php");
}
?>
<style>
.ps-wrap { max-width: 900px; margin: 0 auto; }
.ps-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 10px; padding: 18px 20px; margin-top: 16px; }
.ps-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
.ps-title { margin: 0; font-size: 24px; line-height: 1.35; }
.ps-meta { color: #6b7280; font-size: 13px; margin-top: 8px; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.ps-badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 12px; border: 1px solid transparent; }
.ps-badge.approved { background: #e8f7ee; color: #166534; border-color: #bbf7d0; }
.ps-badge.pending { background: #fff7e6; color: #8a5a00; border-color: #f5d19a; }
.ps-badge.rejected { background: #fdecec; color: #991b1b; border-color: #fecaca; }
.ps-badge.source { background: #eef2ff; color: #3730a3; border-color: #c7d2fe; }
.ps-notice { background: #fff7e6; border: 1px solid #f5d19a; color: #8a5a00; border-radius: 8px; padding: 10px 12px; margin-top: 12px; font-size: 14px; }
.ps-tip { color: #6b7280; font-size: 13px; }
.ps-btn { display: inline-block; border: 1px solid #d1d5db; background: #fff; color: #374151; border-radius: 8px; padding: 7px 14px; font-size: 14px; text-decoration: none; cursor: pointer; }
.ps-btn:hover { background: #f3f4f6; text-decoration: none; }
.ps-btn.primary { background: #2563eb; border-color: #2563eb; color: #fff; }
.ps-btn.primary:hover { background: #1d4ed8; }
.ps-list { margin-top: 8px; }
.ps-list-item { padding: 14px 0; border-bottom: 1px solid #eef0f3; }
.ps-list-item:last-child { border-bottom: none; }
.ps-list-title { font-size: 17px; font-weight: 600; color: #1f2937; }
.ps-list-title a { color: #1f2937; }
.ps-excerpt { color: #4b5563; font-size: 14px; margin-top: 6px; line-height: 1.6; }
.ps-content { margin-top: 16px; line-height: 1.75; font-size: 15px; color: #1f2937; word-break: break-word; }
.ps-content h1, .ps-content h2, .ps-content h3, .ps-content h4 { margin: 1.1em 0 0.5em; line-height: 1.4; }
.ps-content h2 { font-size: 21px; border-bottom: 1px solid #eef0f3; padding-bottom: 4px; }
.ps-content h3 { font-size: 18px; }
.ps-content p { margin: 0.7em 0; }
.ps-content ul, .ps-content ol { padding-left: 1.6em; margin: 0.6em 0; }
.ps-content pre { background: #111827; color: #f3f4f6; padding: 12px 14px; border-radius: 8px; overflow-x: auto; margin: 10px 0; font-size: 13px; line-height: 1.55; }
.ps-content code { font-family: Consolas, Monaco, monospace; }
.ps-content :not(pre) > code { background: #eef0f3; padding: 1px 5px; border-radius: 4px; }
.ps-content blockquote { border-left: 4px solid #cbd5e1; margin: 0.8em 0; padding: 4px 12px; color: #4b5563; background: #f8fafc; }
.ps-content table { border-collapse: collapse; margin: 10px 0; }
.ps-content th, .ps-content td { border: 1px solid #d1d5db; padding: 6px 10px; }
.ps-content img { max-width: 100%; }
.ps-content mjx-container { max-width: 100%; overflow-x: auto; overflow-y: hidden; }
.ps-content mjx-container[display="true"] { display: block; padding: 2px 0; }
.ps-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.ps-other { margin-top: 18px; font-size: 14px; }
.ps-other a { margin-right: 12px; }
</style>

<div class="padding ps-wrap">
<?php if ($ps_error !== ''): ?>
    <div class="ps-card">
        <h1 class="ps-title"><?php echo htmlspecialchars($ps_msg_solution); ?></h1>
        <div class="ps-notice"><?php echo htmlspecialchars($ps_error); ?></div>
        <div class="ps-actions">
            <?php if ($ps_problem): ?>
                <a class="ps-btn" href="problem_solution.php?pid=<?php echo intval($ps_problem['problem_id']); ?>"><?php echo htmlspecialchars($ps_msg_list); ?></a>
                <a class="ps-btn" href="problem.php?id=<?php echo intval($ps_problem['problem_id']); ?>"><?php echo htmlspecialchars(isset($MSG_Return) ? $MSG_Return : '返回题目'); ?></a>
            <?php else: ?>
                <a class="ps-btn" href="problemset.php"><?php echo htmlspecialchars(isset($MSG_PROBLEM) ? $MSG_PROBLEM : '题库'); ?></a>
            <?php endif; ?>
        </div>
    </div>
<?php elseif ($ps_solution && $ps_problem): ?>
    <?php
    $st = intval($ps_solution['status']);
    $badge_class = $st === 1 ? 'approved' : ($st === 2 ? 'rejected' : 'pending');
    ?>
    <div class="ps-card">
        <div class="ps-head">
            <h1 class="ps-title"><?php echo htmlspecialchars($ps_solution['title']); ?></h1>
            <div class="ps-actions" style="margin-top:0">
                <a class="ps-btn" href="problem_solution.php?pid=<?php echo intval($ps_problem['problem_id']); ?>"><?php echo htmlspecialchars($ps_msg_list); ?></a>
                <?php if ($ps_can_edit && !$ps_is_manager): ?>
                    <a class="ps-btn" href="problem_solution_submit.php?id=<?php echo intval($ps_solution['id']); ?>"><?php echo htmlspecialchars($ps_msg_edit); ?></a>
                <?php endif; ?>
                <?php if ($ps_is_manager): ?>
                    <a class="ps-btn" href="admin/problem_solution_edit.php?id=<?php echo intval($ps_solution['id']); ?>"><?php echo htmlspecialchars($ps_msg_edit); ?></a>
                <?php endif; ?>
            </div>
        </div>
        <div class="ps-meta">
            <span><?php echo htmlspecialchars(isset($MSG_PROBLEM) ? $MSG_PROBLEM : '题目'); ?>：<a href="problem.php?id=<?php echo intval($ps_problem['problem_id']); ?>">#<?php echo intval($ps_problem['problem_id']); ?> <?php echo htmlspecialchars($ps_problem['title']); ?></a></span>
            <span><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_AUTHOR) ? $MSG_PROBLEM_SOLUTION_AUTHOR : '作者'); ?>：<?php if (trim((string)$ps_solution['user_id']) !== ''): ?><a href="userinfo.php?user=<?php echo urlencode($ps_solution['user_id']); ?>"><?php echo htmlspecialchars($ps_solution['user_id']); ?></a><?php else: ?><?php echo htmlspecialchars(problem_solution_author_label($ps_solution['user_id'])); ?><?php endif; ?></span>
            <span><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_TIME) ? $MSG_PROBLEM_SOLUTION_TIME : '更新时间'); ?>：<?php echo htmlspecialchars($ps_solution['update_time']); ?></span>
            <span class="ps-badge source"><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_SOURCE) ? $MSG_PROBLEM_SOLUTION_SOURCE : '来源'); ?>：<?php echo htmlspecialchars(problem_solution_source_label($ps_solution['source'])); ?></span>
            <?php if ($st !== 1): ?>
                <span class="ps-badge <?php echo $badge_class; ?>"><?php echo htmlspecialchars(problem_solution_status_label($st)); ?></span>
            <?php endif; ?>
        </div>
        <?php if ($st !== 1): ?>
            <div class="ps-notice">
                <?php if ($st === 0): ?>该题解正在等待管理员审核，目前仅作者和管理员可见。<?php else: ?>该题解未通过审核，目前仅作者和管理员可见。<?php endif; ?>
            </div>
        <?php endif; ?>
        <?php if ($ps_notice !== '' && $st === 0): ?>
            <div class="ps-notice"><?php echo htmlspecialchars($ps_notice); ?></div>
        <?php endif; ?>
        <div id="ps-content" class="ps-content"></div>
        <?php if (!empty($ps_other)): ?>
            <div class="ps-other">
                <strong>更多题解：</strong>
                <?php foreach ($ps_other as $o): ?>
                    <a href="problem_solution.php?id=<?php echo intval($o['id']); ?>"><?php echo htmlspecialchars($o['title']); ?></a>
                <?php endforeach; ?>
            </div>
        <?php endif; ?>
    </div>
<?php elseif ($ps_problem): ?>
    <div class="ps-card">
        <div class="ps-head">
            <div>
                <h1 class="ps-title"><?php echo htmlspecialchars($ps_msg_solution); ?> · <?php echo htmlspecialchars($ps_problem['title']); ?></h1>
                <div class="ps-meta">
                    <span><a href="problem.php?id=<?php echo intval($ps_problem['problem_id']); ?>">#<?php echo intval($ps_problem['problem_id']); ?> <?php echo htmlspecialchars($ps_problem['title']); ?></a></span>
                    <span><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_TIP) ? $MSG_PROBLEM_SOLUTION_TIP : ''); ?></span>
                </div>
            </div>
            <div class="ps-actions" style="margin-top:0">
                <?php if ($ps_can_submit): ?>
                    <a class="ps-btn primary" href="problem_solution_submit.php?pid=<?php echo intval($ps_problem['problem_id']); ?>"><?php echo htmlspecialchars($ps_msg_submit); ?></a>
                <?php endif; ?>
                <?php if ($ps_is_manager): ?>
                    <a class="ps-btn" href="admin/problem_solution_list.php?problem_id=<?php echo intval($ps_problem['problem_id']); ?>">管理题解</a>
                <?php endif; ?>
            </div>
        </div>
        <?php if ($ps_notice !== ''): ?>
            <div class="ps-notice"><?php echo htmlspecialchars($ps_notice); ?></div>
        <?php endif; ?>
        <?php if (!$ps_can_submit): ?>
            <div class="ps-meta">
                <?php if ($ps_user_id === ''): ?>
                    <span><a href="loginpage.php">登录</a> 后，已通过本题的用户可以编写题解。</span>
                <?php else: ?>
                    <span><?php echo htmlspecialchars($ps_submit_reason); ?></span>
                <?php endif; ?>
            </div>
        <?php endif; ?>
    </div>

    <div class="ps-card ps-list">
        <?php if (empty($ps_solutions)): ?>
            <p class="ps-tip"><?php echo htmlspecialchars($ps_msg_empty); ?></p>
        <?php else: ?>
            <?php foreach ($ps_solutions as $s):
                $st = intval($s['status']);
                $badge_class = $st === 1 ? 'approved' : ($st === 2 ? 'rejected' : 'pending');
                $excerpt = trim(preg_replace('/\s+/', ' ', strip_tags((string)$s['content'])));
                $excerpt = function_exists('mb_substr') ? mb_substr($excerpt, 0, 140, 'UTF-8') : substr($excerpt, 0, 140);
            ?>
                <div class="ps-list-item">
                    <div class="ps-list-title">
                        <a href="problem_solution.php?id=<?php echo intval($s['id']); ?>"><?php echo htmlspecialchars($s['title']); ?></a>
                        <?php if ($st !== 1): ?>
                            <span class="ps-badge <?php echo $badge_class; ?>"><?php echo htmlspecialchars(problem_solution_status_label($st)); ?></span>
                        <?php endif; ?>
                    </div>
                    <div class="ps-meta">
                        <span><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_AUTHOR) ? $MSG_PROBLEM_SOLUTION_AUTHOR : '作者'); ?>：<?php echo htmlspecialchars(problem_solution_author_label($s['user_id'])); ?></span>
                        <span><?php echo htmlspecialchars(isset($MSG_PROBLEM_SOLUTION_TIME) ? $MSG_PROBLEM_SOLUTION_TIME : '更新时间'); ?>：<?php echo htmlspecialchars($s['update_time']); ?></span>
                        <span class="ps-badge source"><?php echo htmlspecialchars(problem_solution_source_label($s['source'])); ?></span>
                    </div>
                    <?php if ($excerpt !== ''): ?>
                        <div class="ps-excerpt"><?php echo htmlspecialchars($excerpt); ?><?php echo (function_exists('mb_strlen') ? mb_strlen(strip_tags((string)$s['content']), 'UTF-8') : strlen(strip_tags((string)$s['content']))) > 140 ? '…' : ''; ?></div>
                    <?php endif; ?>
                </div>
            <?php endforeach; ?>
        <?php endif; ?>
    </div>
<?php endif; ?>
</div>

<?php if ($ps_marked_src !== ''): ?>
<script src="<?php echo htmlspecialchars($ps_marked_src); ?>"></script>
<?php endif; ?>
<?php if ($ps_mathjax_src !== ''): ?>
<script>
window.OJ_MATHJAX = {typeset: false, extended: true};
</script>
<script src="<?php echo $OJ_CDN_URL . $path_fix; ?>include/mathjax-config.js"></script>
<script id="MathJax-script" async src="<?php echo htmlspecialchars($ps_mathjax_src); ?>"></script>
<?php endif; ?>
<script src="<?php echo $OJ_CDN_URL . $path_fix; ?>include/problem-solution.js"></script>
<?php if ($ps_solution && $ps_problem && $ps_error === ''): ?>
<script>
window.OJ_PS_DETAIL = <?php echo $ps_solution_json; ?>;
(function () {
  var el = document.getElementById('ps-content');
  if (el && window.OJProblemSolution && window.OJ_PS_DETAIL) {
    window.OJProblemSolution.render(el, window.OJ_PS_DETAIL.content || '');
  }
})();
</script>
<?php endif; ?>
<?php
if (file_exists(__DIR__ . "/../$OJ_TEMPLATE/footer.php")) {
    include("template/$OJ_TEMPLATE/footer.php");
}
?>
