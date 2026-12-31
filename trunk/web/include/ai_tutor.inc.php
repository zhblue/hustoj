<?php
// AI助教公共辅助函数：题目可见性校验、最近提交上下文、历史消息清洗、积分查询。
// 同时被 ai_tutor.php 控制器与 aiapi/common.php 引用。

if (!function_exists('ai_tutor_truncate')) {
    function ai_tutor_truncate($s, $max_chars) {
        $s = (string)$s;
        if (function_exists('mb_strlen') && function_exists('mb_substr')) {
            if (mb_strlen($s, 'UTF-8') <= $max_chars) return $s;
            return mb_substr($s, 0, $max_chars, 'UTF-8') . "\n…（内容过长已截断）";
        }
        if (strlen($s) <= $max_chars * 3) return $s;
        return substr($s, 0, $max_chars * 3) . "\n…（内容过长已截断）";
    }
}

if (!function_exists('ai_tutor_problem_visible')) {
    // 校验题目是否对当前用户可见：隐藏题、进行中的比赛/私有比赛题目不允许通过 AI 助教读取。
    // 返回 problem 行（含 problem_id、title），不可见返回 false。
    function ai_tutor_problem_visible($pid) {
        $pid = intval($pid);
        if ($pid <= 0) return false;

        global $OJ_NAME, $skpre;
        $is_admin = isset($_SESSION[$skpre . '_administrator'])
            || isset($_SESSION[$skpre . '_problem_verifiter'])
            || isset($_SESSION[$skpre . '_contest_creator'])
            || isset($_SESSION[$skpre . '_problem_editor']);

        if ($is_admin) {
            $rows = pdo_query("SELECT problem_id, title FROM problem WHERE problem_id=?", $pid);
        } else {
            $now = date("Y-m-d H:i", time());
            $rows = pdo_query(
                "SELECT problem_id, title FROM problem
                 WHERE problem_id=? AND defunct='N' AND NOT EXISTS (
                     SELECT 1 FROM contest_problem cp
                     INNER JOIN contest c ON cp.contest_id=c.contest_id
                     WHERE cp.problem_id=? AND (c.end_time>? AND c.defunct='N' OR c.private IN ('1','3'))
                 )",
                $pid, $pid, $now
            );
        }
        if (empty($rows) || !is_array($rows)) return false;
        return $rows[0];
    }
}

if (!function_exists('ai_tutor_submission_context')) {
    // 读取当前用户自己的提交（指定 sid 或该题最近一次），生成给 AI 的代码/报错上下文。
    // 只允许读取本人的提交，不泄露他人代码。
    function ai_tutor_submission_context($user_id, $pid, $sid = 0) {
        $user_id = (string)$user_id;
        $pid = intval($pid);
        $sid = intval($sid);
        if ($user_id === '') return '';

        if ($sid > 0) {
            $rows = pdo_query(
                "SELECT solution_id, result, language FROM solution WHERE solution_id=? AND user_id=?",
                $sid, $user_id
            );
        } else {
            $rows = pdo_query(
                "SELECT solution_id, result, language FROM solution WHERE user_id=? AND problem_id=? ORDER BY solution_id DESC LIMIT 1",
                $user_id, $pid
            );
        }
        if (empty($rows) || !is_array($rows)) return '';
        $sol = $rows[0];
        $sid = intval(isset($sol['solution_id']) ? $sol['solution_id'] : $sol[0]);
        $result = intval(isset($sol['result']) ? $sol['result'] : $sol[1]);
        $lang_id = intval(isset($sol['language']) ? $sol['language'] : $sol[2]);
        if ($sid <= 0) return '';

        $src = pdo_query("SELECT source FROM source_code_user WHERE solution_id=?", $sid);
        if (empty($src)) {
            $src = pdo_query("SELECT source FROM source_code WHERE solution_id=?", $sid);
        }
        $code = '';
        if (!empty($src) && is_array($src)) {
            $code = (string)(isset($src[0]['source']) ? $src[0]['source'] : $src[0][0]);
        }

        $table = ($result == 11) ? 'compileinfo' : 'runtimeinfo';
        $er = pdo_query("SELECT error FROM `$table` WHERE solution_id=?", $sid);
        $err = '';
        if (!empty($er) && is_array($er)) {
            $err = (string)(isset($er[0]['error']) ? $er[0]['error'] : $er[0][0]);
        }

        $labels = array(
            0 => 'Pending', 1 => 'Pending Rejudging', 2 => 'Compiling', 3 => 'Running',
            4 => 'Accepted', 5 => 'Presentation Error', 6 => 'Wrong Answer',
            7 => 'Time Limit Exceeded', 8 => 'Memory Limit Exceeded', 9 => 'Output Limit Exceeded',
            10 => 'Runtime Error', 11 => 'Compile Error'
        );
        $label = isset($labels[$result]) ? $labels[$result] : ('Result ' . $result);

        $out = "提交编号：#{$sid}\n判题结果：{$result}（{$label}）\n语言编号：{$lang_id}\n";
        $out .= "源代码：\n" . ai_tutor_truncate($code, 4000) . "\n";
        if (trim($err) !== '') {
            $out .= "报错/评测信息：\n" . ai_tutor_truncate($err, 1500) . "\n";
        }
        return $out;
    }
}

