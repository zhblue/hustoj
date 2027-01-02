<?php
require_once("admin-header.php");

if (!isset($_SESSION[$skpre.'_administrator'])){
    exit(1);
}
require_once(dirname(__FILE__)."/../include/audit_log.inc.php");

$backup_dir = rtrim($OJ_DATA, "/\\") . "/0";
$backup_notice = '';
$backup_error = '';

function backup_valid_name($name) {
    return (bool)preg_match('/^(backup_[A-Za-z0-9._-]+\.zip|[A-Za-z0-9._-]+_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.sql)$/', $name);
}

function backup_format_size($bytes) {
    $bytes = floatval($bytes);
    if ($bytes >= 1073741824) return round($bytes / 1073741824, 2) . ' GB';
    if ($bytes >= 1048576) return round($bytes / 1048576, 2) . ' MB';
    if ($bytes >= 1024) return round($bytes / 1024, 1) . ' KB';
    return intval($bytes) . ' B';
}

// 删除备份文件（需确认 + CSRF）
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'delete_backup') {
    require_once("../include/check_post_key.php");
    $file = isset($_POST['file']) ? basename((string)$_POST['file']) : '';
    if ($file === '' || !backup_valid_name($file)) {
        $backup_error = '备份文件名不合法。';
    } else {
        $path = $backup_dir . "/" . $file;
        $deleted_size = is_file($path) ? intval(@filesize($path)) : 0;
        if (is_file($path) && @unlink($path)) {
            $backup_notice = '备份文件已删除：' . $file;
            audit_log('backup.delete', $file, array('size' => $deleted_size), 'ok');
        } else {
            $backup_error = '删除失败，文件可能不存在或没有权限：' . $file;
            audit_log('backup.delete', $file, array('error' => 'unlink failed'), 'fail');
        }
    }
}

// 排除历史备份与数据库导出文件，避免备份越滚越大
function addDirToZip($path, $zip, $skip_sql = true) {
    $backup0 = realpath(rtrim($GLOBALS['OJ_DATA'], "/\\") . "/0");
    $handler = opendir($path);
    if (!$handler) return;
    while (($filename = readdir($handler)) !== false) {
        if ($filename == "." || $filename == "..") continue;
        // data/0 专门存放历史备份与数据库导出，整目录跳过（否则会反复打包旧备份）
        if (preg_match('/^backup_/i', $filename)) continue;
        $fullpath = realpath(rtrim($path, "/\\") . "/" . $filename);
        if ($fullpath === false || !file_exists($fullpath)) continue;
        if ($backup0 !== false && $fullpath === $backup0) continue;
        if ($skip_sql && preg_match('/\.sql$/i', $filename) && is_file($fullpath)) {
            if ($backup0 !== false && realpath(dirname($fullpath)) === $backup0) continue;
        }
        if (is_dir($fullpath)) {
            addDirToZip($fullpath, $zip, $skip_sql);
        } else {
            $zip->addFile($fullpath, $fullpath);
        }
    }
    closedir($handler);
}

if (isset($_POST['do'])) {
    require_once(dirname(__FILE__)."/../include/backup.php");

    $mode = isset($_POST['backup_mode']) ? (string)$_POST['backup_mode'] : 'full';
    if (!in_array($mode, array('full', 'db_only', 'data_only'), true)) $mode = 'full';

    $time_str = date('Y-m-d_H-i-s');
    $target = $backup_dir . "/" . $DB_NAME . "_" . $time_str . ".sql";
    $db_file = basename($target);

    if (!is_dir($backup_dir)) {
        @mkdir($backup_dir, 0755, true);
    }

    $sql_ok = false;
    if ($mode !== 'data_only') {
        $config = [
            'host' => $DB_HOST,
            'port' => 3306,
            'user' => $DB_USER,
            'password' => $DB_PASS,
            'database' => $DB_NAME,
            'charset' => 'utf8mb4',
            'target' => $target
        ];
        $bak = new DatabaseTool($config);
        if (!$bak->backup()) {
            $backup_error = "数据库备份失败: " . $bak->getError();
            audit_log('backup.create', 'database', array('mode' => $mode, 'error' => $bak->getError()), 'fail');
            exit;
        }
        $sql_ok = true;
    }

    $ztar = $backup_dir . "/backup_" . $time_str . ".zip";
    $orig_cwd = getcwd();
    $zip = new ZipArchive();
    $zip_ok = false;
    if ($zip->open($ztar, ZipArchive::CREATE | ZipArchive::OVERWRITE) === TRUE) {
        if ($mode === 'db_only') {
            if ($sql_ok && is_file($target)) $zip->addFile($target, $db_file);
        } else {
            chdir(dirname($OJ_DATA));
            if (is_dir("data")) addDirToZip("data", $zip); // 测试数据（已排除历史备份）
            chdir(realpath(dirname(dirname(__FILE__))));
            if ($OJ_SaaS_ENABLE && $DOMAIN != $domain) {
                if (is_dir("upload/$domain")) addDirToZip(realpath("upload/$domain"), $zip);
            } else {
                if (is_dir("upload/")) addDirToZip(realpath("upload"), $zip); // 题目图片
            }
            if ($sql_ok && is_file($target)) {
                chdir($backup_dir);
                $zip->addFile($db_file);
            }
        }
        if ($zip->close()) {
            $zip_ok = true;
        } else {
            $backup_error = "ZIP 文件生成失败，请检查目标目录权限: $ztar";
        }
    } else {
        $backup_error = "无法创建 ZIP 文件: $ztar";
    }
    if ($orig_cwd !== false) @chdir($orig_cwd);

    if ($zip_ok) {
        $backup_notice = '备份完成：' . basename($ztar) . ($sql_ok ? '（含数据库导出 ' . $db_file . '）' : '（仅题目数据与上传文件）');
        audit_log('backup.create', basename($ztar), array(
            'mode' => $mode,
            'zip_size' => is_file($ztar) ? filesize($ztar) : 0,
            'sql' => $sql_ok ? $db_file : '',
        ), 'ok');
    } else {
        audit_log('backup.create', basename($ztar), array('mode' => $mode, 'error' => $backup_error), 'fail');
    }
}

