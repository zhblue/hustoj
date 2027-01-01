<?php
/**
 * 根据是否有关键词POST请求设置缓存时间
 * 有关键词时缓存时间短，无关键词时缓存时间长
 */
if (isset($_POST['keyword']))
    $cache_time = 3;
else
    $cache_time = 15;

/**
 * 设置缓存共享标志，当前设置为false
 * 注释掉的代码原本用于在cid或my参数存在时禁用缓存
 */
$OJ_CACHE_SHARE = false;//!(isset($_GET['cid'])||isset($_GET['my']));

/**
 * 包含必要的系统文件
 * 包括缓存、数据库、内存缓存、自定义函数、常量和语言设置
 */
require_once('./include/cache_start.php');
require_once('./include/db_info.inc.php');
require_once('./include/memcache.php');
require_once('./include/my_func.inc.php');
require_once('./include/const.inc.php');
require_once('./include/setlang.php');

/**
 * 设置页面标题为竞赛标题
 */
$view_title = $MSG_CONTEST;

/**
 * 获取当前时间戳
 */
$now = time();

/**
 * 处理竞赛详情页面
 * 当存在cid参数时，显示特定竞赛的问题列表
 */
if (isset($_GET['cid'])) {

    require_once("contest-check.php");

    /**
     * 查询竞赛相关问题信息
     * 使用内连接获取问题标题、ID、来源和竞赛问题编号
     */
    $sql = "select p.title,p.problem_id,p.source,cp.num as pnum,p.coin coin,cp.c_accepted accepted,cp.c_submit submit from problem p inner join contest_problem cp on p.problem_id = cp.problem_id and cp.contest_id=$cid order by cp.num";
    $result = mysql_query_cache($sql);
    $view_problemset = array();
    $pids = array_column($result, 'problem_id');
    $pids = implode(",", $pids);
    $cnt = 0;

    /**
     * 判断是否为NOIP竞赛或竞赛是否锁定
     * 检查竞赛是否在进行中且包含NOIP关键词或被锁定
     */
    $noip = (time() < $end_time) && (stripos($view_title, $OJ_NOIP_KEYWORD) !== false || contest_locked($cid, 16));
    $hide_others = contest_locked($cid, 8);

    /**
     * 管理员、竞赛管理员、源码浏览器或竞赛创建者不受NOIP限制
     */
    if (isset($_SESSION[$skpre . '_' . "administrator"]) ||
        isset($_SESSION[$skpre . '_' . "m$cid"]) ||
        isset($_SESSION[$skpre . '_' . "source_browser"]) ||
        isset($_SESSION[$skpre . '_' . "contest_creator"])
    ) $noip = false;

    /**
     * 遍历结果集，构建问题列表
     * 根据竞赛状态和用户权限设置问题显示内容
     */
    foreach ($result as $row) {
        $view_problemset[$cnt][0] = "";
        if (isset($_SESSION[$skpre . '_' . 'user_id'])) {
            $ac = check_ac($cid, $cnt, $noip);
            $sub = "";
            if ($ac != "") $sub = "?";
            if ($noip)
                $view_problemset[$cnt][0] = "$sub";
            else
                $view_problemset[$cnt][0] = "$ac";

        } else
            $view_problemset[$cnt][0] = "";


        if ($now < $end_time) { //竞赛进行中
            $view_problemset[$cnt][1] = "<a href='problem.php?cid=$cid&pid=$cnt'>" . $PID[$cnt] . "</a>";
            $view_problemset[$cnt][2] = "<a href='problem.php?cid=$cid&pid=$cnt'>" . htmlspecialchars($row['title'], ENT_QUOTES, 'UTF-8', false) . "</a>";
            $view_problemset[$cnt][2] .= intval($row['coin']) > 0 ? str_repeat('<span style=\'color:orange\'>✦</span>', min(intval($row['coin']), 5)) : '';
        } else {               //竞赛结束
            //检查问题是否会在其他竞赛中使用
            $tpid = intval($row['problem_id']);
            $sql = "SELECT `problem_id` FROM `problem` WHERE `problem_id`=? AND `problem_id` IN (
				SELECT `problem_id` FROM `contest_problem` WHERE `contest_id` IN (
					SELECT `contest_id` FROM `contest` WHERE (`defunct`='N' AND now()<`start_time`)
				)
			)";

            $tresult = mysql_query_cache($sql, $tpid);

            if (intval($tresult) != 0 && !isset($_SESSION[$skpre . '_' . "m$cid"])) {
                //如果问题将在其他私有竞赛中使用，不向其他教师和学生显示
                $view_problemset[$cnt][1] = $PID[$cnt]; //竞赛结束后隐藏标题
                $view_problemset[$cnt][2] = '--using in another private contest--';
            } else {
                $view_problemset[$cnt][1] = "<a href='problem.php?id=" . $row['problem_id'] . "'>" . $PID[$cnt] . "</a>";
                if ($contest_ok)
                    $view_problemset[$cnt][2] = "<a href='problem.php?cid=$cid&pid=$cnt'>" . htmlspecialchars($row['title'], ENT_QUOTES, 'UTF-8', false) . "</a>";
                else
                    $view_problemset[$cnt][2] = htmlspecialchars($row['title'], ENT_QUOTES, 'UTF-8', false);
            }
        }

        //$view_problemset[$cnt][3] = $row['source'];

        /**
         * 根据NOIP或隐藏设置决定是否显示接受和提交数量
         * 管理员不受限制
         */
        if (($noip || $hide_others) && !(isset($_SESSION[$skpre . '_m' . $cid]) || isset($_SESSION[$skpre . '_administrator']))) {
            $view_problemset[$cnt][3] = "<span class=red>?</span>";
            $view_problemset[$cnt][4] = "<span class=red>?</span>";
        } else {
            $view_problemset[$cnt][3] = $row['accepted'];
            $view_problemset[$cnt][4] = $row['submit'];
        }


        $cnt++;
    }
} else {
    /**
     * 处理竞赛列表页面
     * 当不存在cid参数时，显示竞赛列表
     */
    $page = 1;
    if (isset($_GET['page']))
        $page = intval($_GET['page']);

    $page_cnt = 25;
    $pstart = $page_cnt * $page - $page_cnt;
    $pend = $page_cnt;
    $keyword = "";

    if (isset($_POST['keyword'])) {
        $keyword = "%" . $_POST['keyword'] . "%";
    }

    $my_mode = isset($_GET['my']);
    $user_id = isset($_SESSION[$skpre . '_user_id']) ? $_SESSION[$skpre . '_user_id'] : '';

    /**
     * 收集"我的比赛"：自己有权限/参与过/自己创建的比赛。
     * 先将 privilege 刷新到 session（名单、报名、比赛管理员等权限），
     * 再合并 session 中的 c<cid>/m<cid>、提交过的比赛和自己创建的比赛。
     */
    $my_ids = array();
    if ($user_id !== '') {
        $sql = "SELECT * FROM `privilege` WHERE `user_id`=?";
        $result = mysql_query_cache($sql, $user_id);
        foreach ($result as $row) {
            if (isset($row['valuestr'])) {
                $_SESSION[$skpre . '_' . $row['rightstr']] = $row['valuestr'];
            } else {
                $_SESSION[$skpre . '_' . $row['rightstr']] = true;
            }
        }
        if (isset($_SESSION[$skpre . '_vip'])) {  // VIP mark can access all [VIP] marked contest
            $sql = "select contest_id from contest where title like '%[VIP]%'";
            $result = mysql_query_cache($sql);
            foreach ($result as $row) {
                $_SESSION[$skpre . '_c' . $row['contest_id']] = true;
            }
        }

        $sql = "select distinct contest_id from solution where contest_id>0 and user_id=?";
        $result = mysql_query_cache($sql, $user_id);
        foreach ($result as $row) {
            if (intval($row['contest_id']) > 0) $my_ids[intval($row['contest_id'])] = true;
        }

        $sql = "select contest_id from contest where user_id=?";
        $result = mysql_query_cache($sql, $user_id);
        foreach ($result as $row) {
            if (intval($row['contest_id']) > 0) $my_ids[intval($row['contest_id'])] = true;
        }

        $len = mb_strlen($skpre . '_');
        foreach ($_SESSION as $key => $value) {
            if ((mb_substr($key, $len, 1) == 'm' || mb_substr($key, $len, 1) == 'c') && intval(mb_substr($key, $len + 1)) > 0) {
                $my_ids[intval(mb_substr($key, $len + 1))] = true;
            }
        }
    }
    $mycontests = implode(',', array_keys($my_ids));

    /**
     * 比赛列表可见范围（contest.private：0=公开，1=私有，3=可报名）：
     * - 管理员（administrator / contest_creator）：始终可见全部未关闭比赛
     * - 非管理员不带 my：只显示公开（0）和可报名（3）的比赛，隐藏私有比赛（1）
     * - 带 my：公开（0）+ 可报名（3）+ 自己有权限/参与过的比赛
     */
    $is_contest_manager = isset($_SESSION[$skpre . '_administrator']) || isset($_SESSION[$skpre . '_contest_creator']);
    $visible_sql = "";
    if (!$is_contest_manager) {
        if ($my_mode && $mycontests !== '') {
            $visible_sql = " AND (contest.private IN (0,3) OR contest.contest_id IN ($mycontests))";
        } else {
            $visible_sql = " AND contest.private IN (0,3)";
        }
    }
    $where = "contest.defunct='N'" . $visible_sql;

    $rows = mysql_query_cache("SELECT count(1) FROM `contest` WHERE " . $where);
    $total = ($rows && isset($rows[0][0])) ? intval($rows[0][0]) : 0;
    $view_total_page = intval($total / $page_cnt) + 1;

    if ($keyword) {
        $sql = "SELECT * FROM `contest` WHERE " . $where . " AND contest.title LIKE ? ORDER BY contest_id DESC";
        $sql .= " limit " . intval($pstart) . "," . intval($pend);

        $result = mysql_query_cache($sql, $keyword);
    } else {
        $sql = "SELECT * FROM `contest` WHERE " . $where . " ORDER BY contest_id DESC";
        $sql .= " limit " . intval($pstart) . "," . intval($pend);
        $result = mysql_query_cache($sql);
    }

    $view_contest = array();
    $i = 0;

    /**
     * 遍历竞赛结果，构建竞赛列表
     * 根据竞赛状态（已结束、待开始、进行中）设置不同的显示内容
     */
    foreach ($result as $row) {
        $view_contest[$i][0] = $row['contest_id'];

        if (trim($row['title']) == "")
            $row['title'] = $MSG_CONTEST . $row['contest_id'];

        $view_contest[$i][1] = "<a href='contest.php?cid=" . $row['contest_id'] . "'>" . htmlspecialchars($row['title'], ENT_QUOTES, 'UTF-8', false) . "</a>";
        $start_time = strtotime($row['start_time']);
        $end_time = strtotime($row['end_time']);
        $now = time();

        $length = $end_time - $start_time;
        $left = $end_time - $now;

        if ($end_time <= $now) {
            //已结束
            $view_contest[$i][2] = "<span class=text-muted>$MSG_Ended</span>" . " " . "<span class=text-muted>" . $row['end_time'] . "</span>";

        } else if ($now < $start_time) {
            //待开始
            $view_contest[$i][2] = "<span class=text-success>$MSG_Start</span>" . " " . $row['start_time'] . "&nbsp;";
            $view_contest[$i][2] .= "<span class=text-success>$MSG_TotalTime</span>" . " " . formatTimeLength($length);
        } else {
            //进行中
            $view_contest[$i][2] = "<span class=text-danger>$MSG_Running</span>" . " " . $row['start_time'] . "&nbsp;";
            $view_contest[$i][2] .= "<span class=text-danger>$MSG_LeftTime</span>" . " " . formatTimeLength($left) . "</span>";
        }

        $private = intval($row['private']);
        if ($private == 0) {
            $view_contest[$i][4] = "<span class=text-primary>$MSG_Public</span>";
        } else if ($private == 3) {
            $register_link = "";
            if ($now < $start_time && $end_time > $now) {
                if (isset($_SESSION[$skpre . '_c' . intval($row['contest_id'])]))
                    $register_link = " <span class='btn btn-default btn-xs disabled'>" . $MSG_CONTEST_REGISTERED . "</span>";
                else
                    $register_link = " <a class='btn btn-warning btn-xs' href='contest_register.php?cid=" . intval($row['contest_id']) . "'>" . $MSG_REGISTER . "</a>";
                $view_contest[$i][4] = "<span class=text-warning>$MSG_REGISTERABLE</span>" . $register_link;
            } else {
                $view_contest[$i][4] = "<span class=text-warning>$MSG_REGISTER_REQUIRED</span>";
            }
        } else {
            $view_contest[$i][4] = "<span class=text-danger>$MSG_Private</span>";
        }

        $view_contest[$i][6] = $row['user_id'];

        $i++;
    }
}

/////////////////////////Template
/**
 * 根据参数加载相应的模板文件
 * 有cid参数时加载竞赛模板，否则加载竞赛集模板
 */
if (isset($_GET['cid']))
    require("template/" . $OJ_TEMPLATE . "/contest.php");
else
    require("template/" . $OJ_TEMPLATE . "/contestset.php");
/////////////////////////Common foot
/**
 * 包含缓存结束文件（如果存在）
 */
if (file_exists('./include/cache_end.php'))
    require_once('./include/cache_end.php');
?>
