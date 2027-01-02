<?php
if (__FILE__ === $_SERVER['SCRIPT_FILENAME']) {
    http_response_code(403);
    exit('Direct access is not allowed.');
}
if (!isset($path_fix)) {
    $dir = basename(getcwd());
    $path_fix = ($dir == "discuss3") ? "../" : "";
}
$cc_cid = isset($cid) ? intval($cid) : 0;
$cc_rows = isset($clar_rows) && is_array($clar_rows) ? $clar_rows : array();
$cc_problems = isset($clar_problems) && is_array($clar_problems) ? $clar_problems : array();
$cc_manager = !empty($clar_is_manager);
$cc_can_ask = !empty($clar_can_ask);
$cc_user = isset($clar_user_id) ? (string)$clar_user_id : '';
$cc_notice = isset($clar_notice) ? (string)$clar_notice : '';
$cc_error = isset($clar_error) ? (string)$clar_error : '';
$cc_closed = !empty($clar_ask_closed);
$cc_total = isset($clar_total) ? intval($clar_total) : count($cc_rows);
$cc_page = isset($clar_page) ? intval($clar_page) : 1;
$cc_pages = isset($clar_pages) ? intval($clar_pages) : 1;
$show_title = (isset($MSG_CONTEST) ? $MSG_CONTEST : 'Contest') . ' ' . $cc_cid . ' - 提问与澄清 - ' . $OJ_NAME;
?>
<?php
if (file_exists(__DIR__ . "/../$OJ_TEMPLATE/header.php")) {
    include("template/$OJ_TEMPLATE/header.php");
}
?>
<style>
.cc-wrap { max-width: 900px; margin: 0 auto; }
.cc-head { margin-bottom: 4px; }
.cc-sub { color: #6b7280; font-size: 14px; margin-top: -4px; }
.cc-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 10px; padding: 14px 16px; margin-top: 14px; }
.cc-notice { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; border-radius: 8px; padding: 9px 12px; margin-top: 12px; }
.cc-error { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; border-radius: 8px; padding: 9px 12px; margin-top: 12px; }
.cc-field textarea, .cc-field select { width: 100%; box-sizing: border-box; border: 1px solid #d1d5db; border-radius: 8px; padding: 9px 11px; font-size: 14px; font-family: inherit; line-height: 1.55; }
.cc-field textarea { min-height: 90px; resize: vertical; }
.cc-field { margin-top: 10px; }
.cc-btn { display: inline-block; border: 1px solid #2563eb; background: #2563eb; color: #fff; border-radius: 8px; padding: 7px 14px; font-size: 14px; cursor: pointer; text-decoration: none; }
.cc-btn.light { background: #fff; color: #374151; border-color: #d1d5db; }
.cc-btn.danger { background: #dc2626; border-color: #dc2626; }
.cc-btn.small { padding: 4px 10px; font-size: 12px; }
.cc-q { margin-top: 14px; padding-top: 12px; border-top: 1px solid #eef0f3; }
.cc-q:first-of-type { border-top: none; padding-top: 0; margin-top: 6px; }
.cc-meta { font-size: 13px; color: #6b7280; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 6px; }
.cc-question { white-space: pre-wrap; word-break: break-word; font-size: 14px; line-height: 1.65; background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 8px; padding: 9px 12px; }
.cc-answer { margin-top: 8px; white-space: pre-wrap; word-break: break-word; font-size: 14px; line-height: 1.65; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 9px 12px; }
.cc-pending { margin-top: 8px; font-size: 13px; color: #92400e; background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 7px 10px; }
.cc-tag { display: inline-block; font-size: 12px; padding: 1px 7px; border-radius: 999px; border: 1px solid #d1d5db; color: #4b5563; background: #f9fafb; }
.cc-tag.public { border-color: #86efac; color: #166534; background: #f0fdf4; }
.cc-tag.private { border-color: #fcd34d; color: #92400e; background: #fffbeb; }
.cc-manage { margin-top: 10px; padding-top: 10px; border-top: 1px dashed #e5e7eb; }
.cc-check { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: #374151; margin: 8px 0; }
.cc-empty { color: #6b7280; text-align: center; padding: 26px 0; }
.cc-pager { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 10px 0; font-size: 13px; }
.cc-pager a, .cc-pager span.cur { display: inline-block; min-width: 26px; text-align: center; padding: 3px 8px; border: 1px solid #d1d5db; border-radius: 6px; text-decoration: none; color: #374151; background: #fff; }
.cc-pager span.cur { background: #2563eb; border-color: #2563eb; color: #fff; }
.cc-pager a:hover { background: #eef2ff; }
</style>
<div class="padding cc-wrap">
    <h1 class="ui header cc-head">提问与澄清</h1>
    <p class="cc-sub">
        比赛：<a href="contest.php?cid=<?php echo $cc_cid; ?>"><?php echo htmlspecialchars(isset($clar_contest_title) ? $clar_contest_title : ''); ?></a>
        · <a href="contest.php?cid=<?php echo $cc_cid; ?>">返回比赛</a>
        · <a href="status.php?cid=<?php echo $cc_cid; ?>">提交记录</a>
    </p>

    <?php if ($cc_notice !== ''): ?><div class="cc-notice"><?php echo htmlspecialchars($cc_notice); ?></div><?php endif; ?>
    <?php if ($cc_error !== ''): ?><div class="cc-error"><?php echo htmlspecialchars($cc_error); ?></div><?php endif; ?>

    <?php if ($cc_can_ask): ?>
        <div class="cc-card">
            <form method="post" action="contest_clarification.php?cid=<?php echo $cc_cid; ?>">
                <?php require("include/set_post_key.php"); ?>
                <input type="hidden" name="action" value="ask">
                <div class="cc-field">
                    <label for="cc-problem">关联题目（可选）</label>
                    <select id="cc-problem" name="problem_id">
                        <option value="0">不针对具体题目 / 通用问题</option>
                        <?php foreach ($cc_problems as $pinfo): ?>
                            <option value="<?php echo intval($pinfo['pid']); ?>"><?php echo htmlspecialchars($pinfo['label'] . ' - ' . $pinfo['title']); ?></option>
                        <?php endforeach; ?>
                    </select>
                </div>
                <div class="cc-field">
                    <label for="cc-question">你的问题（最多 1000 字）</label>
                    <textarea id="cc-question" name="question" maxlength="1000" required placeholder="例如：样例 2 的输出是否写错了？/ 题目中的“连续子段”是否允许为空？"></textarea>
                </div>
                <div class="cc-field">
                    <button type="submit" class="cc-btn">提交提问</button>
                    <span style="color:#6b7280;font-size:12px;margin-left:8px;">回答默认仅你和管理员可见，管理员可选择公开给所有选手。</span>
                </div>
            </form>
        </div>
    <?php elseif ($cc_user === ''): ?>
        <div class="cc-card">请先 <a href="loginpage.php">登录</a> 后提问。</div>
    <?php elseif ($cc_closed): ?>
        <div class="cc-card">比赛已结束，提问已关闭。仍可查看公开问答与你本人的提问。</div>
    <?php endif; ?>

    <div class="cc-card">
        <h3 style="margin:0 0 8px;font-size:17px;"><?php echo $cc_manager ? '全部提问（管理员视图）' : '提问与回答'; ?>（<?php echo $cc_total; ?>）</h3>
        <?php if ($cc_pages > 1): ?>
            <div class="cc-pager">
                <?php if ($cc_page > 1): ?><a href="contest_clarification.php?cid=<?php echo $cc_cid; ?>&page=<?php echo $cc_page - 1; ?>">上一页</a><?php endif; ?>
                <?php
                $cc_start = max(1, $cc_page - 2);
                $cc_end = min($cc_pages, $cc_page + 2);
                for ($cc_p = $cc_start; $cc_p <= $cc_end; $cc_p++):
                ?>
                    <?php if ($cc_p === $cc_page): ?>
                        <span class="cur"><?php echo $cc_p; ?></span>
                    <?php else: ?>
                        <a href="contest_clarification.php?cid=<?php echo $cc_cid; ?>&page=<?php echo $cc_p; ?>"><?php echo $cc_p; ?></a>
                    <?php endif; ?>
                <?php endfor; ?>
                <?php if ($cc_page < $cc_pages): ?><a href="contest_clarification.php?cid=<?php echo $cc_cid; ?>&page=<?php echo $cc_page + 1; ?>">下一页</a><?php endif; ?>
                <span style="color:#6b7280;">第 <?php echo $cc_page; ?> / <?php echo $cc_pages; ?> 页，共 <?php echo $cc_total; ?> 条</span>
            </div>
        <?php endif; ?>
        <?php if (empty($cc_rows)): ?>
            <div class="cc-empty">还没有提问记录。</div>
        <?php else: foreach ($cc_rows as $row):
            $rid = intval($row['id']);
            $rpid = intval($row['problem_id']);
            $rst = intval($row['status']);
            $rpub = intval($row['is_public']);
            $is_owner = ($cc_user !== '' && $cc_user === (string)$row['user_id']);
            $plabel = '';
            if ($rpid > 0 && isset($cc_problems[$rpid])) $plabel = $cc_problems[$rpid]['label'] . ' - ' . $cc_problems[$rpid]['title'];
        ?>
            <div class="cc-q" id="cc-q-<?php echo $rid; ?>">
                <div class="cc-meta">
                    <strong>#<?php echo $rid; ?></strong>
                    <?php if ($rpid > 0): ?>
                        <span>题目：<?php echo htmlspecialchars($plabel !== '' ? $plabel : ('#' . $rpid)); ?></span>
                    <?php else: ?>
                        <span>通用问题</span>
                    <?php endif; ?>
                    <span><?php echo htmlspecialchars($row['create_time']); ?></span>
                    <?php if ($rst !== 1): ?><span class="cc-tag private">待回答</span><?php elseif ($rpub): ?><span class="cc-tag public">已公开</span><?php else: ?><span class="cc-tag private">仅提问者可见</span><?php endif; ?>
                    <?php if ($cc_manager || $is_owner): ?>
                        <span>提问者：<?php echo htmlspecialchars($is_owner ? ($cc_user . '（我）') : $row['user_id']); ?></span>
                    <?php else: ?>
                        <span>提问者：其他选手</span>
                    <?php endif; ?>
                </div>
                <div class="cc-question"><?php echo htmlspecialchars($row['question']); ?></div>
                <?php if ($rst === 1 && trim((string)$row['answer']) !== ''): ?>
                    <div class="cc-answer"><?php echo htmlspecialchars($row['answer']); ?></div>
                    <?php if (trim((string)$row['answer_user']) !== ''): ?>
                        <div style="font-size:12px;color:#6b7280;margin-top:4px;">回答者：<?php echo htmlspecialchars($row['answer_user']); ?> · <?php echo htmlspecialchars($row['update_time']); ?></div>
                    <?php endif; ?>
                <?php elseif ($rst !== 1): ?>
                    <div class="cc-pending">等待管理员回答…</div>
                <?php endif; ?>

                <?php if ($cc_manager): ?>
                    <div class="cc-manage">
                        <form method="post" action="contest_clarification.php?cid=<?php echo $cc_cid; ?>">
                            <?php require("include/set_post_key.php"); ?>
                            <input type="hidden" name="action" value="answer">
                            <input type="hidden" name="id" value="<?php echo $rid; ?>">
                            <div class="cc-field">
                                <label>回答内容（最多 2000 字）</label>
                                <textarea name="answer" maxlength="2000" required placeholder="输入回答，可解释题意、数据范围或更正题面错误…"><?php echo htmlspecialchars((string)$row['answer']); ?></textarea>
                            </div>
                            <label class="cc-check">
                                <input type="checkbox" name="is_public" value="1" <?php echo $rpub ? 'checked' : ''; ?>>
                                公开给所有选手（不勾选则仅提问者可见）
                            </label>
                            <div>
                                <button type="submit" class="cc-btn small">保存回答</button>
                            </div>
                        </form>
                        <form method="post" action="contest_clarification.php?cid=<?php echo $cc_cid; ?>" style="display:inline;" onsubmit="return confirm('确定删除该提问及回答吗？');">
                            <?php require("include/set_post_key.php"); ?>
                            <input type="hidden" name="action" value="delete">
                            <input type="hidden" name="id" value="<?php echo $rid; ?>">
                            <button type="submit" class="cc-btn small danger" style="margin-top:6px;">删除提问</button>
                        </form>
                    </div>
                <?php endif; ?>
            </div>
        <?php endforeach; endif; ?>
        <?php if ($cc_pages > 1): ?>
            <div class="cc-pager" style="justify-content:center;">
                <?php if ($cc_page > 1): ?><a href="contest_clarification.php?cid=<?php echo $cc_cid; ?>&page=<?php echo $cc_page - 1; ?>">上一页</a><?php endif; ?>
                <span style="color:#6b7280;">第 <?php echo $cc_page; ?> / <?php echo $cc_pages; ?> 页</span>
                <?php if ($cc_page < $cc_pages): ?><a href="contest_clarification.php?cid=<?php echo $cc_cid; ?>&page=<?php echo $cc_page + 1; ?>">下一页</a><?php endif; ?>
            </div>
        <?php endif; ?>
    </div>
</div>
<?php
if (file_exists(__DIR__ . "/../$OJ_TEMPLATE/footer.php")) {
    include("template/$OJ_TEMPLATE/footer.php");
}
?>
