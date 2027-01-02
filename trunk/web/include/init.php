<?php
// 确保站点配置已加载（db_info.inc.php 末尾会加载 global.php），
// 这样直接 require init.php 的页面也能沿用自定义的 $OJ_NAME 等配置，再计算会话前缀
require_once(dirname(__FILE__) . "/db_info.inc.php");
if (!isset($OJ_NAME) || $OJ_NAME === null) $OJ_NAME = 'HUSTOJ';
$OJ_NAME=(string)$OJ_NAME;
// 启用 XSS 保护，仅对同源资源启用
header("X-XSS-Protection: 1; mode=block; sameorigin");
header("X-Download-Options: noopen");
header("Referrer-Policy: same-origin");
//header("X-Permitted-Cross-Domain-Policies: none");
$domain=basename($_SERVER["HTTP_HOST"]??"");
// session key 前缀：md5(域名 + $OJ_NAME)，避免 $OJ_NAME 含空格等字符时影响 session 键
if (!isset($skpre) || $skpre === '') $skpre = md5($domain . $OJ_NAME);
if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'httponly' => true,    // 防止JavaScript访问
        'samesite' => 'Strict'
    ]);
    @session_start();
}
require_once(dirname(__FILE__)."/pdo.php");
require_once(dirname(__FILE__)."/memcache.php");

//自动切换夜间模式
//if(date('H')<5||date('H')>21||isset($_GET['dark'])) $OJ_CSS="dark.css";

//允许用参数tp临时切换皮肤
/*
if(in_array($_GET['tp'],$OJ_TP)){
    $OJ_TEMPLATE=$_GET['tp'];
    setcookie("tp", $_GET['tp'], time()+3600);
}else if (in_array($_COOKIE['tp'],$OJ_TP)){
    $OJ_TEMPLATE=$_COOKIE['tp'];
}
*/
// 允许用 ?tp=xxx URL 参数 / cookie 'tp' 动态切换主题
// 1) URL 优先，2) cookie 兜底，3) 默认 $OJ_TEMPLATE
// 路径白名单：仅允许小写字母/数字/连字符/下划线，且必须存在同名模板目录
$OJ_TPL_DIR = dirname(__FILE__) . '/../template';
$tp = '';
if (isset($_GET['tp'])) {
    $tp_candidate = (string)$_GET['tp'];
    if (preg_match('/^[a-z0-9_-]+$/i', $tp_candidate)) {
        $tp = strtolower($tp_candidate);
    }
} elseif (isset($_COOKIE['tp'])) {
    $tp_candidate = (string)$_COOKIE['tp'];
    if (preg_match('/^[a-z0-9_-]+$/i', $tp_candidate)) {
        $tp = strtolower($tp_candidate);
    }
}
if ( isset($OJ_CUSTOM_TEMPLATE) && $OJ_CUSTOM_TEMPLATE && $tp !== '' && is_dir($OJ_TPL_DIR . '/' . $tp)) {
    $OJ_TEMPLATE = $tp;
    // 自动加载同名 CSS（dusk.css / bauhaus.css 等），找不到则保留原 CSS
    if (is_file($OJ_TPL_DIR . '/' . $tp . '/css/' . $tp . '.css')) {
        $OJ_CSS = $tp . '.css';
    }
    // 记录 cookie：1 天有效，httponly 防 XSS，path=/
    setcookie('tp', $tp, time() + 60 * 60 * 24 , '/', '', false, true);
}


