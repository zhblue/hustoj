<?php
// 比赛内提问与澄清公共函数
if (!function_exists('contest_clar_is_manager')) {
    function contest_clar_is_manager($cid, $creator = '') {
        global $skpre;
        $cid = intval($cid);
        if (isset($_SESSION[$skpre . '_administrator'])) return true;
        if (isset($_SESSION[$skpre . '_contest_creator'])) return true;
        if (isset($_SESSION[$skpre . '_m' . $cid])) return true;
        if ($creator !== '' && isset($_SESSION[$skpre . '_user_id']) && (string)$_SESSION[$skpre . '_user_id'] === (string)$creator) return true;
        return false;
    }
}

if (!function_exists('contest_clar_problem_label')) {
    function contest_clar_problem_label($num) {
        $num = intval($num);
        if ($num < 0) return '';
        if ($num < 26) return chr(ord('A') + $num);
        return '#' . $num;
    }
}
