<?php
// 题目题解（problem_solution 表）公共函数
// 状态：0=待审核/草稿，1=已发布，2=已拒绝
if (!function_exists('problem_solution_is_manager')) {
    function problem_solution_is_manager() {
        global $OJ_NAME, $skpre;
        return isset($_SESSION[$skpre . '_administrator']) || isset($_SESSION[$skpre . '_problem_editor']);
    }
}

if (!function_exists('problem_solution_problem_visible')) {
    // 与 problem.php 的题目可见性逻辑保持一致；管理员/题目编辑可查看隐藏题
    function problem_solution_problem_visible($pid) {
        global $OJ_NAME, $skpre, $OJ_FREE_PRACTICE;
        $pid = intval($pid);
        if ($pid <= 0) return false;
        $now = date('Y-m-d H:i', time());
        if (problem_solution_is_manager()
            || isset($_SESSION[$skpre . '_problem_verifiter'])
            || isset($_SESSION[$skpre . '_contest_creator'])) {
            $rows = pdo_query("SELECT * FROM `problem` WHERE `problem_id`=?", $pid);
        } else if (!empty($OJ_FREE_PRACTICE)) {
            $rows = pdo_query("SELECT * FROM `problem` WHERE `problem_id`=? AND `defunct`='N'", $pid);
        } else {
            $rows = pdo_query(
                "SELECT * FROM `problem` WHERE `problem_id`=? AND `defunct`='N' AND NOT EXISTS (
                    SELECT 1 FROM `contest_problem` cp
                    INNER JOIN `contest` c ON cp.contest_id=c.contest_id
                    WHERE cp.problem_id=? AND ((c.end_time>? AND c.defunct='N') OR c.private IN ('1','3'))
                )",
                $pid, $pid, $now
            );
        }
        return (!empty($rows) && isset($rows[0])) ? $rows[0] : false;
    }
}

if (!function_exists('problem_solution_get')) {
    function problem_solution_get($id) {
        $id = intval($id);
        if ($id <= 0) return false;
        $rows = pdo_query("SELECT * FROM `problem_solution` WHERE `id`=?", $id);
        return (!empty($rows) && isset($rows[0])) ? $rows[0] : false;
    }
}

if (!function_exists('problem_solution_user_solved')) {
    function problem_solution_user_solved($user_id, $pid) {
        $user_id = (string)$user_id;
        $pid = intval($pid);
        if ($user_id === '' || $pid <= 0) return false;
        $rows = pdo_query(
            "SELECT 1 FROM `solution` WHERE `user_id`=? AND (`problem_id`=? OR `problem_id`=?) AND `result`=4 LIMIT 1",
            $user_id, $pid, -$pid
        );
        return !empty($rows);
    }
}

if (!function_exists('problem_solution_can_view')) {
    // 已发布题解所有人可看；管理员/编辑可看全部；作者可查看自己待审核/被拒绝的题解
    function problem_solution_can_view($row, $user_id = null, $manager = null) {
        if (empty($row) || !is_array($row)) return false;
        if ($manager === null) $manager = problem_solution_is_manager();
        if ($manager) return true;
        if (intval($row['status']) === 1) return true;
        if ($user_id === null) {
            global $OJ_NAME, $skpre;
            $user_id = isset($_SESSION[$skpre . '_user_id']) ? $_SESSION[$skpre . '_user_id'] : '';
        }
        return ($user_id !== '' && (string)$row['user_id'] === (string)$user_id);
    }
}

if (!function_exists('problem_solution_status_label')) {
    function problem_solution_status_label($status) {
        global $MSG_PROBLEM_SOLUTION_PENDING, $MSG_PROBLEM_SOLUTION_APPROVED, $MSG_PROBLEM_SOLUTION_REJECTED;
        $pending = isset($MSG_PROBLEM_SOLUTION_PENDING) ? $MSG_PROBLEM_SOLUTION_PENDING : '待审核';
        $approved = isset($MSG_PROBLEM_SOLUTION_APPROVED) ? $MSG_PROBLEM_SOLUTION_APPROVED : '已发布';
        $rejected = isset($MSG_PROBLEM_SOLUTION_REJECTED) ? $MSG_PROBLEM_SOLUTION_REJECTED : '已拒绝';
        $s = intval($status);
        if ($s === 1) return $approved;
        if ($s === 2) return $rejected;
        return $pending;
    }
}

if (!function_exists('problem_solution_source_label')) {
    function problem_solution_source_label($source) {
        $source = strtolower(trim((string)$source));
        if ($source === 'ai') return 'AI';
        if ($source === 'user') return '用户';
        if ($source === 'admin') return '管理员';
        return $source === '' ? '管理员' : $source;
    }
}

if (!function_exists('problem_solution_user_can_submit')) {
    function problem_solution_user_can_submit($pid, $user_id, &$reason = '') {
        global $OJ_SOLUTION_USER_SUBMIT, $MSG_PROBLEM_SOLUTION_DISABLED, $MSG_PROBLEM_SOLUTION_NEED_AC;
        $disabled = isset($MSG_PROBLEM_SOLUTION_DISABLED) ? $MSG_PROBLEM_SOLUTION_DISABLED : '管理员暂未开放用户编写题解。';
        $need_ac = isset($MSG_PROBLEM_SOLUTION_NEED_AC) ? $MSG_PROBLEM_SOLUTION_NEED_AC : '只有已经通过这道题的用户才可以编写题解。';
        if (empty($OJ_SOLUTION_USER_SUBMIT)) {
            $reason = $disabled;
            return false;
        }
        if ((string)$user_id === '') {
            $reason = '请先登录。';
            return false;
        }
        if (!problem_solution_user_solved($user_id, $pid)) {
            $reason = $need_ac;
            return false;
        }
        return true;
    }
}

if (!function_exists('problem_solution_strip_think')) {
    function problem_solution_strip_think($text) {
        $text = (string)$text;
        $text = preg_replace('/^[\s\S]*?<\/think>\s*/u', '', $text);
        return trim((string)$text);
    }
}

if (!function_exists('problem_solution_truncate')) {
    function problem_solution_truncate($s, $max_chars) {
        $s = (string)$s;
        $max_chars = intval($max_chars);
        if ($max_chars <= 0) return $s;
        if (function_exists('mb_strlen') && function_exists('mb_substr')) {
            if (mb_strlen($s, 'UTF-8') > $max_chars) {
                return mb_substr($s, 0, $max_chars, 'UTF-8') . "\n…（内容过长已截断）";
            }
            return $s;
        }
        if (strlen($s) > $max_chars) {
            return substr($s, 0, $max_chars) . "\n…（内容过长已截断）";
        }
        return $s;
    }
}
