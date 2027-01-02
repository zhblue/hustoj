<?php
require_once(__DIR__ . "/../../include/markdown_editor.inc.php");
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    http_response_code(403);
    exit('Direct access is not allowed.');
}
// 用户编写/编辑题解视图
if (!isset($path_fix)) {
    $dir = basename(getcwd());
    $path_fix = ($dir == "discuss3") ? "../" : "";
}

$pe_error = isset($view_error) ? $view_error : '';
$pe_problem = isset($view_problem) && is_array($view_problem) ? $view_problem : null;
$pe_solution = isset($view_solution) && is_array($view_solution) ? $view_solution : null;
$pe_can_submit = !empty($view_can_submit);
$pe_title = isset($view_title) ? $view_title : (isset($MSG_PROBLEM_SOLUTION_SUBMIT) ? $MSG_PROBLEM_SOLUTION_SUBMIT : '写题解');
$show_title = $pe_title . " - " . $OJ_NAME;
$pe_is_edit = ($pe_solution && !empty($pe_solution['id']));
$pe_msg_submit = isset($MSG_PROBLEM_SOLUTION_SUBMIT) ? $MSG_PROBLEM_SOLUTION_SUBMIT : '写题解';
$pe_msg_edit = isset($MSG_PROBLEM_SOLUTION_EDIT) ? $MSG_PROBLEM_SOLUTION_EDIT : '编辑题解';
$pe_msg_title = isset($MSG_PROBLEM_SOLUTION_TITLE) ? $MSG_PROBLEM_SOLUTION_TITLE : '题解标题';
$pe_msg_content = isset($MSG_PROBLEM_SOLUTION_CONTENT) ? $MSG_PROBLEM_SOLUTION_CONTENT : '题解内容';
$pe_msg_tip = isset($MSG_PROBLEM_SOLUTION_TIP) ? $MSG_PROBLEM_SOLUTION_TIP : '';
?>
<?php
if (file_exists(__DIR__ . "/../$OJ_TEMPLATE/header.php")) {
    include("template/$OJ_TEMPLATE/header.php");
}
?>
<style>
.pe-wrap { max-width: 900px; margin: 0 auto; }
.pe-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 10px; padding: 18px 20px; margin-top: 16px; }
.pe-head { margin: 0 0 8px; font-size: 24px; }
.pe-ctx { background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px 12px; margin: 10px 0 14px; font-size: 14px; }
.pe-notice { background: #fff7e6; border: 1px solid #f5d19a; color: #8a5a00; border-radius: 8px; padding: 10px 12px; margin: 10px 0; font-size: 14px; }
.pe-field { margin-top: 12px; }
.pe-field label { display: block; font-weight: 600; margin-bottom: 6px; }
.pe-field input[type=text], .pe-field textarea { width: 100%; box-sizing: border-box; border: 1px solid #d1d5db; border-radius: 8px; padding: 10px 12px; font-size: 14px; line-height: 1.6; font-family: inherit; }
.pe-field textarea { min-height: 380px; resize: vertical; font-family: Consolas, Monaco, monospace; }
.pe-actions { display: flex; gap: 10px; align-items: center; margin-top: 14px; }
.pe-btn { display: inline-block; border: 1px solid #d1d5db; background: #fff; color: #374151; border-radius: 8px; padding: 8px 16px; font-size: 14px; text-decoration: none; cursor: pointer; }
.pe-btn.primary { background: #2563eb; border-color: #2563eb; color: #fff; }
.pe-tip { color: #6b7280; font-size: 13px; margin-top: 8px; }
</style>

<div class="padding pe-wrap">
<?php if ($pe_error !== ''): ?>
    <div class="pe-card">
        <h1 class="pe-head"><?php echo htmlspecialchars($pe_msg_submit); ?></h1>
        <div class="pe-notice"><?php echo htmlspecialchars($pe_error); ?></div>
        <div class="pe-actions">
            <?php if ($pe_problem): ?>
                <a class="pe-btn" href="problem_solution.php?pid=<?php echo intval($pe_problem['problem_id']); ?>">返回题解列表</a>
                <a class="pe-btn" href="problem.php?id=<?php echo intval($pe_problem['problem_id']); ?>">返回题目</a>
            <?php else: ?>
                <a class="pe-btn" href="problemset.php">返回题库</a>
            <?php endif; ?>
        </div>
    </div>
<?php elseif ($pe_can_submit && $pe_problem): ?>
    <div class="pe-card">
        <h1 class="pe-head"><?php echo htmlspecialchars($pe_is_edit ? $pe_msg_edit : $pe_msg_submit); ?></h1>
        <div class="pe-ctx">
            当前题目：<a href="problem.php?id=<?php echo intval($pe_problem['problem_id']); ?>"><strong>#<?php echo intval($pe_problem['problem_id']); ?> <?php echo htmlspecialchars($pe_problem['title']); ?></strong></a>
            <br><?php echo htmlspecialchars($pe_msg_tip); ?>
        </div>
        <?php if ($pe_is_edit && intval($pe_solution['status']) === 2): ?>
            <div class="pe-notice">该题解之前未通过审核，修改并重新提交后将再次进入待审核状态。</div>
        <?php else: ?>
            <div class="pe-notice">提交后需要管理员审核通过，其他用户才能查看。</div>
        <?php endif; ?>
        <form action="problem_solution_submit.php" method="post">
            <input type="hidden" name="pid" value="<?php echo intval($pe_problem['problem_id']); ?>">
            <?php if ($pe_is_edit): ?>
                <input type="hidden" name="id" value="<?php echo intval($pe_solution['id']); ?>">
            <?php endif; ?>
            <?php require_once("include/set_post_key.php"); ?>
            <div class="pe-field">
                <label for="ps-title-input"><?php echo htmlspecialchars($pe_msg_title); ?></label>
                <input type="text" id="ps-title-input" name="title" maxlength="200" required value="<?php echo htmlspecialchars(isset($pe_solution['title']) ? $pe_solution['title'] : ''); ?>" placeholder="用一句话概括这篇题解，例如：A+B Problem 的读入细节与边界分析">
            </div>
            <div class="pe-field">
                <label for="ps-content-input"><?php echo htmlspecialchars($pe_msg_content); ?></label>
                <textarea id="ps-content-input" name="content" data-markdown-editor="1" data-draft-key="solution-user-<?php echo !empty($pe_is_edit) ? ('edit-' . intval($pe_solution['id'])) : ('new-' . intval($pe_problem['problem_id'])); ?>" required placeholder="支持 Markdown 和 LaTeX 公式（$...$ / $$...$$）。可以分析题意、思路、正确性、复杂度与易错点，不一定需要完整代码。"><?php echo htmlspecialchars(isset($pe_solution['content']) ? $pe_solution['content'] : ''); ?></textarea>
            </div>
            <div class="pe-actions">
                <button type="submit" class="pe-btn primary">提交题解</button>
                <a class="pe-btn" href="problem_solution.php?pid=<?php echo intval($pe_problem['problem_id']); ?>">返回题解列表</a>
            </div>
            <p class="pe-tip">提示：请独立完成分析，不要直接照抄他人代码或题解。</p>
        </form>
    </div>
<?php endif; ?>
</div>
<?php echo oj_markdown_editor_assets(''); ?>
<?php
if (file_exists(__DIR__ . "/../$OJ_TEMPLATE/footer.php")) {
    include("template/$OJ_TEMPLATE/footer.php");
}
?>
