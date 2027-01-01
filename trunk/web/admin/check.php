<?php
require_once("admin-header.php");

// 系统自检只对管理员开放
if (!isset($_SESSION[$skpre.'_administrator'])) {
    echo "<div style='padding:20px;'>仅管理员可访问系统自检。</div>";
    exit(1);
}

date_default_timezone_set('Asia/Shanghai');

function hc_e($s) {
    return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
}

function hc_add(&$checks, $category, $name, $status, $detail, $advice = '') {
    if (!isset($checks[$category])) $checks[$category] = array();
    $checks[$category][] = array(
        'name' => $name,
        'status' => $status,
        'detail' => $detail,
        'advice' => $advice,
    );
}

$checks = array();
$web_root = dirname(__DIR__);
$disabled_functions = array_filter(array_map('trim', explode(',', (string)ini_get('disable_functions'))));
$exec_available = function_exists('exec') && !in_array('exec', $disabled_functions, true);

// ---------------------------------------------------------------------------
// PHP 运行环境
// ---------------------------------------------------------------------------
$php_version = PHP_VERSION;
if (version_compare($php_version, '7.4.0', '<')) {
    hc_add($checks, 'PHP 运行环境', 'PHP 版本', 'fail',
        "当前版本 {$php_version}，低于最低要求 7.4",
        '请升级到 PHP 8.x 以获得完整功能与安全更新。');
} elseif (version_compare($php_version, '8.0.0', '<')) {
    hc_add($checks, 'PHP 运行环境', 'PHP 版本', 'warn',
        "当前版本 {$php_version}，建议升级到 PHP 8.x",
        '部分新功能与依赖在 PHP 8.x 下表现更好。');
} else {
    hc_add($checks, 'PHP 运行环境', 'PHP 版本', 'ok', "当前版本 {$php_version}");
}

$required_ext = array('pdo', 'pdo_mysql', 'mbstring', 'json', 'session');
$optional_ext = array(
    'curl' => 'AI 接口 / 远程判题',
    'openssl' => 'HTTPS 与加密',
    'zip' => '备份打包',
    'gd' => '图形验证码 / 图片处理',
    'redis' => 'Redis 队列',
);
$missing_req = array();
foreach ($required_ext as $ext) {
    if (!extension_loaded($ext)) $missing_req[] = $ext;
}
$missing_opt = array();
foreach ($optional_ext as $ext => $purpose) {
    if (!extension_loaded($ext)) $missing_opt[] = "{$ext}（{$purpose}）";
}
if (!empty($missing_req)) {
    hc_add($checks, 'PHP 运行环境', 'PHP 扩展', 'fail',
        '缺少必需扩展：' . implode('、', $missing_req),
        '请安装对应 PHP 扩展后重启 Web 服务。');
} elseif (!empty($missing_opt)) {
    hc_add($checks, 'PHP 运行环境', 'PHP 扩展', 'warn',
        '缺少可选扩展：' . implode('、', $missing_opt),
        '按需安装即可，缺少可选扩展不影响基本评测。');
} else {
    hc_add($checks, 'PHP 运行环境', 'PHP 扩展', 'ok', '必需的 PHP 扩展均已加载');
}

hc_add($checks, 'PHP 运行环境', '运行限制', 'info',
    'memory_limit=' . ini_get('memory_limit')
    . '，upload_max_filesize=' . ini_get('upload_max_filesize')
    . '，post_max_size=' . ini_get('post_max_size')
    . '，SAPI=' . php_sapi_name()
    . '，系统=' . PHP_OS_FAMILY);

if ($exec_available) {
    hc_add($checks, 'PHP 运行环境', '命令执行', 'ok', 'exec() 可用，可检测判题进程');
} else {
    hc_add($checks, 'PHP 运行环境', '命令执行', 'info',
        'exec() 已被禁用或不存在，系统自检无法检测判题进程',
        '不影响网页正常使用。');
}

