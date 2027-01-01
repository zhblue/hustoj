<?php
require_once("admin-header.php");

// AI 任务队列管理只对管理员开放
if (!isset($_SESSION[$skpre.'_administrator'])) {
    echo "<div style='padding:20px;'>仅管理员可访问 AI 任务队列。</div>";
    exit(1);
}

function aq_e($s) {
    return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
}

function aq_cut($s, $n = 80) {
    $s = trim((string)$s);
    $s = preg_replace('/\s+/u', ' ', $s);
    if (function_exists('mb_strlen') && function_exists('mb_substr')) {
        if (mb_strlen($s, 'UTF-8') > $n) return mb_substr($s, 0, $n, 'UTF-8') . '…';
        return $s;
    }
    if (strlen($s) > $n * 3) return substr($s, 0, $n * 3) . '…';
    return $s;
}

function aq_pre_text($s, $limit = 12000) {
    $s = (string)$s;
    if (strlen($s) > $limit) {
        $s = substr($s, 0, $limit) . "\n…（内容过长，已截断）";
    }
    return $s;
}

function aq_postkey_field() {
    global $skpre;
    if (!isset($_SESSION[$skpre.'_'.'postkey'])) {
        $_SESSION[$skpre.'_'.'postkey'] = strtoupper(substr(MD5($_SESSION[$skpre.'_'.'user_id'].rand(0,9999999)),0,10));
    }
    return '<input type="hidden" name="postkey" value="' . aq_e($_SESSION[$skpre.'_'.'postkey']) . '">';
}

$task_type_labels = array(
    'ai_tutor.php' => 'AI 助教',
    'problem_solution.php' => 'AI 题解',
    'reinfo.php' => '运行错误求助',
    'ceinfo.php' => '编译错误求助',
    'submitpage.php' => '代码生成',
    'phpfm.php' => '代码/数据生成',
    'problem_list.php' => '题目分类',
    'problem.php' => '题目解答',
    'recommend.php' => '推荐题目',
);
$status_labels = array(
    0 => '待处理',
    1 => '处理中',
    2 => '已完成',
    3 => '失败',
);

// ---------------------------------------------------------------------------
// 检查任务表是否存在
// ---------------------------------------------------------------------------
$table_row = pdo_query("SELECT COUNT(*) AS c FROM information_schema.tables WHERE table_schema=? AND table_name='openai_task_queue'", $DB_NAME);
$table_exists = !empty($table_row) && intval($table_row[0]['c']) > 0;
if (!$table_exists) {
    echo "<div style='max-width:900px;margin:24px auto;padding:18px;border:1px solid #fecdca;background:#fef3f2;color:#b42318;border-radius:6px;'>openai_task_queue 表不存在，请先执行后台“更新数据库”或导入最新数据库结构。</div>";
    exit(1);
}

