<?php
require_once("admin-header.php");
require_once("../include/ai_tutor_history.inc.php");

if (!isset($_SESSION[$skpre . '_administrator'])) {
    echo "<div style='padding:20px;'>仅管理员可查看 AI 助教记录。</div>";
    exit(1);
}

function ath_e($s) {
    return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
}

$view = (isset($_GET['view']) && $_GET['view'] === 'hot') ? 'hot' : 'list';

$filter_user = isset($_GET['user']) ? trim((string)$_GET['user']) : '';
$filter_pid = isset($_GET['problem_id']) ? intval($_GET['problem_id']) : 0;
$filter_status = isset($_GET['status']) && $_GET['status'] !== '' ? intval($_GET['status']) : -1;
$page = isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1;
$perpage = 30;

$total = 0;
$pages = 1;
$rows = array();
$query_keep = array();

if ($view === 'list') {
    $where = array("task_type='ai_tutor.php'");
    $params = array();
    if ($filter_user !== '') {
        if (strpos($filter_user, '%') !== false || strpos($filter_user, '_') !== false) {
            $where[] = "user_id LIKE ?";
            $params[] = $filter_user;
        } else {
            $where[] = "user_id=?";
            $params[] = $filter_user;
        }
    }
    if ($filter_pid > 0) {
        $where[] = "problem_id=?";
        $params[] = $filter_pid;
    }
    if ($filter_status >= 0) {
        $where[] = "status=?";
        $params[] = $filter_status;
    }
    $where_sql = " WHERE " . implode(" AND ", $where);

    $cnt_rows = pdo_query("SELECT COUNT(1) AS cnt FROM openai_task_queue" . $where_sql, ...$params);
    $total = (!empty($cnt_rows) && isset($cnt_rows[0]['cnt'])) ? intval($cnt_rows[0]['cnt']) : 0;
    $pages = max(1, intval(ceil($total / $perpage)));
    if ($page > $pages) $page = $pages;
    $offset = ($page - 1) * $perpage;

    $rows = pdo_query(
        "SELECT id,user_id,problem_id,status,create_date,update_date,request_body,response_body,error_message
         FROM openai_task_queue" . $where_sql . " ORDER BY id DESC LIMIT $offset, $perpage",
        ...$params
    );

    if ($filter_user !== '') $query_keep['user'] = $filter_user;
    if ($filter_pid > 0) $query_keep['problem_id'] = $filter_pid;
    if ($filter_status >= 0) $query_keep['status'] = $filter_status;
} else {
    // 高频问题统计：扫描最近 3000 条 AI 助教任务，按问题文本（忽略大小写与连续空白）聚合
    $scan_limit = 3000;
    $recent = pdo_query(
        "SELECT id,user_id,problem_id,create_date,request_body
         FROM openai_task_queue
         WHERE task_type='ai_tutor.php' AND request_body IS NOT NULL AND request_body<>''
         ORDER BY id DESC LIMIT $scan_limit"
    );
    $hot_map = array();
    $scanned = 0;
    foreach ($recent as $r) {
        $scanned++;
        $q = ai_tutor_history_extract_question(isset($r['request_body']) ? $r['request_body'] : '');
        $q = trim(preg_replace('/\s+/u', ' ', $q));
        if ($q === '') continue;
        $key = mb_strtolower($q, 'UTF-8');
        if (!isset($hot_map[$key])) {
            $hot_map[$key] = array(
                'question' => $q,
                'count' => 0,
                'users' => array(),
                'problems' => array(),
                'first_time' => (string)(isset($r['create_date']) ? $r['create_date'] : ''),
                'last_time' => (string)(isset($r['create_date']) ? $r['create_date'] : ''),
            );
        }
        $hot_map[$key]['count']++;
        if (isset($r['user_id']) && $r['user_id'] !== '') $hot_map[$key]['users'][(string)$r['user_id']] = true;
        $hp = isset($r['problem_id']) ? intval($r['problem_id']) : 0;
        if ($hp > 0) $hot_map[$key]['problems'][$hp] = true;
        $ct = (string)(isset($r['create_date']) ? $r['create_date'] : '');
        if ($ct !== '' && ($hot_map[$key]['first_time'] === '' || strcmp($ct, $hot_map[$key]['first_time']) < 0)) {
            $hot_map[$key]['first_time'] = $ct;
        }
        if ($ct !== '' && strcmp($ct, $hot_map[$key]['last_time']) > 0) {
            $hot_map[$key]['last_time'] = $ct;
        }
    }
    $hot_list = array();
    foreach ($hot_map as $item) {
        $item['user_count'] = count($item['users']);
        $item['problem_ids'] = array_keys($item['problems']);
        sort($item['problem_ids']);
        $hot_list[] = $item;
    }
    usort($hot_list, function ($a, $b) {
        if ($a['count'] !== $b['count']) return $b['count'] <=> $a['count'];
        return strcmp($b['last_time'], $a['last_time']);
    });
    $hot_repeated = 0;
    foreach ($hot_list as $h) {
        if ($h['count'] >= 2) $hot_repeated++;
    }
    $view_hot_rows = array_slice($hot_list, 0, 50);
    $view_hot_scanned = $scanned;
    $view_hot_distinct = count($hot_list);
    $view_hot_repeated = $hot_repeated;
}
?>
<title>AI Tutor History</title>
<hr>
<center><h3>AI 助教提问记录</h3></center>