// ---------------------------------------------------------------------------
// 目录与权限
// ---------------------------------------------------------------------------
$data_dir = isset($OJ_DATA) ? (string)$OJ_DATA : '';
if ($data_dir === '') {
    hc_add($checks, '目录与权限', '测试数据目录', 'fail', '$OJ_DATA 未配置', '请在 include/db_info.inc.php 中配置测试数据目录。');
} elseif (!is_dir($data_dir)) {
    hc_add($checks, '目录与权限', '测试数据目录', 'fail', "目录不存在：{$data_dir}", '请检查 $OJ_DATA 路径及挂载权限。');
} elseif (!is_readable($data_dir)) {
    hc_add($checks, '目录与权限', '测试数据目录', 'fail', "目录不可读：{$data_dir}", '请检查目录权限。');
} else {
    hc_add($checks, '目录与权限', '测试数据目录', 'ok', "目录存在且可读：{$data_dir}");
}

$free = @disk_free_space($data_dir !== '' ? $data_dir : $web_root);
$total = @disk_total_space($data_dir !== '' ? $data_dir : $web_root);
if ($free !== false && $total !== false && $total > 0) {
    $free_gb = round($free / 1073741824, 2);
    $total_gb = round($total / 1073741824, 2);
    $disk_detail = "剩余 {$free_gb} GB / 总计 {$total_gb} GB";
    if ($free < 200 * 1024 * 1024) {
        hc_add($checks, '目录与权限', '磁盘空间', 'fail', $disk_detail, '磁盘剩余空间严重不足，请立即清理。');
    } elseif ($free < 1024 * 1024 * 1024) {
        hc_add($checks, '目录与权限', '磁盘空间', 'warn', $disk_detail, '磁盘剩余空间不足 1 GB，建议及时清理备份与日志。');
    } else {
        hc_add($checks, '目录与权限', '磁盘空间', 'ok', $disk_detail);
    }
} else {
    hc_add($checks, '目录与权限', '磁盘空间', 'info', '无法获取磁盘空间信息');
}

$upload_dir = $web_root . DIRECTORY_SEPARATOR . 'upload';
if (is_dir($upload_dir)) {
    if (is_writable($upload_dir)) {
        hc_add($checks, '目录与权限', '上传目录', 'ok', "目录可写：{$upload_dir}");
    } else {
        hc_add($checks, '目录与权限', '上传目录', 'warn', "目录不可写：{$upload_dir}", '题面上传图片等功能可能失败，请检查目录权限。');
    }
} else {
    hc_add($checks, '目录与权限', '上传目录', 'info', "尚未创建上传目录：{$upload_dir}", '未使用上传功能可忽略。');
}

$cfg_file = $web_root . DIRECTORY_SEPARATOR . 'include' . DIRECTORY_SEPARATOR . 'db_info.inc.php';
if (is_file($cfg_file)) {
    if (is_writable($cfg_file)) {
        hc_add($checks, '目录与权限', '配置文件可写', 'ok', 'include/db_info.inc.php 可写，可在后台保存系统设置');
    } else {
        hc_add($checks, '目录与权限', '配置文件可写', 'warn', 'include/db_info.inc.php 当前不可写',
            '后台 settings.php 保存配置会失败；只读部署可忽略。');
    }
} else {
    hc_add($checks, '目录与权限', '配置文件可写', 'warn', "未找到配置文件：{$cfg_file}", '请检查 include/db_info.inc.php 是否存在。');
}

$tmp_dir = sys_get_temp_dir();
if ($tmp_dir && is_dir($tmp_dir) && is_writable($tmp_dir)) {
    hc_add($checks, '目录与权限', '临时目录', 'ok', "临时目录可写：{$tmp_dir}");
} else {
    hc_add($checks, '目录与权限', '临时目录', 'warn', '临时目录不可写：' . $tmp_dir, '上传、缓存或备份等使用临时目录的功能可能失败。');
}

