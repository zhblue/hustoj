<?php
require_once("admin-header.php");

if (!(isset($_SESSION[$skpre . '_administrator']) || isset($_SESSION[$skpre . '_problem_editor']))) {
    echo "<div style='padding:20px;'>仅管理员或题目编辑者可以访问题目体检。</div>";
    exit(1);
}
if (isset($OJ_LANG)) {
    require_once("../lang/$OJ_LANG.php");
}

function ph_e($s) {
    return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
}

$issue_defs = array(
    'no_desc'   => array('label' => '缺少题目描述', 'badge' => 'label-danger'),
    'no_io'     => array('label' => '缺少输入/输出格式', 'badge' => 'label-warning'),
    'no_sample' => array('label' => '缺少样例', 'badge' => 'label-warning'),
    'no_data'   => array('label' => '缺少测试数据', 'badge' => 'label-danger'),
    'bad_data'  => array('label' => '测试数据不完整', 'badge' => 'label-warning'),
    'no_spj'    => array('label' => 'SPJ 程序缺失', 'badge' => 'label-danger'),
    'no_source' => array('label' => '未分类', 'badge' => 'label-info'),
);

$data_root = isset($OJ_DATA) ? rtrim((string)$OJ_DATA, "/\\") : '';
$data_root_exists = ($data_root !== '' && is_dir($data_root));

// 测试数据目录检查结果缓存（按目录 mtime 失效，TTL 10 分钟），避免大站每次请求全量 scandir
$health_cache_file = '';
$health_cache = array();
$health_cache_dirty = false;
$health_cache_ttl = 600;
if ($data_root_exists) {
    $health_cache_file = rtrim(sys_get_temp_dir(), "/\\") . DIRECTORY_SEPARATOR . 'hustoj_problem_health_' . md5($data_root) . '.json';
    if (is_file($health_cache_file)) {
        $cached = json_decode((string)@file_get_contents($health_cache_file), true);
        if (is_array($cached) && isset($cached['time'], $cached['items'])
            && (time() - intval($cached['time']) <= $health_cache_ttl)
            && is_array($cached['items'])) {
            $health_cache = $cached['items'];
        }
    }
}

$only_issues = isset($_GET['only_issues']) ? (intval($_GET['only_issues']) === 1) : true;
$filter_issue = isset($_GET['issue']) && isset($issue_defs[$_GET['issue']]) ? $_GET['issue'] : '';
$filter_pid = isset($_GET['problem_id']) ? intval($_GET['problem_id']) : 0;
$page = isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1;
$perpage = 50;

$rows = pdo_query(
    "SELECT `problem_id`,`title`,`description`,`input`,`output`,`sample_input`,`sample_output`,`hint`,`source`,`spj`,`defunct`
     FROM `problem` WHERE `defunct`='N' ORDER BY `problem_id` ASC"
);

$all_rows = array();
$summary = array();
foreach ($issue_defs as $code => $def) $summary[$code] = 0;
$total_issues = 0;

foreach ($rows as $r) {
    $pid = intval($r['problem_id']);
    if ($filter_pid > 0 && $pid !== $filter_pid) continue;
    $issues = array();

    $desc = trim((string)$r['description']);
    $input = trim((string)$r['input']);
    $output = trim((string)$r['output']);
    if ($desc === '') $issues[] = 'no_desc';
    if ($input === '' || $output === '') $issues[] = 'no_io';
    if (trim((string)$r['sample_input']) === '' || trim((string)$r['sample_output']) === '') $issues[] = 'no_sample';

    if ($data_root_exists) {
        $dir = $data_root . DIRECTORY_SEPARATOR . $pid;
        $dir_mtime = @filemtime($dir);
        $dir_key = ($dir_mtime === false) ? 0 : intval($dir_mtime);
        if (isset($health_cache[$pid]) && is_array($health_cache[$pid])
            && isset($health_cache[$pid]['m'], $health_cache[$pid]['i'], $health_cache[$pid]['s'])
            && intval($health_cache[$pid]['m']) === $dir_key) {
            $entry = $health_cache[$pid];
        } else {
            $data_issues = array();
            $has_spj = false;
            if ($dir_mtime === false) {
                $data_issues[] = 'no_data';
            } else {
                $in_count = 0;
                $out_count = 0;
                $files = @scandir($dir);
                if (is_array($files)) {
                    foreach ($files as $f) {
                        if ($f === '.' || $f === '..') continue;
                        $lower = strtolower($f);
                        if (substr($lower, -3) === '.in') $in_count++;
                        if (substr($lower, -4) === '.out') $out_count++;
                        if (strpos($lower, 'spj') === 0) $has_spj = true;
                    }
                }
                if ($in_count === 0) {
                    $data_issues[] = 'no_data';
                } elseif ($out_count < $in_count) {
                    $data_issues[] = 'bad_data';
                }
            }
            $entry = array('m' => $dir_key, 'i' => $data_issues, 's' => $has_spj ? 1 : 0);
            $health_cache[$pid] = $entry;
            $health_cache_dirty = true;
        }
        foreach ($entry['i'] as $ic) $issues[] = $ic;
        if (isset($r['spj']) && (string)$r['spj'] === '1' && empty($entry['s'])) {
            $issues[] = 'no_spj';
        }
    }

    if (trim((string)$r['source']) === '') $issues[] = 'no_source';

    if (!empty($issues)) {
        $total_issues++;
        foreach ($issues as $code) {
            if (isset($summary[$code])) $summary[$code]++;
        }
    }

    $r['_issues'] = $issues;
    if ($only_issues && empty($issues)) continue;
    if ($filter_issue !== '' && !in_array($filter_issue, $issues, true)) continue;
    $all_rows[] = $r;
}