//自动识别语言
if (isset($_SESSION[$skpre . '_' . 'OJ_LANG'])) {
	$OJ_LANG=$_SESSION[$skpre . '_' . 'OJ_LANG'];
} else if (isset($_COOKIE['lang']) && in_array($_COOKIE['lang'], array("cn", "ug", "en", 'fa', 'ko', 'th'))) {
	$OJ_LANG=$_COOKIE['lang'];
} else if (isset($_GET['lang']) && in_array($_GET['lang'], array("cn", "ug", "en", 'fa', 'ko', 'th'))) {
	$OJ_LANG=$_GET['lang'];
} else if (isset($_SERVER['HTTP_ACCEPT_LANGUAGE']) &&   $OJ_LANG != "cn") {
    $userLanguages = explode(',', $_SERVER['HTTP_ACCEPT_LANGUAGE']);
    foreach ($userLanguages as $userLang) {
        $langParts = explode(';', $userLang);
        $lang = strtolower(substr($langParts[0], 0, 2));
	if (in_array($lang, array("zh", "ug", "en", 'fa', 'ko', 'th'))) {
            $OJ_LANG = $lang;
	    if($lang=="zh") $OJ_LANG="cn";
            break;
        }
    }
}
require(dirname(__FILE__)."/../lang/$OJ_LANG.php");

if($OJ_SaaS_ENABLE){
	$DOMAIN="my.hustoj.com";   //   如启用，需要替换为SaaS服务的主域名。
	if(isset($_SERVER["HTTP_HOST"])) $OJ_SaaS_CONF=realpath(dirname(__FILE__)."/..")."/SaaS/".basename($_SERVER["HTTP_HOST"]).".php";
	if(isset($OJ_SaaS_CONF) && file_exists($OJ_SaaS_CONF)){
		require_once($OJ_SaaS_CONF);
	}else{
		echo "You need \$_SERVER[\"HTTP_HOST\"] to enable \$OJ_SaaS_ENABLE ";
		//exit();
	}
	if($domain==$DOMAIN)  $MSG_REG_INFO.="/初始化MyOJ";
}else{
	$DOMAIN=$domain;
}

$UA="";
if(isset($_SERVER["HTTP_USER_AGENT"])){  // 360 or IE use bs3 instead
    $UA=$_SERVER["HTTP_USER_AGENT"];
    if(strpos($UA,"w3m") !== false || strpos($UA,"MSIE") !== false)
        $OJ_TEMPLATE="bs3";
}

$ip = '';
if (!empty($_SERVER['REMOTE_ADDR'])) {
    $ip = $_SERVER['REMOTE_ADDR'];
}
// 仅当允许信任反向代理时才采用客户端可伪造的转发头（防止绕过 IP 维度限流）
$oj_trust_proxy = !isset($OJ_TRUST_PROXY) || $OJ_TRUST_PROXY;
if ($oj_trust_proxy) {
    if (!empty($_SERVER['HTTP_CLIENT_IP'])) {
        $ip = $_SERVER['HTTP_CLIENT_IP'];
    }
    if (isset($_SERVER['HTTP_X_FORWARDED_FOR']) && !empty(trim($_SERVER['HTTP_X_FORWARDED_FOR']))) {
        $forwardedIps = explode(',', $_SERVER['HTTP_X_FORWARDED_FOR']);
        $ip = trim($forwardedIps[0]);
    } else if (isset($_SERVER['HTTP_X_REAL_IP']) && !empty(trim($_SERVER['HTTP_X_REAL_IP']))) {
        $ip = trim($_SERVER['HTTP_X_REAL_IP']);
    }
}
// 验证IP格式
$ip = filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '0.0.0.0';

if(isset($OJ_LIP_URL) && isset($_COOKIE['lip']) ){
	 $ip=long2ip(intval($_COOKIE['lip']));
}
if(isset($_SESSION[$skpre.'_user_id'])&&!empty($_SESSION[$skpre.'_user_id']) &&isset($OJ_LIMIT_TO_1_IP)&& $OJ_LIMIT_TO_1_IP){
        $sql="select ip from loginlog where user_id=? order by time desc limit 1";
        $rows=pdo_query($sql,$_SESSION[$skpre.'_user_id'] );
        if(!empty($rows))$lastip=$rows[0];
        if(!empty($lastip)) $lastip=$lastip['ip'];
        if(!empty($lastip) && $ip!=$lastip){
                $last_user = $_SESSION[$skpre.'_user_id'];
                unset($_SESSION[$skpre.'_'.'user_id']);
                setcookie($skpre."_user","");
                setcookie($skpre."_check","");
                $view_errors=$last_user." Logged in another ip address:$lastip != $ip, auto logout!";
                session_destroy();
                echo $view_errors;
                require_once(dirname(dirname(__FILE__))."/template/$OJ_TEMPLATE/error.php");
                exit(0);
        }
}