// ---------------------------------------------------------------------------
// 数据库与判题队列
// ---------------------------------------------------------------------------
$pdo = null;
try {
    $dsn = 'mysql:host=' . $DB_HOST . ';dbname=' . $DB_NAME . ';charset=utf8mb4';
    $pdo = new PDO($dsn, $DB_USER, $DB_PASS, array(
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_TIMEOUT => 3,
    ));
    $db_version = $pdo->query('SELECT VERSION()')->fetchColumn();
    hc_add($checks, '数据库与判题', '数据库连接', 'ok', "连接成功，服务器版本 {$db_version}，数据库 {$DB_NAME}");
} catch (Throwable $e) {
    $pdo = null;
    hc_add($checks, '数据库与判题', '数据库连接', 'fail', '连接失败：' . $e->getMessage(), '请检查数据库服务及 include/db_info.inc.php 中的连接配置。');
}

$has_table = array();
if ($pdo) {
    try {
        $existing_tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
        foreach ($existing_tables as $t) $has_table[$t] = true;
        $required_tables = array('problem', 'solution', 'users');
        $optional_tables = array('source_code', 'privilege', 'openai_task_queue', 'problem_solution');
        $missing_required = array();
        foreach ($required_tables as $t) {
            if (empty($has_table[$t])) $missing_required[] = $t;
        }
        $missing_optional = array();
        foreach ($optional_tables as $t) {
            if (empty($has_table[$t])) $missing_optional[] = $t;
        }
        if (!empty($missing_required)) {
            hc_add($checks, '数据库与判题', '数据表', 'fail', '缺少核心数据表：' . implode('、', $missing_required), '请导入初始数据库或执行后台“更新数据库”。');
        } elseif (!empty($missing_optional)) {
            hc_add($checks, '数据库与判题', '数据表', 'warn', '缺少可选数据表：' . implode('、', $missing_optional), '相关功能（AI 队列/题解等）不可用，可执行后台“更新数据库”。');
        } else {
            hc_add($checks, '数据库与判题', '数据表', 'ok', '核心数据表与扩展数据表均存在');
        }
    } catch (Throwable $e) {
        hc_add($checks, '数据库与判题', '数据表', 'warn', '检查数据表失败：' . $e->getMessage());
    }

    try {
        $row = $pdo->query('SELECT COUNT(*) AS c, TIMESTAMPDIFF(SECOND, MIN(in_date), NOW()) AS age FROM solution WHERE result IN (0,1,2,3)')->fetch(PDO::FETCH_ASSOC);
        $pending = isset($row['c']) ? intval($row['c']) : 0;
        $age = isset($row['age']) ? intval($row['age']) : 0;
        if ($pending === 0) {
            hc_add($checks, '数据库与判题', '评测队列', 'ok', '当前没有等待或评测中的提交');
        } else {
            $mins = max(0, intval(floor($age / 60)));
            $detail = "等待/评测中提交 {$pending} 条，最早一条已等待约 {$mins} 分钟";
            if ($age > 300) {
                hc_add($checks, '数据库与判题', '评测队列', 'warn', $detail, '请检查判题机进程、评测机网络及 Redis/UDP 队列是否正常。');
            } else {
                hc_add($checks, '数据库与判题', '评测队列', 'ok', $detail);
            }
        }
    } catch (Throwable $e) {
        hc_add($checks, '数据库与判题', '评测队列', 'warn', '查询评测队列失败：' . $e->getMessage());
    }
}

if (PHP_OS_FAMILY === 'Linux' && $exec_available) {
    $proc_out = array();
    $proc_rc = 1;
    @exec('pgrep -f "[j]udged" 2>/dev/null', $proc_out, $proc_rc);
    if ($proc_rc === 0 && !empty($proc_out)) {
        hc_add($checks, '数据库与判题', '判题进程', 'ok', '检测到 judged 进程（' . count($proc_out) . ' 个）');
    } else {
        hc_add($checks, '数据库与判题', '判题进程', 'warn', '未检测到 judged 判题进程', '若使用独立判题机或容器部署，请确认对应环境中的 judged 服务正在运行。');
    }
} elseif (PHP_OS_FAMILY === 'Linux') {
    hc_add($checks, '数据库与判题', '判题进程', 'info', 'exec() 不可用，无法自动检测 judged 进程');
} else {
    hc_add($checks, '数据库与判题', '判题进程', 'info', '当前系统（' . PHP_OS_FAMILY . '）不支持自动检测判题进程，请以实际评测结果为准');
}