if ($health_cache_dirty && $health_cache_file !== '') {
    @file_put_contents($health_cache_file, json_encode(array('time' => time(), 'data_root' => $data_root, 'items' => $health_cache)), LOCK_EX);
}

$total = count($all_rows);
$pages = max(1, intval(ceil($total / $perpage)));
if ($page > $pages) $page = $pages;
$offset = ($page - 1) * $perpage;
$page_rows = array_slice($all_rows, $offset, $perpage);

$query_keep = array();
if ($filter_issue !== '') $query_keep['issue'] = $filter_issue;
if ($filter_pid > 0) $query_keep['problem_id'] = $filter_pid;
if (!$only_issues) $query_keep['only_issues'] = 0;
?>
<title>Problem Health Check</title>
<hr>
<center><h3>题目质量体检</h3></center>

<div class="container">
<?php if ($data_root_exists): ?>
    <div class="text-muted" style="margin-bottom:8px;font-size:12px;">测试数据目录按题目目录修改时间缓存检查结果（10 分钟），新增或修改测试数据后缓存失效。</div>
<?php endif; ?>
<?php if (!$data_root_exists): ?>
    <div class="alert alert-warning">
        无法访问测试数据目录（<code><?php echo ph_e($data_root === '' ? '(未配置 $OJ_DATA)' : $data_root); ?></code>），
        已跳过测试数据与 SPJ 文件检查，仅检查题面字段。
    </div>
<?php endif; ?>

<div class="well well-sm" style="margin-bottom:12px;">
    启用中的题目共 <strong><?php echo count($rows); ?></strong> 道，其中存在问题的题目 <strong><?php echo $total_issues; ?></strong> 道：
    <?php foreach ($issue_defs as $code => $def): ?>
        <a href="problem_health.php?issue=<?php echo ph_e($code); ?>" style="margin-left:10px;text-decoration:none;">
            <span class="label <?php echo ph_e($def['badge']); ?>"><?php echo ph_e($def['label']); ?>：<?php echo intval($summary[$code]); ?></span>
        </a>
    <?php endforeach; ?>
</div>

<form class="form-inline" method="get" action="problem_health.php" style="margin-bottom:12px;">
    <div class="form-group">
        <input type="number" name="problem_id" class="form-control input-sm" placeholder="题目ID" value="<?php echo $filter_pid > 0 ? $filter_pid : ''; ?>">
    </div>
    <div class="form-group">
        <select name="issue" class="form-control input-sm">
            <option value="">全部问题类型</option>
            <?php foreach ($issue_defs as $code => $def): ?>
                <option value="<?php echo ph_e($code); ?>" <?php echo $filter_issue === $code ? 'selected' : ''; ?>><?php echo ph_e($def['label']); ?>（<?php echo intval($summary[$code]); ?>）</option>
            <?php endforeach; ?>
        </select>
    </div>
    <input type="hidden" name="only_issues" value="0">
    <div class="checkbox" style="margin-left:8px;">
        <label><input type="checkbox" name="only_issues" value="1" <?php echo $only_issues ? 'checked' : ''; ?>> 只看有问题的题目</label>
    </div>
    <button type="submit" class="btn btn-default btn-sm">筛选</button>
    <span style="margin-left:10px;color:#6b7280;">符合条件的题目：<strong><?php echo $total; ?></strong> 道</span>
</form>

<table class="table table-bordered table-condensed" style="text-align:center;">
    <thead>
        <tr>
            <th>ID</th>
            <th>标题</th>
            <th>来源/分类</th>
            <th>SPJ</th>
            <th>问题</th>
            <th>操作</th>
        </tr>
    </thead>
    <tbody>
    <?php if (empty($page_rows)): ?>
        <tr><td colspan="6">没有符合条件的题目</td></tr>
    <?php else: ?>
        <?php foreach ($page_rows as $r):
            $pid = intval($r['problem_id']);
        ?>
        <tr>
            <td><?php echo $pid; ?></td>
            <td style="text-align:left;"><?php echo ph_e($r['title']); ?></td>
            <td><?php echo ph_e($r['source']); ?></td>
            <td><?php echo (isset($r['spj']) && (string)$r['spj'] === '1') ? '是' : '否'; ?></td>
            <td style="text-align:left;">
                <?php if (empty($r['_issues'])): ?>
                    <span class="label label-success">正常</span>
                <?php else: ?>
                    <?php foreach ($r['_issues'] as $code): $def = $issue_defs[$code]; ?>
                        <span class="label <?php echo ph_e($def['badge']); ?>" style="display:inline-block;margin:1px 2px;"><?php echo ph_e($def['label']); ?></span>
                    <?php endforeach; ?>
                <?php endif; ?>
            </td>
            <td style="white-space:nowrap;">
                <a class="btn btn-xs btn-default" target="_blank" href="problem_edit.php?id=<?php echo $pid; ?>">编辑题目</a>
                <a class="btn btn-xs btn-default" target="_blank" href="../problem.php?id=<?php echo $pid; ?>">前台查看</a>
            </td>
        </tr>
        <?php endforeach; ?>
    <?php endif; ?>
    </tbody>
</table>

<?php if ($pages > 1): ?>
<nav class="center">
    <ul class="pagination pagination-sm">
        <?php for ($i = 1; $i <= $pages; $i++):
            $link_q = $query_keep;
            $link_q['page'] = $i;
        ?>
            <li class="<?php echo $i === $page ? 'active' : ''; ?>"><a href="problem_health.php?<?php echo ph_e(http_build_query($link_q)); ?>"><?php echo $i; ?></a></li>
        <?php endfor; ?>
    </ul>
</nav>
<?php endif; ?>
</div>
