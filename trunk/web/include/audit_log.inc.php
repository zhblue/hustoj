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

if (!function_exists('audit_log_maybe_cleanup')) {
    // 每天最多执行一次：删除超过保留天数的历史审计日志
    function audit_log_maybe_cleanup($dir) {
        $keep_days = isset($GLOBALS['OJ_AUDIT_LOG_KEEP_DAYS']) ? intval($GLOBALS['OJ_AUDIT_LOG_KEEP_DAYS']) : 30;
        if ($keep_days <= 0 || $dir === '') return;
        $today = date('Ymd');
        $marker = $dir . DIRECTORY_SEPARATOR . '.audit_cleanup';
        $last = @file_get_contents($marker);
        if ($last === $today) return;
        $cutoff = date('Ymd', time() - $keep_days * 86400);
        $files = @glob($dir . DIRECTORY_SEPARATOR . 'audit_*.log');
        if (is_array($files)) {
            foreach ($files as $f) {
                if (preg_match('/audit_(\d{8})\.log$/', basename($f), $m) && $m[1] < $cutoff) {
                    @unlink($f);
                }
            }
        }
        @file_put_contents($marker, $today, LOCK_EX);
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
        if (isset($GLOBALS['ip']) && $GLOBALS['ip'] !== '') {
            $ip = (string)$GLOBALS['ip'];
        } else {
            $ip = isset($_SERVER['REMOTE_ADDR']) ? (string)$_SERVER['REMOTE_ADDR'] : '';
        }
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
            audit_log_maybe_cleanup($dir);
        }
        return $written !== false;
    }
}

if (!function_exists('audit_log_tail_lines')) {
    // 从文件尾部按块反向读取最后 N 行（最新在前），避免 file() 一次性载入大文件
    function audit_log_tail_lines($file, $limit) {
        $limit = max(1, intval($limit));
        $fp = @fopen($file, 'rb');
        if (!$fp) return array();
        $size = @filesize($file);
        if ($size === false || $size <= 0) { fclose($fp); return array(); }
        $chunk = 8192;
        $max_bytes = 4 * 1024 * 1024; // 单次最多回读 4MB
        $pos = $size;
        $read_bytes = 0;
        $buf = '';
        $lines = array();
        while ($pos > 0 && count($lines) < $limit && $read_bytes < $max_bytes) {
            $read = min($chunk, $pos, $max_bytes - $read_bytes);
            $pos -= $read;
            $read_bytes += $read;
            if (fseek($fp, $pos) !== 0) break;
            $data = fread($fp, $read);
            if ($data === false) break;
            $buf = $data . $buf;
            $parts = explode("\n", $buf);
            if ($pos > 0) {
                $buf = array_shift($parts); // 保留可能不完整的首行，待下一次拼接
            } else {
                $buf = '';
            }
            for ($i = count($parts) - 1; $i >= 0 && count($lines) < $limit; $i--) {
                $ln = rtrim($parts[$i], "\r");
                if ($ln !== '') $lines[] = $ln;
            }
        }
        fclose($fp);
        return $lines;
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
        $lines = audit_log_tail_lines($file, $limit);
        $out = array();
        foreach ($lines as $line) {
            $row = json_decode($line, true);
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
