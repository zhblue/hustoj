<?php
// AI助教页（控制器）
// 复用 aiapi 的异步任务队列框架：页面把问题提交给 aiapi/<provider>.php（写入 openai_task_queue），
// 前端再轮询 aiapi/ajax.php 获取回答。支持携带当前题目与学生本人最近一次提交作为上下文。
require_once('include/db_info.inc.php');
require_once('include/init.php');

// ?spa 模式：供题目页悬浮窗 iframe 内嵌，不输出模板页头/页脚
$view_spa = isset($_GET['spa']) && $_GET['spa'] !== '0';

if (!isset($_SESSION[$skpre . '_user_id'])) {
    if ($view_spa) {
        header('Content-Type: text/html; charset=utf-8');
        echo '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>AI助教</title><style>body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,"PingFang SC","Microsoft YaHei",sans-serif;color:#374151;display:flex;align-items:center;justify-content:center;height:100vh;padding:16px;box-sizing:border-box;text-align:center;font-size:14px;}a{color:#2563eb;}</style></head><body><div>请先登录后使用 AI 助教。<br><br><a href="loginpage.php" target="_top">去登录</a></div></body></html>';
        exit(0);
    }
    header("location:loginpage.php");
    exit(0);
}

// 现场赛状态下与其它功能一致：非管理员跳回比赛页，避免比赛期间使用 AI 助教
if (isset($OJ_ON_SITE_CONTEST_ID) && intval($OJ_ON_SITE_CONTEST_ID) > 0
    && !isset($_SESSION[$skpre . '_administrator'])) {
    if ($view_spa) {
        header('Content-Type: text/html; charset=utf-8');
        echo '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>AI助教</title><style>body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,"PingFang SC","Microsoft YaHei",sans-serif;color:#374151;display:flex;align-items:center;justify-content:center;height:100vh;padding:16px;box-sizing:border-box;text-align:center;font-size:14px;}</style></head><body><div>比赛进行中，暂不可使用 AI 助教。</div></body></html>';
        exit(0);
    }
    header("location:contest.php?cid=" . intval($OJ_ON_SITE_CONTEST_ID));
    exit(0);
}

require_once('include/ai_tutor.inc.php');

// 页面加载时发放一次性提问令牌：每次提交后即作废，防止脚本直接刷接口套取别人的已有答案。
$view_ask_token = ai_tutor_issue_ask_token();

$user_id = $_SESSION[$skpre . '_user_id'];

$view_title = isset($MSG_AI_TUTOR) ? $MSG_AI_TUTOR : 'AI助教';
$view_problem = null;
$view_notice = '';
$pid = isset($_GET['pid']) ? intval($_GET['pid']) : 0;
if ($pid > 0) {
    $prob = ai_tutor_problem_visible($pid);
    if ($prob) {
        $view_problem = array(
            'id' => intval($prob['problem_id']),
            'title' => isset($prob['title']) ? (string)$prob['title'] : '',
        );
    } else {
        $pid = 0;
        $view_notice = '该题目当前不可用或尚未开放，已切换为通用答疑模式。';
    }
}

$view_has_submission = false;
if ($pid > 0 && !empty($user_id)) {
    $subs = pdo_query(
        "SELECT solution_id FROM solution WHERE user_id=? AND problem_id=? ORDER BY solution_id DESC LIMIT 1",
        $user_id, $pid
    );
    $view_has_submission = !empty($subs) && is_array($subs);
}

$view_tutor_privileged = !empty($OJ_AI_TUTOR_PRIVILEGED) || ai_tutor_user_has_privilege($user_id);
$view_tutor_disabled = (isset($OJ_AI_TUTOR) && !$OJ_AI_TUTOR) && !$view_tutor_privileged;
$view_ai_enabled = !$view_tutor_disabled && !empty($OJ_AI_API_URL);
// 拥有 ai_tutor 权限的用户使用 AI 功能不扣除积分，等效价格为 0
$view_price = $view_tutor_privileged ? 0 : (isset($OJ_AI_API_PRICE) ? intval($OJ_AI_API_PRICE) : 0);
$view_coin = isset($coin) ? intval($coin) : 0;
$view_can_ask = $view_ai_enabled && ($view_price <= 0 || $view_coin >= $view_price);

$view_config = array(
    'apiUrl' => $view_ai_enabled ? $OJ_AI_API_URL : '',
    'askToken' => $view_ask_token,
    'ajaxUrl' => 'aiapi/ajax.php',
    'pid' => $pid,
    'hasSubmission' => $view_has_submission,
    'price' => $view_price,
    'coin' => $view_coin,
    'canAsk' => $view_can_ask,
    'strings' => array(
        'thinking' => 'AI助教正在思考…',
        'countdown' => 'AI助教正在思考… 预计还需 {seconds} 秒',
        'queued' => '排队中，请稍后…',
        'waiting' => '任务已提交，等待 AI 助教回复…',
        'done' => '',
        'failed' => '请求失败，请稍后重试。',
        'timeout' => '等待超时，请稍后重试。',
        'empty' => '请输入你的问题。',
        'tooLong' => '问题太长了，请精简到 1000 字以内。',
        'noCoin' => '积分不足，暂时无法提问。',
        'noService' => $view_tutor_disabled ? 'AI 助教暂未开放。' : 'AI 接口未配置，暂时无法使用 AI 助教。',
    ),
);
$view_config_json = str_replace(
    '<',
    '\u003C',
    json_encode($view_config, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
);

$tpl = "template/" . $OJ_TEMPLATE . "/ai_tutor.php";
if (!file_exists($tpl)) {
    if (!file_exists("template/" . $OJ_TEMPLATE . "/header.php") ||
        !file_exists("template/" . $OJ_TEMPLATE . "/footer.php")) {
        $OJ_TEMPLATE = "syzoj";
    }
    $tpl = "template/syzoj/ai_tutor.php";
}
require($tpl);