<div class="container">
    <div style="margin-bottom:12px;">
        <a class="btn btn-sm <?php echo $view === 'list' ? 'btn-primary' : 'btn-default'; ?>" href="ai_tutor_history.php">按时间列表</a>
        <a class="btn btn-sm <?php echo $view === 'hot' ? 'btn-primary' : 'btn-default'; ?>" href="ai_tutor_history.php?view=hot">高频问题统计</a>
    </div>

<?php if ($view === 'hot'): ?>
    <p class="text-muted" style="margin-bottom:10px;">
        已扫描最近 <strong><?php echo intval($view_hot_scanned); ?></strong> 条 AI 助教任务，识别出
        <strong><?php echo intval($view_hot_distinct); ?></strong> 个不同问题，其中
        <strong><?php echo intval($view_hot_repeated); ?></strong> 个重复出现（≥2 次，按次数降序显示前 50 个）。
    </p>
    <table class="table table-bordered table-condensed" style="font-size:13px;">
        <thead>
            <tr>
                <th style="width:60px;">次数</th>
                <th>问题</th>
                <th style="width:150px;">涉及题目</th>
                <th style="width:80px;">用户数</th>
                <th style="width:150px;">最近出现时间</th>
            </tr>
        </thead>
        <tbody>
        <?php if (empty($view_hot_rows)): ?>
            <tr><td colspan="5" style="text-align:center;">暂无记录</td></tr>
        <?php else: foreach ($view_hot_rows as $h): ?>
            <tr>
                <td><span class="label <?php echo $h['count'] >= 2 ? 'label-danger' : 'label-default'; ?>"><?php echo intval($h['count']); ?></span></td>
                <td style="text-align:left;white-space:pre-wrap;word-break:break-word;"><?php echo ath_e($h['question']); ?></td>
                <td><?php echo !empty($h['problem_ids']) ? ath_e('#' . implode(', #', $h['problem_ids'])) : '-'; ?></td>
                <td><?php echo intval($h['user_count']); ?></td>
                <td><?php echo ath_e($h['last_time']); ?></td>
            </tr>
        <?php endforeach; endif; ?>
        </tbody>
    </table>