// ---------------------------------------------------------------------------
// 处理重试 / 恢复任务（POST）
// ---------------------------------------------------------------------------
$msg = '';
$msg_type = 'info';
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['do'])) {
    require_once("../include/check_post_key.php");
    $do = isset($_POST['do']) ? (string)$_POST['do'] : '';
    $qid = isset($_POST['id']) ? intval($_POST['id']) : 0;

    if ($do === 'retry') {
        $rows = pdo_query("SELECT id, task_type, solution_id, status FROM openai_task_queue WHERE id=?", $qid);
        if (empty($rows)) {
            $msg = "任务 #{$qid} 不存在。";
            $msg_type = 'danger';
        } elseif (intval($rows[0]['status']) !== 3) {
            $msg = "只有失败状态的任务可以重试（任务 #{$qid} 当前状态为 " . (isset($status_labels[intval($rows[0]['status'])]) ? $status_labels[intval($rows[0]['status'])] : intval($rows[0]['status'])) . "）。";
            $msg_type = 'warning';
        } elseif ((string)$rows[0]['task_type'] === 'problem_solution.php') {
            $ps = pdo_query("SELECT id FROM problem_solution WHERE id=?", intval($rows[0]['solution_id']));
            if (empty($ps)) {
                $msg = "任务 #{$qid} 对应的题解草稿已删除，无法重试。";
                $msg_type = 'warning';
            } else {
                $affected = pdo_query("UPDATE openai_task_queue SET status=0, error_message=NULL, response_body=NULL, update_date=NOW() WHERE id=? AND status=3", $qid);
                if (intval($affected) > 0) {
                    $msg = "任务 #{$qid} 已重新加入队列。";
                    $msg_type = 'success';
                } else {
                    $msg = "任务 #{$qid} 状态已变化，未执行重试。";
                    $msg_type = 'warning';
                }
            }
        } else {
            $affected = pdo_query("UPDATE openai_task_queue SET status=0, error_message=NULL, response_body=NULL, update_date=NOW() WHERE id=? AND status=3", $qid);
            if (intval($affected) > 0) {
                $msg = "任务 #{$qid} 已重新加入队列。";
                $msg_type = 'success';
            } else {
                $msg = "任务 #{$qid} 状态已变化，未执行重试。";
                $msg_type = 'warning';
            }
        }
    } elseif ($do === 'recover') {
        $affected = pdo_query("UPDATE openai_task_queue SET status=0, update_date=NOW() WHERE id=? AND status=1 AND update_date < DATE_SUB(NOW(), INTERVAL 2 MINUTE)", $qid);
        if (intval($affected) > 0) {
            $msg = "任务 #{$qid} 已恢复为待处理。";
            $msg_type = 'success';
        } else {
            $msg = "任务 #{$qid} 不是超时处理中任务，未做修改。";
            $msg_type = 'warning';
        }
    } elseif ($do === 'recover_all') {
        $affected = pdo_query("UPDATE openai_task_queue SET status=0, update_date=NOW() WHERE status=1 AND update_date < DATE_SUB(NOW(), INTERVAL 2 MINUTE)");
        $affected = intval($affected);
        if ($affected > 0) {
            $msg = "已将 {$affected} 个超时的处理中任务恢复为待处理。";
            $msg_type = 'success';
        } else {
            $msg = '当前没有超过 2 分钟未更新的处理中任务。';
            $msg_type = 'info';
        }
    } else {
        $msg = '未知操作。';
        $msg_type = 'danger';
    }
}

