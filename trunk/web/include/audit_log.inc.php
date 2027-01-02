<?php
// 后台敏感操作审计日志（文件型，追加写入 JSON 行，不修改数据库表结构）
// 默认目录：/var/log/hustoj（与项目 Web 日志一致，位于 Web 根目录之外）
// 可用 $OJ_AUDIT_LOG_DIR 覆盖；目录不可写时回退到系统临时目录 hustoj_audit。
if (!function_exists('audit_log_dir')) {
    function audit_log_dir($create = true) {
        global $OJ_AUDIT_LOG_DIR;
        $candidates = array();
        if (isset($OJ_AUDIT_LOG_DIR) && trim((string)$OJ_AUDIT_LOG_DIR) !== '') {
            $candidates[] = rtrim((string)$OJ_AUDIT_LOG_DIR, "/\\");
        } else {
            $candidates[] = '/var/log/hustoj';
        }
        $candidates[] = rtrim(sys_get_temp_dir(), "/\\") . DIRECTORY_SEPARATOR . 'hustoj_audit';
        foreach ($candidates as $dir) {
            if (is_dir($dir)) {
                if (is_writable($dir)) return $dir;
                continue;
            }
            if ($create && @mkdir($dir, 0750, true)) return $dir;
        }
        return '';
    }
}

if (!function_exists('audit_log_redact')) {
    function audit_log_redact($value) {
        if (is_array($value)) {
            $out = array();
            foreach ($value as $k => $v) {
                $key = strtolower((string)$k);
                if (preg_match('/pass(word)?|passwd|secret|api[_-]?key|token/i', $key)) {
                    $out[$k] = '***';
                } else {
                    $out[$k] = audit_log_redact($v);
                }
            }
            return $out;
        }
        return $value;
    }
}

if (!function_exists('audit_log')) {
    function audit_log($action, $target = '', $detail = null, $result = 'ok') {
        $dir = audit_log_dir();
        if ($dir === '') return false;
        $prefix = isset($GLOBALS['skpre']) ? $GLOBALS['skpre'] : 'PHPSESSID';
        $user = 'system';
        if (isset($_SESSION[$prefix . '_user_id']) && $_SESSION[$prefix . '_user_id'] !== '') {
            $user = (string)$_SESSION[$prefix . '_user_id'];
        } elseif (PHP_SAPI === 'cli') {
            $user = 'cli';
        }
        $ip = isset($_SERVER['REMOTE_ADDR']) ? (string)$_SERVER['REMOTE_ADDR'] : '';
        $entry = array(
            'time' => date('Y-m-d H:i:s'),
            'user' => $user,
            'ip' => $ip,
            'action' => (string)$action,
            'target' => (string)$target,
            'result' => (string)$result,
        );
        if ($detail !== null && $detail !== '') {
            $entry['detail'] = audit_log_redact($detail);
        }
        $line = json_encode($entry, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($line === false) return false;
        $file = $dir . DIRECTORY_SEPARATOR . 'audit_' . date('Ymd') . '.log';
        $written = @file_put_contents($file, $line . "\n", FILE_APPEND | LOCK_EX);
        if ($written !== false && is_file($file)) {
            @chmod($file, 0640);
        }
        return $written !== false;
    }
}

if (!function_exists('audit_log_read')) {
    function audit_log_read($date, $limit = 300) {
        if (!preg_match('/^\d{8}$/', (string)$date)) return array();
        $dir = audit_log_dir(false);
        if ($dir === '') return array();
        $file = $dir . DIRECTORY_SEPARATOR . 'audit_' . $date . '.log';
        if (!is_file($file) || !is_readable($file)) return array();
        $limit = max(1, min(5000, intval($limit)));
        $lines = @file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if (!is_array($lines)) return array();
        $lines = array_slice($lines, -$limit);
        $out = array();
        for ($i = count($lines) - 1; $i >= 0; $i--) {
            $row = json_decode($lines[$i], true);
            if (is_array($row)) $out[] = $row;
        }
        return $out;
    }
}

if (!function_exists('audit_log_list_files')) {
    function audit_log_list_files() {
        $dir = audit_log_dir(false);
        if ($dir === '' || !is_dir($dir)) return array();
        $files = @glob($dir . DIRECTORY_SEPARATOR . 'audit_*.log');
        if (!is_array($files)) return array();
        $dates = array();
        foreach ($files as $f) {
            if (preg_match('/audit_(\d{8})\.log$/', basename($f), $m)) {
                $dates[] = $m[1];
            }
        }
        rsort($dates);
        return $dates;
    }
}