<?php else: ?>
    <form class="form-inline" method="get" action="ai_tutor_history.php" style="margin-bottom:12px;">
        <input type="hidden" name="view" value="list">
        <div class="form-group">
            <input type="text" name="user" class="form-control input-sm" placeholder="用户名（精确或 %模糊%）" value="<?php echo ath_e($filter_user); ?>">
        </div>
        <div class="form-group">
            <input type="number" name="problem_id" class="form-control input-sm" placeholder="题目ID" value="<?php echo $filter_pid > 0 ? $filter_pid : ''; ?>">
        </div>
        <div class="form-group">
            <select name="status" class="form-control input-sm">
                <option value="" <?php echo $filter_status < 0 ? 'selected' : ''; ?>>全部状态</option>
                <option value="0" <?php echo $filter_status === 0 ? 'selected' : ''; ?>>排队中</option>
                <option value="1" <?php echo $filter_status === 1 ? 'selected' : ''; ?>>生成中</option>
                <option value="2" <?php echo $filter_status === 2 ? 'selected' : ''; ?>>已完成</option>
                <option value="3" <?php echo $filter_status === 3 ? 'selected' : ''; ?>>失败</option>
            </select>
        </div>
        <button type="submit" class="btn btn-default btn-sm">筛选</button>
        <span style="margin-left:10px;color:#6b7280;">共 <strong><?php echo $total; ?></strong> 条</span>
    </form>

    <table class="table table-bordered table-condensed" style="font-size:13px;">
        <thead>
            <tr>
                <th style="width:60px;">ID</th>
                <th style="width:100px;">用户</th>
                <th style="width:90px;">题目</th>
                <th style="width:70px;">状态</th>
                <th style="width:140px;">时间</th>
                <th>问题 / 回答</th>
            </tr>
        </thead>
        <tbody>
        <?php if (empty($rows)): ?>
            <tr><td colspan="6" style="text-align:center;">暂无记录</td></tr>
        <?php else: foreach ($rows as $r):
            $st_info = ai_tutor_history_status($r);
            $q = ai_tutor_history_extract_question(isset($r['request_body']) ? $r['request_body'] : '');
            $a = ai_tutor_history_extract_answer(isset($r['response_body']) ? $r['response_body'] : '');
            $err = trim((string)(isset($r['error_message']) ? $r['error_message'] : ''));
        ?>
            <tr>
                <td><?php echo intval($r['id']); ?></td>
                <td><?php echo ath_e($r['user_id']); ?></td>
                <td><?php echo intval($r['problem_id']) > 0 ? '#' . intval($r['problem_id']) : '-'; ?></td>
                <td><span class="label <?php echo ath_e($st_info['class']); ?>"><?php echo ath_e($st_info['label']); ?></span></td>
                <td><?php echo ath_e($r['create_date']); ?></td>
                <td style="text-align:left;">
                    <div style="white-space:pre-wrap;word-break:break-word;margin-bottom:4px;"><strong>问：</strong><?php echo ath_e($q !== '' ? $q : '（无法解析）'); ?></div>
                    <?php if ($a !== ''): ?>
                        <details>
                            <summary style="cursor:pointer;color:#2563eb;">查看回答</summary>
                            <div style="white-space:pre-wrap;word-break:break-word;margin-top:4px;max-height:320px;overflow:auto;background:#f8fafc;border:1px solid #e5e7eb;border-radius:6px;padding:8px;"><?php echo ath_e($a); ?></div>
                        </details>
                    <?php elseif ($err !== ''): ?>
                        <div style="color:#b91c1c;">错误：<?php echo ath_e(mb_substr($err, 0, 300, 'UTF-8')); ?></div>
                    <?php else: ?>
                        <div style="color:#6b7280;">（暂无回答）</div>
                    <?php endif; ?>
                </td>
            </tr>
        <?php endforeach; endif; ?>
        </tbody>
    </table>

    <?php if ($pages > 1): ?>
    <nav class="center">
        <ul class="pagination pagination-sm">
            <?php for ($i = 1; $i <= $pages; $i++):
                $link_q = $query_keep;
                $link_q['page'] = $i;
            ?>
                <li class="<?php echo $i === $page ? 'active' : ''; ?>"><a href="ai_tutor_history.php?<?php echo ath_e(http_build_query($link_q)); ?>"><?php echo $i; ?></a></li>
            <?php endfor; ?>
        </ul>
    </nav>
    <?php endif; ?>
<?php endif; ?>
</div>