// ---------------------------------------------------------------------------
// 任务详情
// ---------------------------------------------------------------------------
$view_id = isset($_GET['id']) ? intval($_GET['id']) : 0;
$row = null;
if ($view_id > 0) {
    $rows = pdo_query("SELECT * FROM openai_task_queue WHERE id=?", $view_id);
    if (!empty($rows)) $row = $rows[0];
}
?>
<style>
.aq-wrap { max-width: 1200px; margin: 0 auto; padding: 18px 20px 40px; font-family: Arial, "Microsoft YaHei", sans-serif; color: #333; }
.aq-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
.aq-head h2 { margin: 0; font-size: 20px; color: #2c5aa0; }
.aq-head .aq-sub { font-size: 12px; color: #666; margin-top: 4px; }
.aq-alert { padding: 10px 14px; border-radius: 4px; margin-bottom: 14px; font-size: 13px; }
.aq-alert-success { background: #ecfdf3; border: 1px solid #abefc6; color: #067647; }
.aq-alert-warning { background: #fffaeb; border: 1px solid #fedf89; color: #b54708; }
.aq-alert-danger { background: #fef3f2; border: 1px solid #fecdca; color: #b42318; }
.aq-alert-info { background: #eff8ff; border: 1px solid #b2ddff; color: #175cd3; }
.aq-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px; margin-bottom: 14px; }
.aq-stat { display: block; background: #fff; border-radius: 6px; box-shadow: 0 1px 4px rgba(0,0,0,.1); padding: 12px 14px; text-decoration: none !important; color: #333 !important; border: 2px solid transparent; }
.aq-stat:hover { border-color: #2c5aa0; }
.aq-stat.active { border-color: #2c5aa0; background: #f0f6ff; }
.aq-stat .num { font-size: 22px; font-weight: bold; line-height: 1.2; }
.aq-stat .label { font-size: 12px; color: #666; margin-top: 4px; }
.aq-stat.st-waiting .num { color: #b54708; }
.aq-stat.st-running .num { color: #175cd3; }
.aq-stat.st-done .num { color: #067647; }
.aq-stat.st-failed .num { color: #b42318; }
.aq-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; background: #fff; border-radius: 6px; box-shadow: 0 1px 4px rgba(0,0,0,.1); padding: 12px 14px; margin-bottom: 14px; font-size: 13px; }
.aq-toolbar select { padding: 6px 10px; border: 1px solid #ccc; border-radius: 4px; font-size: 13px; background: #fff; }
.aq-btn, .aq-toolbar button { display: inline-block; padding: 6px 12px; border-radius: 4px; background: #2c5aa0; color: #fff !important; text-decoration: none !important; border: none; cursor: pointer; font-size: 13px; }
.aq-btn:hover, .aq-toolbar button:hover { background: #1e4087; }
.aq-btn-light { background: #eef3fb; color: #2c5aa0 !important; border: 1px solid #c8d8f0; }
.aq-btn-light:hover { background: #dfeafb; }
.aq-table-wrap { background: #fff; border-radius: 6px; box-shadow: 0 1px 4px rgba(0,0,0,.1); overflow-x: auto; }
.aq-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.aq-table th, .aq-table td { padding: 9px 10px; border-bottom: 1px solid #eee; text-align: left; vertical-align: top; }
.aq-table th { background: #f5f8fd; color: #2c5aa0; font-weight: bold; white-space: nowrap; }
.aq-table tr:last-child td { border-bottom: none; }
.aq-table tr:hover td { background: #f8fbff; }
.aq-badge { display: inline-block; padding: 2px 8px; border-radius: 10px; font-size: 12px; white-space: nowrap; }
.aq-status-0 { background: #fef0c7; color: #b54708; }
.aq-status-1 { background: #d1e9ff; color: #175cd3; }
.aq-status-2 { background: #dcfae6; color: #067647; }
.aq-status-3 { background: #fee4e2; color: #b42318; }
.aq-stale-tag { display: inline-block; margin-left: 4px; padding: 1px 6px; border-radius: 3px; background: #fee4e2; color: #b42318; font-size: 11px; }
.aq-muted { color: #888; font-size: 12px; }
.aq-error { color: #b42318; font-size: 12px; max-width: 280px; word-break: break-word; }
.aq-actions { white-space: nowrap; }
.aq-actions form { display: inline-block; margin: 0 2px 2px 0; }
.aq-link-btn { background: #eef3fb; border: 1px solid #c8d8f0; color: #2c5aa0; padding: 3px 9px; border-radius: 3px; cursor: pointer; font-size: 12px; }
.aq-link-btn:hover { background: #dfeafb; }
.aq-link-btn.aq-danger { background: #fef3f2; border-color: #fecdca; color: #b42318; }
.aq-pager { display: flex; align-items: center; gap: 10px; margin-top: 14px; font-size: 13px; }
.aq-empty { padding: 40px 20px; text-align: center; color: #888; font-size: 14px; }
.aq-detail { background: #fff; border-radius: 6px; box-shadow: 0 1px 4px rgba(0,0,0,.1); padding: 18px 20px; }
.aq-kv { display: grid; grid-template-columns: 120px 1fr; gap: 8px 12px; font-size: 13px; margin-bottom: 16px; }
.aq-kv .k { color: #666; }
.aq-section-title { font-size: 14px; font-weight: bold; color: #2c5aa0; border-bottom: 2px solid #e0ecff; padding-bottom: 5px; margin: 18px 0 10px; }
.aq-msg { border: 1px solid #e5e7eb; border-radius: 4px; margin-bottom: 10px; overflow: hidden; }
.aq-msg-role { background: #f5f8fd; padding: 5px 10px; font-size: 12px; font-weight: bold; color: #2c5aa0; }
.aq-pre { margin: 0; padding: 10px 12px; background: #fbfcfe; font-size: 12px; line-height: 1.65; white-space: pre-wrap; word-break: break-word; font-family: Consolas, "Courier New", monospace; color: #333; max-height: 480px; overflow: auto; }
.aq-note { font-size: 12px; color: #777; margin: 8px 0; line-height: 1.6; }
</style>

<div class="aq-wrap">
    <div class="aq-head">
        <div>
            <h2>AI 任务队列</h2>
            <div class="aq-sub">查看 openai_task_queue 中的 AI 任务状态、失败原因，并可重试失败任务或恢复卡住的任务。</div>
        </div>
        <div>
            <a class="aq-btn aq-btn-light" href="check.php">系统自检</a>
            <?php if ($view_id > 0): ?>
                <a class="aq-btn" href="ai_queue.php">返回列表</a>
            <?php endif; ?>
        </div>
    </div>

    <?php if ($msg !== ''): ?>
        <div class="aq-alert aq-alert-<?php echo aq_e($msg_type); ?>"><?php echo aq_e($msg); ?></div>
    <?php endif; ?>

    <?php if ($view_id > 0): ?>
        <?php if (!$row): ?>
            <div class="aq-empty">任务 #<?php echo $view_id; ?> 不存在。<br><br><a class="aq-btn" href="ai_queue.php">返回列表</a></div>
        <?php else: ?>
            <?php
            $v_status = intval($row['status']);
            $v_type = (string)$row['task_type'];
            $v_type_label = isset($task_type_labels[$v_type]) ? $task_type_labels[$v_type] : $v_type;
            ?>
            <div class="aq-detail">
                <div class="aq-kv">
                    <div class="k">任务 ID</div><div>#<?php echo intval($row['id']); ?></div>
                    <div class="k">状态</div><div><span class="aq-badge aq-status-<?php echo $v_status; ?>"><?php echo aq_e(isset($status_labels[$v_status]) ? $status_labels[$v_status] : $v_status); ?></span></div>
                    <div class="k">类型</div><div><?php echo aq_e($v_type_label); ?> <span class="aq-muted">(<?php echo aq_e($v_type); ?>)</span></div>
                    <div class="k">用户</div><div><?php echo aq_e($row['user_id']); ?></div>
                    <div class="k">题目 / 关联 ID</div><div>题目 #<?php echo intval($row['problem_id']); ?>，关联 #<?php echo intval($row['solution_id']); ?></div>
                    <div class="k">创建时间</div><div><?php echo aq_e($row['create_date']); ?></div>
                    <div class="k">更新时间</div><div><?php echo aq_e($row['update_date']); ?></div>
                    <?php if (trim((string)$row['error_message']) !== ''): ?>
                        <div class="k">错误信息</div><div class="aq-error" style="max-width:none;"><?php echo aq_e($row['error_message']); ?></div>
                    <?php endif; ?>
                </div>

                <div class="aq-section-title">请求内容</div>
                <?php
                $req = json_decode((string)$row['request_body'], true);
                if (is_array($req)) {
                    if (isset($req['model'])) {
                        echo '<div class="aq-note">模型：' . aq_e($req['model']);
                        if (isset($req['temperature'])) echo '，temperature：' . aq_e($req['temperature']);
                        echo '</div>';
                    }
                    if (isset($req['messages']) && is_array($req['messages'])) {
                        foreach ($req['messages'] as $idx => $msg_item) {
                            $role = isset($msg_item['role']) ? $msg_item['role'] : 'unknown';
                            $content = isset($msg_item['content']) ? $msg_item['content'] : '';
                            if (is_array($content)) $content = json_encode($content, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
                            echo '<div class="aq-msg">';
                            echo '<div class="aq-msg-role"># ' . intval($idx) . ' · ' . aq_e($role) . '</div>';
                            echo '<pre class="aq-pre">' . aq_e(aq_pre_text($content)) . '</pre>';
                            echo '</div>';
                        }
                    } else {
                        echo '<pre class="aq-pre">' . aq_e(aq_pre_text(json_encode($req, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT))) . '</pre>';
                    }
                } else {
                    echo '<pre class="aq-pre">' . aq_e(aq_pre_text($row['request_body'])) . '</pre>';
                }
                ?>

                <div class="aq-section-title">响应内容</div>
                <?php
                $resp_raw = (string)$row['response_body'];
                if (trim($resp_raw) === '') {
                    echo '<div class="aq-muted">暂无响应内容。</div>';
                } else {
                    $resp = json_decode($resp_raw, true);
                    if (is_array($resp) && isset($resp['choices'][0]['message']['content'])) {
                        echo '<div class="aq-msg">';
                        echo '<div class="aq-msg-role">choices[0].message.content</div>';
                        echo '<pre class="aq-pre">' . aq_e(aq_pre_text($resp['choices'][0]['message']['content'], 20000)) . '</pre>';
                        echo '</div>';
                    } elseif (is_array($resp)) {
                        echo '<pre class="aq-pre">' . aq_e(aq_pre_text(json_encode($resp, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), 20000)) . '</pre>';
                    } else {
                        echo '<pre class="aq-pre">' . aq_e(aq_pre_text($resp_raw, 20000)) . '</pre>';
                    }
                }
                ?>

                <div class="aq-note">提示：重试或恢复任务请在列表页操作。任务重试后会由 aiapi/cron.php 再次处理，AI 助教任务成功后可能会按规则扣除用户积分。</div>
            </div>
        <?php endif; ?>
    <?php else: ?>
        <?php
        // 汇总统计
        $counts = array(0 => 0, 1 => 0, 2 => 0, 3 => 0);
        $stat_rows = pdo_query("SELECT status, COUNT(*) AS c FROM openai_task_queue GROUP BY status");
        if (is_array($stat_rows)) {
            foreach ($stat_rows as $sr) {
                $st = intval($sr['status']);
                if (isset($counts[$st])) $counts[$st] = intval($sr['c']);
            }
        }
        $total_all = array_sum($counts);

        $stale_count_row = pdo_query("SELECT COUNT(*) AS c FROM openai_task_queue WHERE status=1 AND update_date < DATE_SUB(NOW(), INTERVAL 2 MINUTE)");
        $stale_count = !empty($stale_count_row) ? intval($stale_count_row[0]['c']) : 0;

        // 筛选条件
        $status_filter = null;
        if (isset($_GET['status']) && $_GET['status'] !== '' && in_array(intval($_GET['status']), array(0, 1, 2, 3), true)) {
            $status_filter = intval($_GET['status']);
        }
        $type_filter = isset($_GET['type']) ? substr(trim((string)$_GET['type']), 0, 64) : '';
        $page = isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1;
        $pagesize = 50;
        $offset = ($page - 1) * $pagesize;

        $where = array();
        $params = array();
        if ($status_filter !== null) {
            $where[] = 'q.status=?';
            $params[] = $status_filter;
        }
        if ($type_filter !== '') {
            $where[] = 'q.task_type=?';
            $params[] = $type_filter;
        }
        $where_sql = !empty($where) ? (' WHERE ' . implode(' AND ', $where)) : '';

        $count_sql = "SELECT COUNT(*) AS c FROM openai_task_queue q" . $where_sql;
        $count_rows = empty($params) ? pdo_query($count_sql) : pdo_query($count_sql, $params);
        $total_filtered = !empty($count_rows) ? intval($count_rows[0]['c']) : 0;
        $total_pages = max(1, intval(ceil($total_filtered / $pagesize)));
        if ($page > $total_pages) {
            $page = $total_pages;
            $offset = ($page - 1) * $pagesize;
        }

        $list_sql = "SELECT q.id, q.user_id, q.task_type, q.solution_id, q.problem_id, q.status, q.error_message, q.create_date, q.update_date,
                            TIMESTAMPDIFF(SECOND, q.update_date, NOW()) AS age_seconds,
                            ps.id AS ps_exists
                     FROM openai_task_queue q
                     LEFT JOIN problem_solution ps ON (q.task_type='problem_solution.php' AND ps.id=q.solution_id)"
                     . $where_sql
                     . " ORDER BY q.id DESC LIMIT {$pagesize} OFFSET {$offset}";
        $tasks = empty($params) ? pdo_query($list_sql) : pdo_query($list_sql, $params);
        if (!is_array($tasks)) $tasks = array();

        $type_rows = pdo_query("SELECT DISTINCT task_type FROM openai_task_queue ORDER BY task_type");
        $types = array();
        if (is_array($type_rows)) {
            foreach ($type_rows as $tr) {
                if (isset($tr['task_type']) && $tr['task_type'] !== '') $types[] = $tr['task_type'];
            }
        }
        if ($type_filter !== '' && !in_array($type_filter, $types, true)) $types[] = $type_filter;

        $filter_query = array();
        if ($status_filter !== null) $filter_query['status'] = $status_filter;
        if ($type_filter !== '') $filter_query['type'] = $type_filter;

        $stat_cards = array(
            array('label' => '全部任务', 'count' => $total_all, 'status' => null, 'cls' => ''),
            array('label' => '待处理', 'count' => $counts[0], 'status' => 0, 'cls' => 'st-waiting'),
            array('label' => '处理中', 'count' => $counts[1], 'status' => 1, 'cls' => 'st-running'),
            array('label' => '已完成', 'count' => $counts[2], 'status' => 2, 'cls' => 'st-done'),
            array('label' => '失败', 'count' => $counts[3], 'status' => 3, 'cls' => 'st-failed'),
        );
        ?>

        <div class="aq-stats">
            <?php foreach ($stat_cards as $card): ?>
                <?php
                $href = 'ai_queue.php';
                if ($card['status'] !== null) $href .= '?status=' . $card['status'];
                $active = ($status_filter === $card['status'] && ($card['status'] !== null || true)) ? ' active' : '';
                if ($card['status'] === null && $status_filter !== null) $active = '';
                ?>
                <a class="aq-stat <?php echo aq_e($card['cls']); ?><?php echo $active; ?>" href="<?php echo aq_e($href); ?>">
                    <div class="num"><?php echo intval($card['count']); ?></div>
                    <div class="label"><?php echo aq_e($card['label']); ?></div>
                </a>
            <?php endforeach; ?>
        </div>

        <?php if ($stale_count > 0): ?>
            <div class="aq-alert aq-alert-warning" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
                <span>有 <strong><?php echo $stale_count; ?></strong> 个处理中任务超过 2 分钟未更新，可能已卡住（cron.php 启动时也会自动恢复）。</span>
                <form method="post" action="ai_queue.php" style="margin:0;" onsubmit="return confirm('确定将所有超时的处理中任务恢复为待处理吗？');">
                    <input type="hidden" name="do" value="recover_all">
                    <?php echo aq_postkey_field(); ?>
                    <button type="submit">全部恢复为待处理</button>
                </form>
            </div>
        <?php endif; ?>

        <form method="get" action="ai_queue.php" class="aq-toolbar">
            <label>状态：
                <select name="status">
                    <option value="">全部</option>
                    <?php foreach ($status_labels as $sv => $sl): ?>
                        <option value="<?php echo intval($sv); ?>" <?php echo ($status_filter === intval($sv)) ? 'selected' : ''; ?>><?php echo aq_e($sl); ?></option>
                    <?php endforeach; ?>
                </select>
            </label>
            <label>类型：
                <select name="type">
                    <option value="">全部</option>
                    <?php foreach ($types as $t): ?>
                        <?php $tl = isset($task_type_labels[$t]) ? $task_type_labels[$t] : $t; ?>
                        <option value="<?php echo aq_e($t); ?>" <?php echo ($type_filter === $t) ? 'selected' : ''; ?>>
                            <?php echo aq_e($tl . '（' . $t . '）'); ?>
                        </option>
                    <?php endforeach; ?>
                </select>
            </label>
            <button type="submit">筛选</button>
            <?php if ($status_filter !== null || $type_filter !== ''): ?>
                <a class="aq-btn aq-btn-light" href="ai_queue.php">清除筛选</a>
            <?php endif; ?>
            <span class="aq-muted" style="margin-left:auto;">共 <?php echo $total_filtered; ?> 条任务，每页 <?php echo $pagesize; ?> 条</span>
        </form>

        <div class="aq-table-wrap">
            <?php if (empty($tasks)): ?>
                <div class="aq-empty">没有符合条件的 AI 任务。</div>
            <?php else: ?>
                <table class="aq-table">
                    <thead>
                    <tr>
                        <th>ID</th>
                        <th>状态</th>
                        <th>类型</th>
                        <th>用户</th>
                        <th>题目 / 关联</th>
                        <th>创建时间</th>
                        <th>更新时间</th>
                        <th>错误信息</th>
                        <th>操作</th>
                    </tr>
                    </thead>
                    <tbody>
                    <?php foreach ($tasks as $task): ?>
                        <?php
                        $tid = intval($task['id']);
                        $tstatus = intval($task['status']);
                        $ttype = (string)$task['task_type'];
                        $ttype_label = isset($task_type_labels[$ttype]) ? $task_type_labels[$ttype] : $ttype;
                        $age_seconds = isset($task['age_seconds']) ? intval($task['age_seconds']) : 0;
                        $is_stale = ($tstatus === 1 && $age_seconds > 120);
                        $ps_exists = isset($task['ps_exists']) && $task['ps_exists'] !== null;
                        $can_retry = ($tstatus === 3 && ($ttype !== 'problem_solution.php' || $ps_exists));
                        $err_text = trim((string)$task['error_message']);
                        ?>
                        <tr>
                            <td>#<?php echo $tid; ?></td>
                            <td>
                                <span class="aq-badge aq-status-<?php echo $tstatus; ?>"><?php echo aq_e(isset($status_labels[$tstatus]) ? $status_labels[$tstatus] : $tstatus); ?></span>
                                <?php if ($is_stale): ?><span class="aq-stale-tag">卡住 <?php echo intval(floor($age_seconds / 60)); ?> 分钟</span><?php endif; ?>
                            </td>
                            <td title="<?php echo aq_e($ttype); ?>"><?php echo aq_e($ttype_label); ?></td>
                            <td><?php echo aq_e($task['user_id']); ?></td>
                            <td>
                                题目 #<?php echo intval($task['problem_id']); ?>
                                <?php if (intval($task['solution_id']) > 0): ?>
                                    <br><span class="aq-muted"><?php echo ($ttype === 'problem_solution.php') ? '题解' : '提交'; ?> #<?php echo intval($task['solution_id']); ?></span>
                                <?php endif; ?>
                            </td>
                            <td><?php echo aq_e($task['create_date']); ?></td>
                            <td><?php echo aq_e($task['update_date']); ?></td>
                            <td>
                                <?php if ($err_text !== ''): ?>
                                    <div class="aq-error" title="<?php echo aq_e(aq_cut($err_text, 300)); ?>"><?php echo aq_e(aq_cut($err_text, 90)); ?></div>
                                <?php else: ?>
                                    <span class="aq-muted">—</span>
                                <?php endif; ?>
                            </td>
                            <td class="aq-actions">
                                <a class="aq-link-btn" href="ai_queue.php?id=<?php echo $tid; ?>">详情</a>
                                <?php if ($can_retry): ?>
                                    <form method="post" action="ai_queue.php" onsubmit="return confirm('确定重试任务 #<?php echo $tid; ?> 吗？');">
                                        <input type="hidden" name="do" value="retry">
                                        <input type="hidden" name="id" value="<?php echo $tid; ?>">
                                        <?php echo aq_postkey_field(); ?>
                                        <button type="submit" class="aq-link-btn">重试</button>
                                    </form>
                                <?php elseif ($tstatus === 3): ?>
                                    <span class="aq-muted" title="对应的题解草稿已删除，无法重试">不可重试</span>
                                <?php endif; ?>
                                <?php if ($is_stale): ?>
                                    <form method="post" action="ai_queue.php" onsubmit="return confirm('确定将任务 #<?php echo $tid; ?> 恢复为待处理吗？');">
                                        <input type="hidden" name="do" value="recover">
                                        <input type="hidden" name="id" value="<?php echo $tid; ?>">
                                        <?php echo aq_postkey_field(); ?>
                                        <button type="submit" class="aq-link-btn aq-danger">恢复</button>
                                    </form>
                                <?php endif; ?>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                    </tbody>
                </table>
            <?php endif; ?>
        </div>

        <?php if ($total_pages > 1): ?>
            <div class="aq-pager">
                <?php
                $page_url = function ($p) use ($filter_query) {
                    $q = $filter_query;
                    $q['page'] = $p;
                    return 'ai_queue.php?' . http_build_query($q);
                };
                ?>
                <?php if ($page > 1): ?>
                    <a class="aq-btn aq-btn-light" href="<?php echo aq_e($page_url(1)); ?>">首页</a>
                    <a class="aq-btn aq-btn-light" href="<?php echo aq_e($page_url($page - 1)); ?>">上一页</a>
                <?php endif; ?>
                <span>第 <?php echo $page; ?> / <?php echo $total_pages; ?> 页</span>
                <?php if ($page < $total_pages): ?>
                    <a class="aq-btn aq-btn-light" href="<?php echo aq_e($page_url($page + 1)); ?>">下一页</a>
                    <a class="aq-btn aq-btn-light" href="<?php echo aq_e($page_url($total_pages)); ?>">末页</a>
                <?php endif; ?>
            </div>
        <?php endif; ?>

        <div class="aq-note">
            说明：仅展示任务状态与错误摘要，完整请求/响应请点击“详情”。重试失败任务会将其重新置为待处理，由 aiapi/cron.php 按队列顺序再次处理；AI 助教任务成功后可能按规则扣除用户积分。恢复卡住任务仅对“处理中超过 2 分钟”的任务生效。
        </div>
    <?php endif; ?>
</div>