if (!function_exists('ai_tutor_sanitize_history')) {
    // 清洗前端提交的多轮对话历史：只保留 user/assistant 角色，限制条数、单条与总长度。
    function ai_tutor_sanitize_history($raw, $max_items = 8, $max_chars = 1200, $max_total = 6000) {
        if (!is_array($raw)) {
            $raw = is_string($raw) ? json_decode($raw, true) : array();
        }
        if (!is_array($raw)) return array();

        $out = array();
        $total = 0;
        for ($i = count($raw) - 1; $i >= 0 && count($out) < $max_items; $i--) {
            $m = $raw[$i];
            if (!is_array($m)) continue;
            $role = isset($m['role']) ? (string)$m['role'] : '';
            if ($role !== 'user' && $role !== 'assistant') continue;
            $content = isset($m['content']) ? trim((string)$m['content']) : '';
            if ($content === '') continue;
            $content = ai_tutor_truncate($content, $max_chars);
            $len = function_exists('mb_strlen') ? mb_strlen($content, 'UTF-8') : strlen($content);
            if ($total + $len > $max_total) break;
            $total += $len;
            array_unshift($out, array('role' => $role, 'content' => $content));
        }
        while (!empty($out) && $out[0]['role'] !== 'user') {
            array_shift($out);
        }
        return $out;
    }
}

if (!function_exists('ai_tutor_user_has_privilege')) {
    // 判断用户是否拥有 ai_tutor 权限（privilege 表 rightstr='ai_tutor' 且未停用）。
    // 拥有该权限的用户：$OJ_AI_TUTOR 关闭时仍可使用 AI 助教；使用 AI 功能不扣除积分。
    function ai_tutor_user_has_privilege($user_id = null) {
        global $skpre;
        if ($user_id === null || $user_id === '') {
            if (!isset($skpre) || !isset($_SESSION[$skpre . '_user_id'])) return false;
            $user_id = $_SESSION[$skpre . '_user_id'];
        }
        $user_id = (string)$user_id;
        if ($user_id === '') return false;
        $rows = pdo_query(
            "SELECT valuestr FROM privilege WHERE user_id=? AND rightstr='ai_tutor' AND defunct='N' LIMIT 1",
            $user_id
        );
        if (empty($rows) || !is_array($rows)) return false;
        $val = isset($rows[0]['valuestr']) ? strtolower(trim((string)$rows[0]['valuestr'])) : 'true';
        return !in_array($val, array('false', '0', 'no', 'off'), true);
    }
}

if (!function_exists('ai_tutor_user_balance')) {
    // 返回用户当前可用积分（coin_earned + coin_bonus - coin_spent）。
    function ai_tutor_user_balance($user_id) {
        $rows = pdo_query(
            "SELECT coin_earned, coin_bonus, coin_spent FROM users WHERE user_id=?",
            (string)$user_id
        );
        if (empty($rows) || !is_array($rows)) return 0;
        $r = $rows[0];
        if (!isset($r['coin_earned'])) return 0;
        return intval($r['coin_earned']) + intval($r['coin_bonus']) - intval($r['coin_spent']);
    }
}