if (!empty($OJ_REDIS)) {
    $host = isset($OJ_REDISSERVER) ? $OJ_REDISSERVER : '127.0.0.1';
    $port = isset($OJ_REDISPORT) ? intval($OJ_REDISPORT) : 6379;
    $fp = @fsockopen($host, $port, $errno, $errstr, 1);
    if ($fp) {
        fclose($fp);
        hc_add($checks, '数据库与判题', 'Redis 队列', 'ok', "已连接 Redis {$host}:{$port}");
    } else {
        hc_add($checks, '数据库与判题', 'Redis 队列', 'warn', "无法连接 Redis {$host}:{$port}（{$errstr}）", '请检查 Redis 服务与配置。');
    }
} else {
    hc_add($checks, '数据库与判题', 'Redis 队列', 'info', '未启用 Redis 队列（使用数据库/UDP 队列）');
}

// ---------------------------------------------------------------------------
// AI 与队列
// ---------------------------------------------------------------------------
$ai_url = isset($OJ_AI_API_URL) ? trim((string)$OJ_AI_API_URL) : '';
if ($ai_url === '') {
    hc_add($checks, 'AI 与队列', 'AI 接口', 'info', '未配置 $OJ_AI_API_URL，AI 助教与自动题解不可用');
} elseif (preg_match('#^https?://#i', $ai_url)) {
    hc_add($checks, 'AI 与队列', 'AI 接口', 'ok', "已配置外部 AI 接口：{$ai_url}");
} elseif (is_file($web_root . DIRECTORY_SEPARATOR . str_replace(array('/', '\\'), DIRECTORY_SEPARATOR, ltrim($ai_url, '/\\')))) {
    hc_add($checks, 'AI 与队列', 'AI 接口', 'ok', "已配置 AI 接口：{$ai_url}");
} else {
    hc_add($checks, 'AI 与队列', 'AI 接口', 'warn', "AI 接口文件不存在：{$ai_url}", '请检查 $OJ_AI_API_URL 配置。');
}

hc_add($checks, 'AI 与队列', 'AI 功能开关', 'info',
    'AI 助教：' . (!empty($OJ_AI_TUTOR) ? '开启' : '关闭')
    . '；自动题解：' . (!empty($OJ_AI_SOLUTION_AUTO) ? '开启' : '关闭')
    . '；每次答疑积分：' . (isset($OJ_AI_API_PRICE) ? intval($OJ_AI_API_PRICE) : 0));

if ($pdo && !empty($has_table['openai_task_queue'])) {
    try {
        $stats = array(0 => 0, 1 => 0, 2 => 0, 3 => 0);
        $rows = $pdo->query('SELECT status, COUNT(*) AS c FROM openai_task_queue GROUP BY status')->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as $r) {
            $st = intval($r['status']);
            $stats[$st] = intval($r['c']);
        }
        hc_add($checks, 'AI 与队列', 'AI 任务队列', 'info',
            "待处理 {$stats[0]} / 处理中 {$stats[1]} / 已完成 {$stats[2]} / 失败 {$stats[3]}");

        $stale = intval($pdo->query('SELECT COUNT(*) FROM openai_task_queue WHERE status=1 AND update_date < DATE_SUB(NOW(), INTERVAL 2 MINUTE)')->fetchColumn());
        if ($stale > 0) {
            hc_add($checks, 'AI 与队列', '卡住的处理中任务', 'warn',
                "有 {$stale} 个处理中任务超过 2 分钟未更新",
                'cron.php 启动时会自动恢复这类任务；如长期存在，请检查 cron 进程是否正常运行。');
        }

        $old = $pdo->query('SELECT TIMESTAMPDIFF(SECOND, MIN(create_date), NOW()) AS age FROM openai_task_queue WHERE status=0')->fetch(PDO::FETCH_ASSOC);
        $old_age = isset($old['age']) ? intval($old['age']) : 0;
        if ($stats[0] > 0 && $old_age > 300) {
            $old_mins = intval(floor($old_age / 60));
            hc_add($checks, 'AI 与队列', '待处理任务积压', 'warn',
                "最早的待处理任务已等待约 {$old_mins} 分钟",
                '请检查 aiapi/cron.php 是否按计划运行。');
        }
    } catch (Throwable $e) {
        hc_add($checks, 'AI 与队列', 'AI 任务队列', 'warn', '查询 AI 队列失败：' . $e->getMessage());
    }
} elseif ($pdo) {
    hc_add($checks, 'AI 与队列', 'AI 任务队列', 'warn', 'openai_task_queue 表不存在', '请执行后台“更新数据库”或导入最新 db.sql。');
}