// 列出已有备份文件
$backup_files = array();
if (is_dir($backup_dir)) {
    $items = @scandir($backup_dir);
    if (is_array($items)) {
        foreach ($items as $f) {
            if (!backup_valid_name($f)) continue;
            $p = $backup_dir . "/" . $f;
            if (!is_file($p)) continue;
            $backup_files[] = array(
                'name' => $f,
                'size' => filesize($p),
                'mtime' => filemtime($p),
                'is_zip' => (bool)preg_match('/\.zip$/i', $f),
            );
        }
    }
}
usort($backup_files, function ($a, $b) { return $b['mtime'] <=> $a['mtime']; });
$backup_total_size = 0;
foreach ($backup_files as $bf) $backup_total_size += $bf['size'];
?>

<div class="padding">
<br><br>
<?php if ($backup_notice !== ''): ?>
    <div class="alert alert-success"><?php echo htmlspecialchars($backup_notice); ?></div>
<?php endif; ?>
<?php if ($backup_error !== ''): ?>
    <div class="alert alert-danger"><?php echo htmlspecialchars($backup_error); ?></div>
<?php endif; ?>

<form method="post" action="backup.php" class="form-inline" style="margin-bottom:12px;">
    <div class="form-group">
        <label for="backup_mode">备份内容：</label>
        <select name="backup_mode" id="backup_mode" class="form-control input-sm">
            <option value="full">完整备份（数据库 + 题目数据 + 上传文件）</option>
            <option value="db_only">仅数据库</option>
            <option value="data_only">仅题目数据与上传文件</option>
        </select>
    </div>
    <input type="submit" name="do" value="<?php echo htmlspecialchars($MSG_BACKUP_DATABASE); ?>" class="btn btn-primary btn-sm">
    <span class="help-block" style="display:inline-block;margin-left:10px;font-size:12px;">
        打包时自动排除历史 <code>backup_*.zip</code> 与旧数据库导出文件。
    </span>
</form>

<button type="button" class="btn btn-default btn-sm" onclick="phpfm(0)">查看备份文件</button>

<?php if (!empty($backup_files)): ?>
    <h4 style="margin-top:16px;">已有备份（共 <?php echo count($backup_files); ?> 个，合计 <?php echo htmlspecialchars(backup_format_size($backup_total_size)); ?>）</h4>
    <table class="table table-bordered table-condensed" style="font-size:13px;">
        <thead>
            <tr>
                <th>文件名</th>
                <th style="width:90px;">类型</th>
                <th style="width:100px;">大小</th>
                <th style="width:160px;">时间</th>
                <th style="width:150px;">操作</th>
            </tr>
        </thead>
        <tbody>
        <?php foreach ($backup_files as $bf): ?>
            <tr>
                <td style="word-break:break-all;"><?php echo htmlspecialchars($bf['name']); ?></td>
                <td><?php echo $bf['is_zip'] ? 'ZIP' : 'SQL'; ?></td>
                <td><?php echo htmlspecialchars(backup_format_size($bf['size'])); ?></td>
                <td><?php echo htmlspecialchars(date('Y-m-d H:i:s', $bf['mtime'])); ?></td>
                <td>
                    <a class="btn btn-xs btn-default" href="backup_download.php?file=<?php echo urlencode($bf['name']); ?>">下载</a>
                    <form method="post" action="backup.php" style="display:inline;" onsubmit="return confirm('确定删除备份文件 <?php echo htmlspecialchars(addslashes($bf['name']), ENT_QUOTES, 'UTF-8'); ?> 吗？此操作不可恢复。');">
                        <?php require(__DIR__ . "/../include/set_post_key.php"); ?>
                        <input type="hidden" name="action" value="delete_backup">
                        <input type="hidden" name="file" value="<?php echo htmlspecialchars($bf['name']); ?>">
                        <button type="submit" class="btn btn-xs btn-danger">删除</button>
                    </form>
                </td>
            </tr>
        <?php endforeach; ?>
        </tbody>
    </table>
<?php else: ?>
    <p class="text-muted" style="margin-top:12px;">还没有备份文件。</p>
<?php endif; ?>
</div>
<script src='../template/bs3/jquery.min.js'></script>
<script>
function phpfm(pid){
    $.post("phpfm.php",{'frame':3,'pid':pid,'pass':''},function(data,status){
        if(status=="success"){
            document.location.href="phpfm.php?frame=3&pid="+pid;
        }
    });
}
</script>