$OJ_LOG_FILE="/var/log/hustoj/{$OJ_NAME}.log";
require_once(dirname(__FILE__) . "/logger.php");

$logger=new Logger(isset($_SESSION[$skpre . '_' . 'user_id'])?$_SESSION[$skpre . '_' . 'user_id']:"guest", 
					$OJ_LOG_FILE, 
					$OJ_LOG_DATETIME_FORMAT, 
					$OJ_LOG_ENABLED, 
					$OJ_LOG_PID_ENABLED,
					$OJ_LOG_USER_ENABLED,
					$OJ_LOG_URL_ENABLED,
					$OJ_LOG_URL_HOST_ENABLED,
					$OJ_LOG_URL_PARAM_ENABLED,
					$OJ_LOG_TRACE_ENABLED);
$logger->info();
// these lines can help you make a SaaS platform of HUSTOJ with the help of JudgeHub
// 傻瓜级保姆配置系统
switch($OJ_FRIENDLY_LEVEL) {
	case 9:
	   $OJ_GUEST=true;
	case 8:
	   $OJ_DOWNLOAD=true;
	case 7:
	   $OJ_BBS="discuss3";
	   $OJ_FREE_PRACTICE=true;
	case 6:
	   $OJ_LONG_LOGIN=true; 
	case 5:
	   $OJ_TEST_RUN=true; 
	case 4:
	   $OJ_MAIL=true;
	   $OJ_AUTO_SHARE=true;
	case 3:
	   $OJ_SHOW_DIFF=true; 
	   $OJ_VCODE=false;
	case 2:
	   $OJ_LANG="cn";
	case 1:
	   date_default_timezone_set("Asia/Shanghai");
	   pdo_query("SET time_zone ='+8:00'");
	case 0:
	   break;
	case -1:
	   $OJ_NEED_LOGIN=true;
	   $OJ_REGISTER=false;
	   $OJ_PUBLIC_STATUS=false;
	   $OJ_FREE_PRACTICE=false;
}
// ---------------------------------------------------------------------------
// OJ_FRIENDLY_LEVEL == -1 : 私有比赛的成绩单/统计页收口
// 仅 contestrank*.php 与 conteststatistics.php 生效，按当前脚本文件名 + cid 判定，
// 只放行 administrator 和该场比赛的创建者 (contest.user_id)。
// 放在 init.php 里，contestrank/contestrank2/contestrank-oi/contestrank.xls
// 以及后续新增的同族页面不用各自打补丁。
// ---------------------------------------------------------------------------
if (isset($OJ_FRIENDLY_LEVEL) && $OJ_FRIENDLY_LEVEL == -1) {
	$ojf_script = basename($_SERVER['SCRIPT_NAME'] ?? ($_SERVER['PHP_SELF'] ?? ''));
	// contestrank.php / contestrank2.php / contestrank-oi.php / contestrank.xls.php
	// contestrank3.php / contestrank5.php / conteststatistics.php
	if (preg_match('/^(contestrank[a-z0-9._-]*|conteststatistics)\.php$/i', $ojf_script)) {
		$ojf_cid = 0;
		if (isset($_GET['cid']))
			$ojf_cid = intval($_GET['cid']);
		else if (isset($_POST['cid']))
			$ojf_cid = intval($_POST['cid']);
		else if (isset($_REQUEST['cid']))
			$ojf_cid = intval($_REQUEST['cid']);

		$ojf_allow = false;
		if ($ojf_cid > 0) {
			$ojf_rows = pdo_query("select `contest_id`,`title`,`user_id`,`private`,`defunct` from `contest` where `contest_id`=?", $ojf_cid);
			if (!empty($ojf_rows)) {
				$ojf_contest = $ojf_rows[0];
				// private: 0=公开 1=私有 3=可注册，非 0 一律按私有处理
				if (intval($ojf_contest['private']) == 0) {
					$ojf_allow = true; // 公开比赛，成绩单照常
				} else if (isset($_SESSION[$skpre . '_' . 'administrator'])) {
					$ojf_allow = true; // 管理员
				} else {
					$ojf_user = $_SESSION[$skpre . '_' . 'user_id'] ?? "";
					if ($ojf_user !== "" && $ojf_user === $ojf_contest['user_id'])
						$ojf_allow = true; // 该场比赛的 contest_creator
				}
			}
		}

		if (!$ojf_allow) {
			if (isset($logger)) {
				$logger->logging("warning", "private contest rank blocked: [$ojf_script] cid=$ojf_cid user="
					. ($_SESSION[$skpre . '_' . 'user_id'] ?? "guest")
					. " ip=" . ($_SERVER['REMOTE_ADDR'] ?? "-"));
			}
			$ojf_base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/');
			if (!headers_sent()) {
				header("Location: $ojf_base/contest.php?cid=" . $ojf_cid, true, 302);
			} else {
				echo "<script>window.location.href='" . $ojf_base . "/contest.php?cid=" . $ojf_cid . "';</script>";
			}
			exit(0);
		}
	}
}
//管理员常开内邮，接收入侵警告
if(isset($_SESSION[$skpre.'_administrator'])) $OJ_MAIL=true;

