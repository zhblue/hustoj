<?php
// 登录失败限流辅助：基于 loginlog 的失败记录（password='login fail'），不新增表结构
// 配置：
//   $OJ_LOGIN_FAIL_LIMIT          失败阈值，0 表示关闭限流（默认 5）
//   $OJ_LOGIN_FAIL_WINDOW         统计窗口（分钟，默认 5）
//   $OJ_LOGIN_FAIL_CAPTCHA_AFTER  连续失败多少次后要求验证码（默认 3）
if (!function_exists('login_guard_config')) {
    function login_guard_config() {
        $limit = isset($GLOBALS['OJ_LOGIN_FAIL_LIMIT']) ? intval($GLOBALS['OJ_LOGIN_FAIL_LIMIT']) : 5;
        $window = isset($GLOBALS['OJ_LOGIN_FAIL_WINDOW']) ? intval($GLOBALS['OJ_LOGIN_FAIL_WINDOW']) : 5;
        if ($window < 1) $window = 5;
        $captcha_after = isset($GLOBALS['OJ_LOGIN_FAIL_CAPTCHA_AFTER']) ? intval($GLOBALS['OJ_LOGIN_FAIL_CAPTCHA_AFTER']) : 3;
        if ($captcha_after < 1) $captcha_after = 1;
        return array($limit, $window, $captcha_after);
    }
}

if (!function_exists('login_guard_fail_counts')) {
    function login_guard_fail_counts($user_id, $ip) {
        list($limit, $window, $captcha_after) = login_guard_config();
        $since = date('Y-m-d H:i:s', time() - $window * 60);
        // 只统计“最近一次成功登录之后”的失败，成功登录后连续失败计数自动重置
        $rows = pdo_query(
            "SELECT
                (SELECT COUNT(1) FROM loginlog
                   WHERE user_id=? AND password='login fail' AND time>=?
                     AND time > COALESCE((SELECT MAX(ok.time) FROM loginlog ok WHERE ok.user_id=? AND ok.password='login ok'), '1970-01-01 00:00:00')) AS user_fail,
                (SELECT COUNT(1) FROM loginlog
                   WHERE ip=? AND password='login fail' AND time>=?
                     AND time > COALESCE((SELECT MAX(ok2.time) FROM loginlog ok2 WHERE ok2.ip=? AND ok2.password='login ok'), '1970-01-01 00:00:00')) AS ip_fail",
            (string)$user_id, $since, (string)$user_id, (string)$ip, $since, (string)$ip
        );
        $user_fail = 0;
        $ip_fail = 0;
        if (!empty($rows) && isset($rows[0])) {
            $user_fail = intval($rows[0]['user_fail']);
            $ip_fail = intval($rows[0]['ip_fail']);
        }
        return array($user_fail, $ip_fail);
    }
}

if (!function_exists('login_guard_lock_remaining')) {
    // 返回剩余锁定秒数，0 表示未锁定
    function login_guard_lock_remaining($user_id, $ip) {
        list($limit, $window, $captcha_after) = login_guard_config();
        if ($limit <= 0) return 0;
        list($user_fail, $ip_fail) = login_guard_fail_counts($user_id, $ip);
        // 达到阈值即视为锁定（失败次数在每次失败后写入，下一次尝试前判断）
        if ($user_fail < $limit && $ip_fail < $limit * 4) return 0;
        $since = date('Y-m-d H:i:s', time() - $window * 60);
        $last = pdo_query(
            "SELECT MAX(time) AS last_fail FROM loginlog
             WHERE password='login fail' AND time>=? AND (user_id=? OR ip=?)",
            $since, (string)$user_id, (string)$ip
        );
        $last_time = (!empty($last) && isset($last[0]['last_fail'])) ? strtotime($last[0]['last_fail']) : time();
        $remain = $window * 60 - (time() - $last_time);
        return max(1, intval($remain));
    }
}

if (!function_exists('login_guard_captcha_required_for_ip')) {
    // 以 IP 维度判断是否需要验证码（登录页与登录接口使用同一判断，保证表单字段一致）
    function login_guard_captcha_required_for_ip($ip = null) {
        list($limit, $window, $captcha_after) = login_guard_config();
        if ($limit <= 0) return false;
        if ($ip === null) $ip = isset($GLOBALS['ip']) ? $GLOBALS['ip'] : (isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '');
        $since = date('Y-m-d H:i:s', time() - $window * 60);
        $rows = pdo_query(
            "SELECT COUNT(1) AS cnt FROM loginlog
              WHERE ip=? AND password='login fail' AND time>=?
                AND time > COALESCE((SELECT MAX(ok.time) FROM loginlog ok WHERE ok.ip=? AND ok.password='login ok'), '1970-01-01 00:00:00')",
            (string)$ip, $since, (string)$ip
        );
        $ip_fail = (!empty($rows) && isset($rows[0]['cnt'])) ? intval($rows[0]['cnt']) : 0;
        return $ip_fail >= $captcha_after;
    }
}