// ---------------------------------------------------------------------------
// 邮件配置
// ---------------------------------------------------------------------------
$smtp_user = isset($SMTP_USER) ? (string)$SMTP_USER : '';
$smtp_pass = isset($SMTP_PASS) ? (string)$SMTP_PASS : '';
if ($smtp_user !== '' && $smtp_user !== 'mailer@qq.com' && $smtp_pass !== '' && $smtp_pass !== 'your_smpt_auth_password') {
    hc_add($checks, '邮件与通知', 'SMTP 发信', 'ok',
        '已配置：' . (isset($SMTP_SERVER) ? $SMTP_SERVER : '') . ':' . (isset($SMTP_PORT) ? intval($SMTP_PORT) : '') . '，发件人 ' . $smtp_user);
} else {
    hc_add($checks, '邮件与通知', 'SMTP 发信', 'info', '未配置 SMTP 发信', '邮件激活、找回密码等功能不可用；需要时可在 include/db_info.inc.php 中配置。');
}

// ---------------------------------------------------------------------------
// 汇总
// ---------------------------------------------------------------------------
$counts = array('ok' => 0, 'warn' => 0, 'fail' => 0, 'info' => 0);
foreach ($checks as $rows) {
    foreach ($rows as $row) {
        if (isset($counts[$row['status']])) $counts[$row['status']]++;
    }
}
if ($counts['fail'] > 0) {
    $overall = 'fail';
    $overall_text = "发现 {$counts['fail']} 项异常需要处理";
} elseif ($counts['warn'] > 0) {
    $overall = 'warn';
    $overall_text = "系统基本正常，有 {$counts['warn']} 项警告需要留意";
} else {
    $overall = 'ok';
    $overall_text = '系统运行正常';
}
$status_labels = array('ok' => '正常', 'warn' => '警告', 'fail' => '异常', 'info' => '提示');
?>
<style>
.hc-wrap { max-width: 1100px; margin: 0 auto; padding: 18px 20px 40px; font-family: Arial, "Microsoft YaHei", sans-serif; color: #333; }
.hc-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
.hc-head h2 { margin: 0; font-size: 20px; color: #2c5aa0; }
.hc-meta { font-size: 12px; color: #666; margin-top: 4px; }
.hc-btn { display: inline-block; padding: 7px 16px; border-radius: 4px; background: #2c5aa0; color: #fff !important; text-decoration: none !important; font-size: 13px; border: none; cursor: pointer; }
.hc-btn:hover { background: #1e4087; color: #fff !important; }
.hc-summary { border-radius: 6px; padding: 14px 18px; margin-bottom: 16px; display: flex; flex-wrap: wrap; align-items: center; gap: 16px; font-size: 14px; }
.hc-summary.ok { background: #ecfdf3; border: 1px solid #abefc6; color: #067647; }
.hc-summary.warn { background: #fffaeb; border: 1px solid #fedf89; color: #b54708; }
.hc-summary.fail { background: #fef3f2; border: 1px solid #fecdca; color: #b42318; }
.hc-summary strong { font-size: 16px; }
.hc-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-left: auto; }
.hc-chip { padding: 2px 9px; border-radius: 10px; font-size: 12px; background: rgba(255,255,255,.7); border: 1px solid rgba(0,0,0,.08); color: #333; }
.hc-card { background: #fff; border-radius: 6px; box-shadow: 0 1px 4px rgba(0,0,0,.1); margin-bottom: 16px; overflow: hidden; }
.hc-card-title { background: #2c5aa0; color: #fff; padding: 10px 16px; font-size: 14px; font-weight: bold; }
.hc-row { display: flex; align-items: flex-start; gap: 12px; padding: 10px 16px; border-bottom: 1px solid #f0f0f0; font-size: 13px; }
.hc-row:last-child { border-bottom: none; }
.hc-row-name { flex: 0 0 170px; font-weight: bold; color: #333; }
.hc-row-body { flex: 1; min-width: 0; }
.hc-detail { color: #444; word-break: break-word; line-height: 1.6; }
.hc-advice { color: #8a5a00; background: #fff8e6; border-left: 3px solid #f0b429; padding: 4px 8px; margin-top: 5px; font-size: 12px; border-radius: 0 3px 3px 0; }
.hc-badge { display: inline-block; flex: 0 0 48px; text-align: center; padding: 2px 0; border-radius: 3px; font-size: 12px; font-weight: bold; }
.hc-badge.ok { background: #dcfae6; color: #067647; }
.hc-badge.warn { background: #fef0c7; color: #b54708; }
.hc-badge.fail { background: #fee4e2; color: #b42318; }
.hc-badge.info { background: #e0f2fe; color: #026aa2; }
.hc-footnote { font-size: 12px; color: #777; margin-top: 8px; line-height: 1.6; }
</style>

<div class="hc-wrap">
    <div class="hc-head">
        <div>
            <h2>系统自检</h2>
            <div class="hc-meta">
                <?php echo hc_e(isset($OJ_NAME) ? $OJ_NAME : 'HUSTOJ'); ?> ·
                模板 <?php echo hc_e(isset($OJ_TEMPLATE) ? $OJ_TEMPLATE : ''); ?> ·
                检查时间 <?php echo hc_e(date('Y-m-d H:i:s')); ?>
            </div>
        </div>
        <a class="hc-btn" href="check.php">重新检查</a>
    </div>

    <div class="hc-summary <?php echo hc_e($overall); ?>" id="health-summary">
        <strong><?php echo hc_e($overall_text); ?></strong>
        <div class="hc-chips">
            <span class="hc-chip">正常 <?php echo $counts['ok']; ?></span>
            <span class="hc-chip">警告 <?php echo $counts['warn']; ?></span>
            <span class="hc-chip">异常 <?php echo $counts['fail']; ?></span>
            <span class="hc-chip">提示 <?php echo $counts['info']; ?></span>
        </div>
    </div>

    <?php foreach ($checks as $category => $rows): ?>
        <div class="hc-card">
            <div class="hc-card-title"><?php echo hc_e($category); ?></div>
            <?php foreach ($rows as $row): ?>
                <div class="hc-row">
                    <span class="hc-badge <?php echo hc_e($row['status']); ?>"><?php echo hc_e($status_labels[$row['status']]); ?></span>
                    <div class="hc-row-name"><?php echo hc_e($row['name']); ?></div>
                    <div class="hc-row-body">
                        <div class="hc-detail"><?php echo hc_e($row['detail']); ?></div>
                        <?php if ($row['advice'] !== ''): ?>
                            <div class="hc-advice"><?php echo hc_e($row['advice']); ?></div>
                        <?php endif; ?>
                    </div>
                </div>
            <?php endforeach; ?>
        </div>
    <?php endforeach; ?>

    <div class="hc-footnote">
        本页为只读诊断，不会修改数据库或配置文件。部分检测依赖服务器环境（如判题进程、Redis），如与实际情况不符请以服务器状态为准。
    </div>
</div>