if(!isset($OJ_SUBMIT_COOLDOWN_TIME)) $OJ_SUBMIT_COOLDOWN_TIME=3;
// if using EXAM or ON site auto turn off free practice
if(isset($OJ_ON_SITE_CONTEST_ID) || isset($OJ_EXAM_CONTEST_ID)) $OJ_FREE_PRACTICE=false;

// $OJ_BG="/image/bg".date('H').".jpg";  //每个整点更换壁纸，需要准备bg[0~23].jpg在image目录
// if (time() < strtotime('2025-3-31')) $OJ_BG="http://cdn.hustoj.com/upload/bg/nz0".(date('i')%9+1).".png";  //哪吒2上映期间，每分钟更换一张哪吒壁纸

if (!isset($path_fix)) { $path_fix = ""; }

if (!empty($OJ_CDN_URL)) {
        header('Access-Control-Allow-Origin:'.$OJ_CDN_URL);
}
if(isset($_SESSION[$skpre."_user_id"])){
	 $coin_rows=pdo_query("select coin_earned,coin_bonus,coin_spent from users where user_id=?",$_SESSION[$skpre."_user_id"]);
	 if(!empty($coin_rows) && isset($coin_rows[0])){
		 $coins=$coin_rows[0];
		 $coin=$coins['coin_earned']+$coins['coin_bonus']-$coins['coin_spent'];
	 }else{
		 $coin=0;
	 }
}else{
	 $coin=0;	
}

// AI 助教权限（privilege.rightstr = 'ai_tutor'）：
// 1) 总开关 $OJ_AI_TUTOR 关闭时，拥有该权限的用户仍可使用 AI 助教与相关入口；
// 2) 拥有该权限的用户使用 AI 功能不扣除积分（aiapi/cron.php 中跳过扣费）。
$OJ_AI_TUTOR_PRIVILEGED = false;
if (isset($_SESSION[$skpre . '_user_id'])) {
	require_once(dirname(__FILE__) . '/ai_tutor.inc.php');
	$OJ_AI_TUTOR_PRIVILEGED = ai_tutor_user_has_privilege($_SESSION[$skpre . '_user_id']);
	if ($OJ_AI_TUTOR_PRIVILEGED && isset($OJ_AI_TUTOR) && !$OJ_AI_TUTOR) {
		// 对拥有权限的用户等效开启 AI 助教（模板入口、ai_tutor.php、aiapi/common.php 均读取 $OJ_AI_TUTOR）
		$OJ_AI_TUTOR = true;
	}
}
