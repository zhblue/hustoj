<?php
// ---------------------------------------------------------------------------
// HUSTOJ Settings Manager
// Only administrators can access this page.
// Database credentials, OJ_DATA, SMTP_PASS and other critical settings
// are intentionally excluded from editing for safety.
// ---------------------------------------------------------------------------

// 管理员权限检查
require_once("../include/db_info.inc.php");
require_once("../include/my_func.inc.php");
require_once("../include/audit_log.inc.php");
if (isset($OJ_LANG) && file_exists("../lang/$OJ_LANG.php")) {
    require_once("../lang/$OJ_LANG.php");
}
if (!(isset($_SESSION[$skpre . '_' . 'administrator'])) || $domain!=$DOMAIN  ) {
    echo "<a href='../loginpage.php'>" . (isset($MSG_Login) ? $MSG_Login : "Please Login First!") . "</a>";
    exit(1);
}

// 加载语言包
if (isset($OJ_LANG) && file_exists("../lang/$OJ_LANG.php")) {
    require_once("../lang/$OJ_LANG.php");
}

$config_file = dirname(dirname(__FILE__)) . "/include/db_info.inc.php";

// ---------------------------------------------------------------------------
// 配置读写：基于 PHP 词法分析器（token_get_all），不再使用正则解析源码。
//
// 背景（GHSA-rr43-5rcf-v7f7 / CWE-94）：
//   旧实现用 `[^;]+;` 这类正则去定位 `static $VAR = ...;` 的赋值语句。
//   正则把引号字符串内部的 `;` 当作语句结束符，而 PHP 解析器知道那只是
//   字符串里的一个普通字符。两者对 `;` 的理解不一致，导致：
//     1) 先写入含 `;` 的值（var_export 后仍是合法字符串字面量，暂不执行）；
//     2) 再次保存该变量时，正则只匹配到字符串里第一个 `;`，把后面的内容
//        作为"残余代码"留在配置文件里，成为真正可执行的 PHP 语句；
//     3) db_info.inc.php 被全站 require_once，任意访客访问首页即可触发执行。
//   同类问题也存在于 preg_replace 的 replacement 参数：其中的 `$1`、`\1`
//   会被解释为反向引用。
//
// 修复原则：
//   a) 定位/替换一律以词法分析器给出的 token 边界为准，与 PHP 解析器语义一致；
//   b) 写入的值统一经 var_export 生成字面量，绝不拼接裸代码；
//   c) 写入前后做"危险 token 计数签名"比对，任何新增的可执行结构一律拒绝落盘；
//   d) 写入前备份，校验不通过则回滚。
// ---------------------------------------------------------------------------

/**
 * 在配置内容中定位某个变量的赋值语句。
 *
 * @param string $content 配置文件全文
 * @param string $var     变量名（不含 $）
 * @return array|false    array('start'=>int,'end'=>int,'value'=>string) 或 false
 *                        start/end 为整条语句（含可选 static 与结尾分号）的字节偏移
 */
function cfg_find_assignment($content, $var) {
    $tokens = @token_get_all($content);
    if (!is_array($tokens) || count($tokens) === 0) return false;

    $n = count($tokens);
    $offsets = array();
    $pos = 0;
    for ($i = 0; $i < $n; $i++) {
        $offsets[$i] = $pos;
        $t = $tokens[$i];
        $pos += strlen(is_array($t) ? $t[1] : $t);
    }

    $target = '$' . $var;
    $skip = array(T_WHITESPACE, T_COMMENT, T_DOC_COMMENT);

    for ($i = 0; $i < $n; $i++) {
        $t = $tokens[$i];
        if (!is_array($t) || $t[0] !== T_VARIABLE || $t[1] !== $target) continue;

        // 向前找语句起点：允许 (缩进/注释) + 可选 static
        $stmt_idx = $i;
        $j = $i - 1;
        while ($j >= 0) {
            $p = $tokens[$j];
            if (is_array($p) && in_array($p[0], $skip, true)) { $j--; continue; }
            break;
        }
        if ($j < 0) {
            $stmt_idx = $i;                       // 文件开头
        } elseif (is_array($tokens[$j])) {
            $pt = $tokens[$j][0];
            if ($pt === T_STATIC) {
                $stmt_idx = $j;                   // static $VAR = ...
            } elseif ($pt === T_OPEN_TAG || $pt === T_OPEN_TAG_WITH_ECHO
                   || $pt === T_CLOSE_TAG || $pt === T_INLINE_HTML) {
                $stmt_idx = $i;                   // 紧跟 PHP 开标签 / 闭标签的首条语句
            } else {
                continue;                         // 不是顶层语句起点，不处理
            }
        } elseif (in_array($tokens[$j], array(';', '{', '}'), true)) {
            $stmt_idx = $i;                       // 上一条语句结束
        } else {
            // 例如 if (...) $VAR=1;  —— 不是独立语句，不处理
            continue;
        }

        // 向后找赋值号 '='
        $k = $i + 1;
        while ($k < $n) {
            $q = $tokens[$k];
            if (is_array($q) && in_array($q[0], $skip, true)) { $k++; continue; }
            break;
        }
        if ($k >= $n || is_array($tokens[$k]) || $tokens[$k] !== '=') continue;

        // 从值起点向后扫描到语句结束的分号（括号深度为 0）
        // 字符串/注释/heredoc 都是整体 token，其内部的 ';' 不会被拆出来
        $value_idx = $k + 1;
        $depth = 0;
        $end_idx = -1;
        for ($m = $value_idx; $m < $n; $m++) {
            $r = $tokens[$m];
            if (is_array($r)) continue;
            if ($r === '(' || $r === '[' || $r === '{') { $depth++; continue; }
            if ($r === ')' || $r === ']' || $r === '}') { if ($depth > 0) $depth--; continue; }
            if ($r === ';' && $depth === 0) { $end_idx = $m; break; }
        }
        if ($end_idx < 0) continue;

        return array(
            'start' => $offsets[$stmt_idx],
            'end'   => $offsets[$end_idx] + 1,
            'value' => substr($content, $offsets[$value_idx], $offsets[$end_idx] - $offsets[$value_idx]),
        );
    }
    return false;
}

/**
 * 从内容中读取某个变量的当前值（去掉外层引号的字符串）。
 */
function cfg_read_value_from_content($content, $var) {
    $loc = cfg_find_assignment($content, $var);
    if ($loc === false) return '';
    $val = trim($loc['value']);
    if (strlen($val) >= 2) {
        $first = substr($val, 0, 1);
        $last = substr($val, -1);
        if (($first === '"' && $last === '"') || ($first === "'" && $last === "'")) {
            $val = substr($val, 1, -1);
        }
    }
    return $val;
}

/**
 * 读取配置文件中某个变量的当前值（保留原有返回格式：去掉外层引号的字符串）。
 */
function get_config_value($file, $var) {
    $content = @file_get_contents($file);
    if ($content === false) return '';
    return cfg_read_value_from_content($content, $var);
}

/**
 * 完整性检查：扫描整份配置，找出"赋值语句结束后同一行还残留其它代码"的位置。
 *
 * 正常配置形如 `static $VAR='xxx';  // 注释` —— 分号之后只允许空白和注释。
 * 如果分号之后还有可执行代码，说明该文件已经被注入过（或是手工写入的畸形内容），
 * 此时不应再由本页面自动改写，应交由管理员手工修复。
 *
 * @return array 命中的行号数组（空数组表示干净）
 */
function cfg_detect_injection($content) {
    $tokens = @token_get_all($content);
    if (!is_array($tokens) || count($tokens) === 0) return array();

    $n = count($tokens);
    $offsets = array();
    $pos = 0;
    for ($i = 0; $i < $n; $i++) {
        $offsets[$i] = $pos;
        $t = $tokens[$i];
        $pos += strlen(is_array($t) ? $t[1] : $t);
    }

    $skip = array(T_WHITESPACE, T_COMMENT, T_DOC_COMMENT);
    $hits = array();

    for ($i = 0; $i < $n; $i++) {
        $t = $tokens[$i];
        if (!is_array($t) || $t[0] !== T_VARIABLE) continue;

        // 找后面的 '='
        $k = $i + 1;
        while ($k < $n) {
            $q = $tokens[$k];
            if (is_array($q) && in_array($q[0], $skip, true)) { $k++; continue; }
            break;
        }
        if ($k >= $n || is_array($tokens[$k]) || $tokens[$k] !== '=') continue;

        // 找该语句的结束分号
        $depth = 0;
        $end_idx = -1;
        for ($m = $k + 1; $m < $n; $m++) {
            $r = $tokens[$m];
            if (is_array($r)) continue;
            if ($r === '(' || $r === '[' || $r === '{') { $depth++; continue; }
            if ($r === ')' || $r === ']' || $r === '}') { if ($depth > 0) $depth--; continue; }
            if ($r === ';' && $depth === 0) { $end_idx = $m; break; }
        }
        if ($end_idx < 0) continue;

        // 分号之后到行尾，只允许空白与注释
        $after_off = $offsets[$end_idx] + 1;
        if ($after_off > strlen($content)) continue;
        $nl = ($after_off === strlen($content)) ? false : strpos($content, "\n", $after_off);
        $tail = ($nl === false) ? substr($content, $after_off) : substr($content, $after_off, $nl - $after_off);
        $tail_clean = trim($tail);
        if ($tail_clean === '') continue;
        if (substr($tail_clean, 0, 2) === '//') continue;
        if (substr($tail_clean, 0, 1) === '#') continue;
        if (substr($tail_clean, 0, 2) === '/*' && substr($tail_clean, -2) === '*/'
            && strpos($tail_clean, '*/') === strlen($tail_clean) - 2) continue;

        $line = is_array($t) ? $t[2] : 0;
        $hits[] = $line;
    }
    return $hits;
}

/**
 * 校验内容是语法合法的 PHP（用真正的解析器，而非词法扫描）。
 *
 * token_get_all 传入 TOKEN_PARSE 后会走完整语法分析，遇到语法错误会抛出
 * ParseError。配置文件一旦语法错误会导致全站打不开，因此写入前必须过这一关。
 *
 * @return array array($ok, $message)
 */
function cfg_is_valid_php($content) {
    if (!defined('TOKEN_PARSE')) {
        // PHP < 7.0 没有 TOKEN_PARSE，退化为词法扫描（至少保证不炸）
        $tokens = @token_get_all($content);
        if (!is_array($tokens) || count($tokens) === 0) {
            return array(false, '配置内容无法通过词法分析。');
        }
        return array(true, 'ok');
    }
    $prev = error_reporting(0);
    try {
        $tokens = token_get_all($content, TOKEN_PARSE);
    } catch (ParseError $e) {
        error_reporting($prev);
        return array(false, '配置内容语法校验失败：' . $e->getMessage());
    } catch (Throwable $e) {
        error_reporting($prev);
        return array(false, '配置内容语法校验失败：' . $e->getMessage());
    }
    error_reporting($prev);
    if (!is_array($tokens) || count($tokens) === 0) {
        return array(false, '配置内容无法通过词法分析。');
    }
    return array(true, 'ok');
}

/**
 * 统计内容中"可执行结构"的数量，用于保存前后对比。
 *
 * 本页面只允许修改字面量，不应新增任何可执行结构。若保存后的计数高于保存前，
 * 说明本次写入引入了新的代码（例如函数调用、require、属性访问等），立即拒绝。
 *
 * @return array|false
 */
function cfg_exec_structure_count($content) {
    $tokens = @token_get_all($content);
    if (!is_array($tokens) || count($tokens) === 0) return false;

    $danger_types = array(
        T_EVAL, T_INCLUDE, T_INCLUDE_ONCE, T_REQUIRE, T_REQUIRE_ONCE,
        T_FUNCTION, T_NEW, T_OBJECT_OPERATOR, T_DOUBLE_COLON, T_DOUBLE_ARROW,
        T_ISSET, T_UNSET, T_EMPTY, T_PRINT, T_EXIT, T_GLOBAL,
        T_STRING,                       // 函数名 / 常量名调用
        T_INLINE_HTML,                  // 内容逃出 <?php 标签
        T_OPEN_TAG_WITH_ECHO,
        T_CURLY_OPEN, T_DOLLAR_OPEN_CURLY_BRACES,
        T_ENCAPSED_AND_WHITESPACE,      // 双引号内的变量插值
        T_CLASS, T_INTERFACE, T_TRAIT, T_CLONE, T_THROW, T_YIELD,
        T_AND_EQUAL, T_CONCAT_EQUAL, T_INC, T_DEC,
    );
    $sig = array();
    foreach ($danger_types as $tt) { $sig['t' . $tt] = 0; }
    foreach (array('(', ')', '[', ']', '{', '}', '.', ',', '`') as $ch) { $sig['c_' . $ch] = 0; }

    foreach ($tokens as $t) {
        if (is_array($t)) {
            // true / false / null 是 T_STRING，但它们是纯字面量，不算可执行结构
            if ($t[0] === T_STRING) {
                $lower = strtolower($t[1]);
                if ($lower === 'true' || $lower === 'false' || $lower === 'null') continue;
            }
            if (isset($sig['t' . $t[0]])) $sig['t' . $t[0]]++;
        } else {
            $key = 'c_' . $t;
            if (isset($sig[$key])) $sig[$key]++;
        }
    }
    return $sig;
}

/**
 * 构造要写入配置的字面量。永远只产出"字面量"，绝不产出表达式。
 */
function cfg_build_literal($val) {
    if ($val === 'true' || $val === 'false') return $val;
    // 只接受规范十进制数字：排除前导零（PHP 会当八进制）、科学计数法、十六进制
    if ($val !== '' && strlen($val) <= 20
        && preg_match('/^(0|-?[1-9]\d*)(\.\d+)?$/', $val)) {
        return $val;
    }
    return var_export($val, true);
}

/**
 * 校验一条待写入的赋值语句本身是安全的：
 * 只能是 `static $VAR = <字面量>;` 形态，值部分必须是单个字面量 token。
 *
 * @return bool
 */
function cfg_statement_is_safe($stmt, $var) {
    $tokens = @token_get_all("<?php\n" . $stmt . "\n");
    if (!is_array($tokens)) return false;

    $seq = array();
    foreach ($tokens as $t) {
        if (is_array($t)) {
            if ($t[0] === T_WHITESPACE || $t[0] === T_COMMENT || $t[0] === T_DOC_COMMENT
                || $t[0] === T_OPEN_TAG) continue;
            $seq[] = array('type' => $t[0], 'text' => $t[1]);
        } else {
            $seq[] = array('type' => 'CHAR', 'text' => $t);
        }
    }

    // 期望：T_STATIC, T_VARIABLE($VAR), '=', <字面量>, ';'
    if (count($seq) !== 5) return false;
    if ($seq[0]['type'] !== T_STATIC) return false;
    if ($seq[1]['type'] !== T_VARIABLE || $seq[1]['text'] !== '$' . $var) return false;
    if ($seq[2]['type'] !== 'CHAR' || $seq[2]['text'] !== '=') return false;
    if ($seq[4]['type'] !== 'CHAR' || $seq[4]['text'] !== ';') return false;

    $lit = $seq[3];
    // 允许的"纯数据"字面量
    $allowed_types = array(T_CONSTANT_ENCAPSED_STRING, T_LNUMBER, T_DNUMBER, T_STRING);
    if (!in_array($lit['type'], $allowed_types, true)) return false;
    // T_STRING 只允许 true/false/null，防止写成函数调用名
    if ($lit['type'] === T_STRING) {
        $lower = strtolower($lit['text']);
        if ($lower !== 'true' && $lower !== 'false' && $lower !== 'null') return false;
    }
    return true;
}

/**
 * 校验某个变量"当前的赋值语句"是否仍是纯字面量形式。
 *
 * 配置里个别变量允许写成表达式（例如 $OJ_BG 用 .date('H') 拼接壁纸地址）。
 * 本页面只能安全地改写纯字面量；若现值是表达式，直接整条替换会把表达式
 * 悄悄改成静态值，造成配置语义变化。因此这种情况下拒绝自动改写。
 *
 * @return bool
 */
function cfg_current_value_is_literal($content, $var) {
    $loc = cfg_find_assignment($content, $var);
    if ($loc === false) return true;   // 变量不存在，走追加逻辑

    $tokens = @token_get_all("<?php\n" . trim($loc['value']) . ";\n");
    if (!is_array($tokens)) return false;

    $seq = array();
    foreach ($tokens as $t) {
        if (is_array($t)) {
            if ($t[0] === T_WHITESPACE || $t[0] === T_COMMENT || $t[0] === T_DOC_COMMENT
                || $t[0] === T_OPEN_TAG) continue;
            $seq[] = array('type' => $t[0], 'text' => $t[1]);
        } else {
            $seq[] = array('type' => 'CHAR', 'text' => $t);
        }
    }
    // 期望：<字面量>, ';'
    if (count($seq) !== 2) return false;
    if ($seq[1]['type'] !== 'CHAR' || $seq[1]['text'] !== ';') return false;

    $lit = $seq[0];
    $allowed_types = array(T_CONSTANT_ENCAPSED_STRING, T_LNUMBER, T_DNUMBER, T_STRING);
    if (!in_array($lit['type'], $allowed_types, true)) return false;
    if ($lit['type'] === T_STRING) {
        $lower = strtolower($lit['text']);
        if ($lower !== 'true' && $lower !== 'false' && $lower !== 'null') return false;
    }
    return true;
}

/**
 * 在内容中把某个变量设置为给定字面量。
 *
 * @return array array($newContent, $replaced) —— 语句本身不安全时返回 array(null, false)
 */
function cfg_set_value($content, $var, $literal) {
    $stmt = 'static $' . $var . '=' . $literal . ';';

    // 写入前的语句级白名单校验：必须是 `static $VAR = <单字面量>;`
    if (!cfg_statement_is_safe($stmt, $var)) {
        return array(null, false);
    }

    // 现值若不是纯字面量（表达式），拒绝整条替换，避免悄悄改变配置语义
    if (!cfg_current_value_is_literal($content, $var)) {
        return array(null, false);
    }

    $loc = cfg_find_assignment($content, $var);
    if ($loc === false) {
        // 变量不存在：追加。追加点必须落在 PHP 代码段内，不能落到闭标签之后的 HTML 里。
        // 用词法分析器找最后一个"仍在 PHP 模式内"的位置，避免字符串中的闭标签字面量造成误判。
        $tokens = @token_get_all($content);
        $pos = 0;
        $last_php_end = strlen($content);
        if (is_array($tokens)) {
            foreach ($tokens as $t) {
                $text = is_array($t) ? $t[1] : $t;
                $pos += strlen($text);
                if (is_array($t)) {
                    if ($t[0] === T_CLOSE_TAG) {
                        // 闭标签之后是 HTML/内联文本，追加点应停在闭标签之前
                        $last_php_end = $pos - strlen($text);
                    } elseif ($t[0] === T_INLINE_HTML) {
                        // 遇到内联 HTML 时，之前的追加点仍然有效
                        continue;
                    } elseif ($t[0] === T_OPEN_TAG || $t[0] === T_OPEN_TAG_WITH_ECHO) {
                        $last_php_end = $pos;
                    }
                }
            }
        }
        $body = substr($content, 0, $last_php_end);
        $tail = substr($content, $last_php_end);
        return array(rtrim($body, "\r\n") . "\n" . $stmt . "\n" . $tail, true);
    }

    // 用词法分析器给出的精确边界做整条语句替换（不再用正则）
    $new = substr_replace($content, $stmt, $loc['start'], $loc['end'] - $loc['start']);
    return array($new, true);
}

/**
 * 把新内容安全落盘：备份 -> 语法校验 -> 可执行结构计数校验 -> 写入 -> 读回复核 -> 失败回滚。
 *
 * @return array array($ok, $message)
 */
function cfg_write_config($config_file, $old_content, $new_content) {
    // 1) 语法校验：配置文件语法错误会导致全站打不开，必须先拦
    list($ok_syntax, $msg_syntax) = cfg_is_valid_php($new_content);
    if (!$ok_syntax) {
        return array(false, $msg_syntax . '已拒绝写入。');
    }

    // 2) 可执行结构计数：只允许改字面量，不允许新增任何可执行结构
    $sig_old = cfg_exec_structure_count($old_content);
    $sig_new = cfg_exec_structure_count($new_content);
    if ($sig_old === false || $sig_new === false) {
        return array(false, '配置内容无法通过词法分析，已拒绝写入。');
    }
    foreach ($sig_new as $key => $cnt) {
        $before = isset($sig_old[$key]) ? $sig_old[$key] : 0;
        if ($cnt > $before) {
            return array(false, '检测到本次写入会引入新的可执行结构（' . $key . '），已拒绝写入。');
        }
    }

    // 3) 备份后写入
    //    备份文件名必须仍以 .php 结尾：include/ 目录没有任何 .htaccess 保护，
    //    若命名为 db_info.inc.php.bak，Apache 会把它当静态文本直接下载，
    //    等于把 DB_USER / DB_PASS 明文暴露给任何人。
    //    用 .bak.php 结尾则请求会被 PHP 解释执行（只声明静态变量、无输出），不会泄露。
    $bak = $config_file . '.bak.php';
    if (!@copy($config_file, $bak)) {
        return array(false, '无法创建配置文件备份，已拒绝写入。');
    }
    if (@file_put_contents($config_file, $new_content, LOCK_EX) === false) {
        return array(false, '配置文件写入失败，请检查文件权限。');
    }

    // 4) 读回复核，不一致或校验不过则回滚
    $back = @file_get_contents($config_file);
    if ($back === false || $back !== $new_content) {
        @copy($bak, $config_file);
        return array(false, '写入结果复核失败，已从备份恢复。');
    }
    list($ok_back, $msg_back) = cfg_is_valid_php($back);
    if (!$ok_back) {
        @copy($bak, $config_file);
        return array(false, '写入后语法复核失败，已从备份恢复。');
    }
    $sig_back = cfg_exec_structure_count($back);
    if ($sig_back === false) {
        @copy($bak, $config_file);
        return array(false, '写入后安全复核失败，已从备份恢复。');
    }
    foreach ($sig_back as $key => $cnt) {
        $before = isset($sig_old[$key]) ? $sig_old[$key] : 0;
        if ($cnt > $before) {
            @copy($bak, $config_file);
            return array(false, '写入后检测到新增可执行结构，已从备份恢复。');
        }
    }
    return array(true, 'ok');
}

function cfg($var, $default = '') {
    global $config_file;
    $v = get_config_value($config_file, $var);
    return htmlentities($v !== '' ? $v : $default, ENT_QUOTES, 'UTF-8');
}

function cfg_bool($var) {
    global $config_file;
    $v = get_config_value($config_file, $var);
    return in_array($v, ['true', '1', 'on']);
}

function cfg_chk($var) {
    return cfg_bool($var) ? 'checked' : '';
}

$save_msg = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    // P0: CSRF token validation. Matches the HUSTOJ standard pattern used by
    // other admin pages (problem_import_md, problem_edit, ...). The token is
    // generated by set_post_key.php inside the form (see form footer).
    require_once("../include/check_post_key.php");

    // P1: whitelist of vars this form is allowed to write. Anything else
    // arriving in $_POST['cfg_*'] is rejected. (Previously a blacklist, which
    // failed open for any new config var added without updating the list.)
    // To expose a new var: add a form input AND add the var here.
    $writable = [
        // System / display
        'OJ_NAME','OJ_HOME','OJ_LANG','OJ_EXPIRY_DAYS','OJ_FRIENDLY_LEVEL',
        'OJ_TEMPLATE','OJ_CSS','OJ_LANGMASK','OJ_INDEX_NEWS_TITLE','OJ_BEIAN',
        // Email (SMTP_PASS is also gated by OJ_SaaS_ENABLE further below)
        'SMTP_SERVER','SMTP_PORT','SMTP_USER','SMTP_PASS',
        // Limits & UI behaviour
        'OJ_LOGIN_FAIL_LIMIT','OJ_LOGIN_FAIL_WINDOW','OJ_LOGIN_FAIL_CAPTCHA_AFTER','OJ_REG_SPEED','OJ_POISON_BOT_COUNT',
        'OJ_KEEP_TIME','OJ_CONTEST_LIMIT_KEYWORD','OJ_NOIP_KEYWORD',
        'OJ_MARK','OJ_MARKDOWN','OJ_RANK_LOCK_DELAY','OJ_RANK_LOCK_PERCENT',
        'OJ_SUBMIT_COOLDOWN_TIME',
        // All form checkboxes (mirror of $bool_vars below)
        'OJ_REGISTER','OJ_REG_NEED_CONFIRM','OJ_EMAIL_CONFIRM',
        'OJ_ACE_EDITOR','OJ_AUTO_SHOW_OFF','OJ_MATHJAX','OJ_MENU_NEWS','OJ_MENU_DROPDOWN',
        'OJ_MAIL','OJ_VCODE','OJ_LONG_LOGIN',
        'OJ_NEED_LOGIN','OJ_LIMIT_TO_1_IP','OJ_LOG_ENABLED','OJ_LOG_USER_ENABLED',
        'OJ_LOG_URL_ENABLED','OJ_LOG_TRACE_ENABLED',
        'OJ_SIM','OJ_DICT','OJ_AUTO_SHARE','OJ_PRINTER','OJ_ONLINE','OJ_INDENT',
        'OJ_BLOCKLY','OJ_TEST_RUN','OJ_DOWNLOAD','OJ_SHARE_CODE','OJ_DIV_FILTER',
        'OJ_ENCODE_SUBMIT','OJ_FREE_PRACTICE','OJ_PUBLIC_STATUS','OJ_FANCY_RESULT',
        'OJ_NO_CONTEST_WATCHER','OJ_CONTEST_TOTAL_100','OJ_OLD_FASHIONED',
        'OJ_AINO','OJ_SHOW_DIFF','OJ_SHOW_METAL','OJ_HIDE_RIGHT_ANSWER',
        'OJ_CONTEST_RANK_FIX_HEADER','OJ_OI_MODE','OJ_OI_1_SOLUTION_ONLY',
        'OJ_CE_PENALTY','OJ_APPENDCODE','OJ_OFFLINE_ZIP_CCF_DIRNAME',
        'OJ_NOIP_HINT','OJ_DL_1ST_WA_ONLY','OJ_RECENT_CONTEST',
        'OJ_REMOTE_JUDGE','OJ_NICK_IMMUTABLE','OJ_AI_SOLUTION_AUTO',
    ];

    $saved = 0;
    $errors = [];
    $original_content = file_get_contents($config_file);
    $content = $original_content;
    $bool_vars = [
        'OJ_REGISTER','OJ_REG_NEED_CONFIRM','OJ_EMAIL_CONFIRM',
        'OJ_ACE_EDITOR','OJ_AUTO_SHOW_OFF','OJ_MATHJAX','OJ_MENU_NEWS','OJ_MENU_DROPDOWN',
        'OJ_MAIL','OJ_VCODE','OJ_LONG_LOGIN',
        'OJ_NEED_LOGIN','OJ_LIMIT_TO_1_IP','OJ_LOG_ENABLED','OJ_LOG_USER_ENABLED',
        'OJ_LOG_URL_ENABLED','OJ_LOG_TRACE_ENABLED',
        'OJ_SIM','OJ_DICT','OJ_AUTO_SHARE','OJ_PRINTER','OJ_ONLINE','OJ_INDENT',
        'OJ_BLOCKLY','OJ_TEST_RUN','OJ_DOWNLOAD','OJ_SHARE_CODE','OJ_DIV_FILTER',
        'OJ_ENCODE_SUBMIT','OJ_FREE_PRACTICE','OJ_PUBLIC_STATUS','OJ_FANCY_RESULT',
        'OJ_NO_CONTEST_WATCHER','OJ_CONTEST_TOTAL_100','OJ_OLD_FASHIONED',
        'OJ_AINO','OJ_SHOW_DIFF','OJ_SHOW_METAL','OJ_HIDE_RIGHT_ANSWER',
        'OJ_CONTEST_RANK_FIX_HEADER','OJ_OI_MODE','OJ_OI_1_SOLUTION_ONLY',
        'OJ_CE_PENALTY','OJ_APPENDCODE','OJ_OFFLINE_ZIP_CCF_DIRNAME',
        'OJ_NOIP_HINT','OJ_DL_1ST_WA_ONLY','OJ_RECENT_CONTEST',
        'OJ_REMOTE_JUDGE','OJ_NICK_IMMUTABLE','OJ_AI_SOLUTION_AUTO',
    ];

    // 如果开启了 SaaS 模式，阻止 SMTP_PASS 被保存（表单不显示，但 POST 可能带值）
    $saas_enabled = in_array(get_config_value($config_file, 'OJ_SaaS_ENABLE'), ['true', '1', 'on']);
    if ($saas_enabled && isset($_POST['cfg_SMTP_PASS'])) {
        unset($_POST['cfg_SMTP_PASS']);
    }

    // 完整性检查：配置文件若已被注入（赋值语句后残留可执行代码），拒绝自动改写
    $blocked = false;
    $injected_lines = cfg_detect_injection($original_content);
    if (count($injected_lines) > 0) {
        $save_msg = '<div class="alert alert-danger">检测到配置文件存在可疑内容（行：'
            . htmlentities(implode(', ', $injected_lines), ENT_QUOTES, 'UTF-8')
            . '），可能是此前被注入的代码。为安全起见本页面不会自动改写，'
            . '请通过 SSH 打开 <code>include/db_info.inc.php</code> 手工检查修复。</div>';
        $blocked = true;
    }

    // 也处理未提交的 checkbox（默认设为 false）
    if (!$blocked) {
        foreach ($bool_vars as $var) {
            // Only flip-to-false for vars that are in the whitelist (defense in depth).
            if (!in_array($var, $writable)) continue;
            $key = 'cfg_' . $var;
            if (!isset($_POST[$key])) {
                // 只对文件中已存在的变量做置 false，不凭空追加
                if (cfg_find_assignment($content, $var) === false) continue;
                $orig_val = cfg_read_value_from_content($content, $var);
                if ($orig_val === 'false') continue;
                list($content, $ok) = cfg_set_value($content, $var, 'false');
                if ($ok) $saved++;
            }
        }
    }

    if (!$blocked) {
        foreach ($_POST as $key => $raw_val) {
            if (strpos($key, 'cfg_') !== 0) continue;
            $var = substr($key, 4);
            if (!in_array($var, $writable)) {
                $errors[] = "变量 \${$var} 不在允许列表中，无法通过此页面修改。";
                continue;
            }
            // 只接受标量，防止数组型输入绕过
            if (is_array($raw_val) || is_object($raw_val)) {
                $errors[] = "变量 \${$var} 的取值类型不合法。";
                continue;
            }
            $orig_val = cfg_read_value_from_content($content, $var);
            $val = trim((string)$raw_val);

            // 构建用于比较的 new_val（去掉引号，与读取格式一致）
            if (in_array($var, $bool_vars)) {
                $cmp_val = 'true';
            } elseif ($val === '') {
                $cmp_val = 'false';
            } elseif ($val === 'true' || $val === 'false') {
                $cmp_val = $val;
            } else {
                $cmp_val = $val;
            }

            if ($orig_val === $cmp_val) {
                continue;
            }

            // 生成字面量并做语句级白名单校验
            if (in_array($var, $bool_vars)) {
                $literal = 'true';
            } elseif ($val === '') {
                $literal = 'false';
            } else {
                $literal = cfg_build_literal($val);
            }

            list($new_content, $ok) = cfg_set_value($content, $var, $literal);
            if (!$ok) {
                $errors[] = "变量 \${$var} 的取值未通过安全校验，已跳过。";
                continue;
            }
            $content = $new_content;
            $saved++;
        }
    }

    if ($blocked) {
        // $save_msg 已在完整性检查中设置
    } elseif (count($errors) > 0) {
        $save_msg = '<div class="alert alert-warning">' . implode('<br>', $errors) . '</div>';
    } elseif ($saved > 0) {
        list($ok_write, $msg_write) = cfg_write_config($config_file, $original_content, $content);
        if ($ok_write) {
            $save_msg = '<div class="alert alert-success">保存成功！' . $saved . ' 个配置项已更新。刷新页面后生效。</div>';
            audit_log('settings.save', 'db_info.inc.php', array('saved' => $saved));
        } else {
            $save_msg = '<div class="alert alert-danger">保存失败：'
                . htmlentities($msg_write, ENT_QUOTES, 'UTF-8') . '</div>';
            audit_log('settings.save', 'db_info.inc.php', array('saved' => $saved, 'error' => $msg_write), 'fail');
        }
    } else {
        $save_msg = '<div class="alert alert-info">没有需要保存的更改。</div>';
    }
}
?>
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>系统设置 - <?php echo isset($MSG_SYSTEM) ? $MSG_SYSTEM : 'System Settings'; ?></title>
    <link rel="stylesheet" href="../include/hoj.css">
    <script src="../template/bs3/jquery.min.js"></script>
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 0; background: #f0f2f5; }
        .container { max-width: 1000px; margin: 20px auto; padding: 0 20px; }
        .card { background: #fff; border-radius: 6px; box-shadow: 0 1px 4px rgba(0,0,0,0.1); margin-bottom: 20px; }
        .card-header { background: #2c5aa0; color: #fff; padding: 12px 20px; font-size: 15px; font-weight: bold; border-radius: 6px 6px 0 0; }
        .card-body { padding: 20px; }
        .alert { padding: 12px 15px; border-radius: 4px; margin-bottom: 15px; font-size: 14px; }
        .alert-success { background: #166534; color: #dcfce7; border: 1px solid #166534; }
        .alert-warning { background: #854d0e; color: #fef9c3; border: 1px solid #854d0e; }
        .alert-info { background: #1e3a5f; color: #e0f2fe; border: 1px solid #1e3a5f; }
        .alert-danger { background: #991b1b; color: #fee2e2; border: 1px solid #991b1b; }
        .protected-note { background: #f8f9fa; border-left: 4px solid #ffc107; padding: 10px 15px; font-size: 13px; color: #666; margin-bottom: 20px; border-radius: 0 4px 4px 0; }
        .protected-note code { background: #fff3cd; padding: 1px 5px; border-radius: 3px; color: #856404; font-size: 12px; }
        .info-row { display: flex; gap: 30px; margin-bottom: 20px; padding: 12px 15px; background: #f0f6ff; border-radius: 4px; font-size: 13px; }
        .info-row span { color: #555; }
        .info-row strong { color: #2c5aa0; }
        .tab-nav { margin: 0 0 -2px 0; padding: 0; list-style: none; overflow: hidden; background: #fff; border-bottom: 2px solid #e0e0e0; border-radius: 6px 6px 0 0; }
        .tab-nav li { display: inline-block; }
        .tab-nav li a { display: block; padding: 10px 18px; color: #666; text-decoration: none; border-bottom: 2px solid transparent; margin-bottom: -2px; transition: color 0.2s; }
        .tab-nav li a:hover { color: #2c5aa0; }
        .tab-nav li a.active { color: #2c5aa0; border-bottom-color: #2c5aa0; font-weight: bold; }
        .tab-content { display: none; padding: 20px; background: #fff; border-radius: 0 0 6px 6px; box-shadow: 0 1px 4px rgba(0,0,0,0.1); }
        .tab-content.active { display: block; }
        .setting-group { margin-bottom: 25px; }
        .setting-group-title { font-size: 13px; font-weight: bold; color: #333; border-bottom: 2px solid #2c5aa0; padding-bottom: 4px; margin-bottom: 12px; }
        .row { display: flex; align-items: flex-start; padding: 10px 0; border-bottom: 1px solid #f0f0f0; background: #f8fbff; }
        .row:last-child { border-bottom: none; }
        .row:hover { background: #f0f6ff; }
        .label { width: 220px; flex-shrink: 0; padding-top: 3px; background: #e8f0ff; }
        .label code { font-size: 12px; color: #2c5aa0; background: #e8f0ff; padding: 1px 5px; border-radius: 3px; }
        .label-desc { font-size: 12px; color: #555; display: block; margin-top: 2px; }
        .control { flex: 1; }
        input[type="text"], input[type="number"], select {
            width: 100%; max-width: 380px; padding: 6px 10px;
            border: 1px solid #ddd; border-radius: 4px; font-size: 13px;
        }
        input[type="checkbox"] { width: 16px; height: 16px; margin-top: 4px; }
        .bool-hint { font-size: 11px; color: #888; margin-left: 6px; vertical-align: middle; }
        .btn-save { background: #2c5aa0; color: #fff; border: none; padding: 10px 35px; border-radius: 4px; font-size: 14px; cursor: pointer; margin-top: 15px; }
        .btn-save:hover { background: #1e4087; }
        .tab-footer { margin-top: 15px; padding-top: 15px; border-top: 1px solid #eee; }
        .beta-tag { background: #ffc107; color: #333; font-size: 10px; padding: 1px 5px; border-radius: 3px; margin-left: 4px; }
        .settings-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; background: #fff; border-radius: 6px; box-shadow: 0 1px 4px rgba(0,0,0,0.1); padding: 12px 16px; margin-bottom: 14px; position: sticky; top: 0; z-index: 20; }
        #cfg-search { flex: 1 1 260px; max-width: 460px; padding: 8px 12px; border: 1px solid #cfd8e3; border-radius: 4px; font-size: 13px; }
        #cfg-search:focus { outline: none; border-color: #2c5aa0; box-shadow: 0 0 0 2px rgba(44,90,160,0.15); }
        .cfg-only-label { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: #333; cursor: pointer; white-space: nowrap; }
        .cfg-only-label input[type="checkbox"] { margin-top: 0; }
        .cfg-btn-reset { background: #eef3fb; border: 1px solid #c8d8f0; color: #2c5aa0; padding: 7px 12px; border-radius: 4px; cursor: pointer; font-size: 13px; }
        .cfg-btn-reset:hover { background: #dfeafb; }
        .cfg-filter-summary { font-size: 12px; color: #666; margin-left: auto; }
        .row.cfg-hidden { display: none !important; }
        .row.cfg-modified { border-left: 3px solid #e67e22; background: #fff8ef; }
        .tab-nav li a .tab-count { display: none; margin-left: 5px; padding: 0 5px; border-radius: 8px; background: #e8f0ff; color: #2c5aa0; font-size: 11px; font-weight: normal; }
        .cfg-no-result { display: none; padding: 30px 20px; text-align: center; color: #888; font-size: 13px; background: #fff; border-radius: 0 0 6px 6px; }
    </style>
</head>
<body>
<div class="container">
    <div class="card">
        <div class="card-header">⚙️ 系统设置</div>
        <div class="card-body">
            <?php echo $save_msg; ?>
            <div class="protected-note">
                ⚠️ 以下配置项受保护，无法通过此页面修改（请通过 SSH 编辑 <code>include/db_info.inc.php</code>）：<br>
                <code>$DB_HOST</code> <code>$DB_NAME</code> <code>$DB_USER</code> <code>$DB_PASS</code>
                <code>$OJ_DATA</code> <code>$SMTP_PASS</code> <code>$OJ_ADMIN</code>
                <code>$OJ_RANK_HIDDEN</code> <code>$OJ_LOGIN_MOD</code>
                <code>$OJ_WEIBO_ASEC</code> <code>$OJ_RR_ASEC</code> <code>$OJ_QQ_ASEC</code>
                <code>$OJ_BG</code> <code>$OJ_CDN_URL</code> <code>$OJ_AI_HTML</code>
                <code>$OJ_FANCY_MP3</code> <code>$OJ_UDPSERVER</code> <code>$OJ_JUDGE_HUB_PATH</code> 等。
            </div>
            <div class="info-row">
                <span>📄 配置文件：<strong><?php echo htmlentities(basename($config_file), ENT_QUOTES, 'UTF-8'); ?></strong></span>
                <span>🎨 模板：<strong><?php echo cfg('OJ_TEMPLATE'); ?></strong></span>
                <span>📛 系统名：<strong><?php echo cfg('OJ_NAME'); ?></strong></span>
            </div>
        </div>
    </div>

    <div class="settings-toolbar" id="settings-toolbar">
        <input type="search" id="cfg-search" placeholder="搜索配置项：如 OJ_AI、邮箱、比赛、验证码…" autocomplete="off">
        <label class="cfg-only-label"><input type="checkbox" id="cfg-only-modified"> 仅看已修改项</label>
        <button type="button" id="cfg-reset-filter" class="cfg-btn-reset">清除筛选</button>
        <span id="cfg-filter-summary" class="cfg-filter-summary"></span>
    </div>

    <form method="post" id="settings-form">
        <ul class="tab-nav">
            <li><a href="#" class="active" data-tab="tab-system">📋 系统</a></li>
            <li><a href="#" data-tab="tab-ui">🎨 界面</a></li>
            <li><a href="#" data-tab="tab-mail">✉️ 邮件</a></li>
            <li><a href="#" data-tab="tab-security">🔒 安全</a></li>
            <li><a href="#" data-tab="tab-features">🔧 功能</a></li>
            <li><a href="#" data-tab="tab-contest">🏆 比赛</a></li>
            <li><a href="#" data-tab="tab-other">⚡ 其他</a></li>
        </ul>

        <?php
        // ---------------------------------------------------------------------------
        // TAB: 系统
        // ---------------------------------------------------------------------------
        echo '<div class="tab-content active" id="tab-system">';
        echo '<div class="setting-group">';

        $systems = [
            ['OJ_NAME', 'OJ_NAME', '左上角显示的系统名称'],
            ['OJ_HOME', 'OJ_HOME', '主页目录路径'],
            ['OJ_LANG', 'OJ_LANG', '默认界面语言', 'select', ['cn'=>'简体中文','en'=>'English','th'=>'ภาษาไทย','ko'=>'한국어','fa'=>'فارسی','ug'=>'ئۇيغۇرچە','ru'=>'Русский','he'=>'עברית','mn'=>'Монгол','bo'=>'བོད་སྐད']],
            ['OJ_EXPIRY_DAYS', 'OJ_EXPIRY_DAYS', '手工账户默认过期天数'],
            ['OJ_FRIENDLY_LEVEL', 'OJ_FRIENDLY_LEVEL', '系统友好级别（0-9，越高越傻瓜）', 'select', ['0','1','2','3','4','5','6','7','8','9']],
        ];
        foreach ($systems as $s) {
            $var = $s[0];
            $label = $s[2];
            echo '<div class="row">';
            echo '<div class="label"><code>$' . $var . '</code><span class="label-desc">' . $label . '</span></div>';
            echo '<div class="control">';
            if (isset($s[3]) && $s[3] === 'select') {
                echo '<select name="cfg_' . $var . '">';
                foreach ($s[4] as $vk => $vv) {
                    $sel = (cfg($var) == $vk) ? 'selected' : '';
                    echo '<option value="' . $vk . '" ' . $sel . '>' . $vv . '</option>';
                }
                echo '</select>';
            } else {
                $v = is_numeric(cfg($var)) ? cfg($var) : '"' . cfg($var) . '"';
                $type = is_numeric(cfg($var)) ? 'number' : 'text';
                echo '<input type="' . $type . '" name="cfg_' . $var . '" value="' . cfg($var) . '">';
            }
            echo '</div></div>';
        }

        $bool_systems = [
            ['OJ_REGISTER', '是否允许新用户注册'],
            ['OJ_REG_NEED_CONFIRM', '新注册是否需管理员审核'],
            ['OJ_EMAIL_CONFIRM', '是否启用邮件激活账号'],
        ];
        foreach ($bool_systems as $b) {
            echo '<div class="row">';
            echo '<div class="label"><code>$' . $b[0] . '</code><span class="label-desc">' . $b[1] . '</span></div>';
            echo '<div class="control">';
            $chk = cfg_chk($b[0]) ? 'checked' : '';
            echo '<input type="checkbox" name="cfg_' . $b[0] . '" value="1" ' . $chk . '></div></div>';
        }
        echo '</div></div>';

        // ---------------------------------------------------------------------------
        // TAB: 界面
        // ---------------------------------------------------------------------------
        echo '<div class="tab-content" id="tab-ui">';
        echo '<div class="setting-group">';

        $ui_items = [
            ['OJ_TEMPLATE', 'OJ_TEMPLATE', '使用的模板风格', 'select', ['syzoj'=>'syzoj（推荐）','bs3'=>'bs3','sidebar'=>'sidebar','mdui'=>'mdui','sweet'=>'sweet','bshark'=>'bshark']],
            ['OJ_CSS', 'OJ_CSS', '配色方案 CSS 文件名'],
            ['OJ_LANGMASK', 'OJ_LANGMASK', '语言掩码（十进制整数）'],
            ['OJ_INDEX_NEWS_TITLE', 'OJ_INDEX_NEWS_TITLE', 'syzoj 首页显示的文章标题'],
            ['OJ_BEIAN', 'OJ_BEIAN', '备案号（显示在页面底部）'],
        ];
        foreach ($ui_items as $s) {
            echo '<div class="row">';
            echo '<div class="label"><code>$' . $s[0] . '</code><span class="label-desc">' . $s[2] . '</span></div>';
            echo '<div class="control">';
            if (isset($s[3]) && $s[3] === 'select') {
                echo '<select name="cfg_' . $s[0] . '">';
                foreach ($s[4] as $vk => $vv) {
                    $sel = (cfg($s[0]) == $vk) ? 'selected' : '';
                    echo '<option value="' . $vk . '" ' . $sel . '>' . $vv . '</option>';
                }
                echo '</select>';
            } else {
                echo '<input type="text" name="cfg_' . $s[0] . '" value="' . cfg($s[0]) . '">';
            }
            echo '</div></div>';
        }

        $bool_ui = [
            ['OJ_ACE_EDITOR', '启用有高亮提示的代码输入框'],
            ['OJ_AUTO_SHOW_OFF', '打开题目默认开启编辑器'],
            ['OJ_MATHJAX', '激活 MathJax 数学公式渲染'],
            ['OJ_MENU_NEWS', '顶部菜单显示新闻'],
            ['OJ_MENU_DROPDOWN', '菜单使用下拉样式'],
        ];
        foreach ($bool_ui as $b) {
            echo '<div class="row">';
            echo '<div class="label"><code>$' . $b[0] . '</code><span class="label-desc">' . $b[1] . '</span></div>';
            echo '<div class="control">';
            $chk = cfg_chk($b[0]) ? 'checked' : '';
            echo '<input type="checkbox" name="cfg_' . $b[0] . '" value="1" ' . $chk . '></div></div>';
        }
        echo '</div></div>';

        // ---------------------------------------------------------------------------
        // TAB: 邮件
        // ---------------------------------------------------------------------------
        echo '<div class="tab-content" id="tab-mail">';
        echo '<div class="setting-group">';

        $mail_items = [
            ['SMTP_SERVER', 'SMTP_SERVER', 'SMTP 服务器地址'],
            ['SMTP_PORT', 'SMTP_PORT', 'SMTP 端口（25/80/465/587）'],
            ['SMTP_USER', 'SMTP_USER', 'SMTP 用户名（发件人邮箱）'],
            ['OJ_KEEP_TIME', 'OJ_KEEP_TIME', 'Cookie 有效天数'],
            ['OJ_LOGIN_FAIL_LIMIT', 'OJ_LOGIN_FAIL_LIMIT', '统计窗口内最大登录错误次数（达到即锁定，0=关闭）'],
            ['OJ_LOGIN_FAIL_WINDOW', 'OJ_LOGIN_FAIL_WINDOW', '登录失败统计窗口（分钟）'],
            ['OJ_LOGIN_FAIL_CAPTCHA_AFTER', 'OJ_LOGIN_FAIL_CAPTCHA_AFTER', '同一 IP 连续失败多少次后要求验证码'],
        ];
        foreach ($mail_items as $s) {
            echo '<div class="row">';
            echo '<div class="label"><code>$' . $s[0] . '</code><span class="label-desc">' . $s[2] . '</span></div>';
            echo '<div class="control">';
            $type = is_numeric(cfg($s[0])) ? 'number' : 'text';
            echo '<input type="' . $type . '" name="cfg_' . $s[0] . '" value="' . cfg($s[0]) . '">';
            echo '</div></div>';
        }

        // SMTP_PASS: 仅在 SaaS 关闭时可见可改
        $saas_now = in_array(cfg('OJ_SaaS_ENABLE'), ['true', '1', 'on']);
        if (!$saas_now) {
            echo '<div class="row">';
            echo '<div class="label"><code>$SMTP_PASS</code><span class="label-desc">SMTP 认证密码（建议使用企业邮箱）</span></div>';
            echo '<div class="control">';
            echo '<input type="password" name="cfg_SMTP_PASS" value="' . cfg('SMTP_PASS') . '" autocomplete="new-password">';
            echo '</div></div>';
        } else {
            echo '<div class="row">';
            echo '<div class="label"><code>$SMTP_PASS</code><span class="label-desc">SaaS 模式已开启，此项受保护</span></div>';
            echo '<div class="control"><span class="label-desc" style="color:#999">（受保护，无法通过此页面修改）</span></div>';
            echo '</div>';
        }

        $bool_mail = [
            ['OJ_MAIL', '是否启用站内邮件'],
            ['OJ_VCODE', '注册/登录时显示验证码'],
            ['OJ_LONG_LOGIN', '启用长时间登录信息保留'],
        ];
        foreach ($bool_mail as $b) {
            echo '<div class="row">';
            echo '<div class="label"><code>$' . $b[0] . '</code><span class="label-desc">' . $b[1] . '</span></div>';
            echo '<div class="control">';
            $chk = cfg_chk($b[0]) ? 'checked' : '';
            echo '<input type="checkbox" name="cfg_' . $b[0] . '" value="1" ' . $chk . '></div></div>';
        }
        echo '</div></div>';

        // ---------------------------------------------------------------------------
        // TAB: 安全
        // ---------------------------------------------------------------------------
        echo '<div class="tab-content" id="tab-security">';
        echo '<div class="setting-group">';

        $sec_items = [
            ['OJ_REG_SPEED', 'OJ_REG_SPEED', '每小时同IP最多注册个数（0=不限制）'],
        ];
        foreach ($sec_items as $s) {
            echo '<div class="row">';
            echo '<div class="label"><code>$' . $s[0] . '</code><span class="label-desc">' . $s[2] . '</span></div>';
            echo '<div class="control">';
            echo '<input type="number" name="cfg_' . $s[0] . '" value="' . intval(cfg($s[0])) . '">';
            echo '</div></div>';
        }

        $bool_sec = [
            ['OJ_NEED_LOGIN', '访问需登录（全局）'],
            ['OJ_LIMIT_TO_1_IP', '限制用户同时只能在同一IP登录'],
            ['OJ_LOG_ENABLED', '启用访问日志'],
            ['OJ_LOG_USER_ENABLED', '日志中记录用户ID'],
            ['OJ_LOG_URL_ENABLED', '日志中记录URL'],
            ['OJ_LOG_TRACE_ENABLED', '记录 TRACE 日志'],
            ['OJ_NICK_IMMUTABLE', '昵称不可自行修改<br>（管理员可在用户列表双击修改）'],
        ];
        foreach ($bool_sec as $b) {
            echo '<div class="row">';
            echo '<div class="label"><code>$' . $b[0] . '</code><span class="label-desc">' . $b[1] . '</span></div>';
            echo '<div class="control">';
            $chk = cfg_chk($b[0]) ? 'checked' : '';
            echo '<input type="checkbox" name="cfg_' . $b[0] . '" value="1" ' . $chk . '></div></div>';
        }
        echo '</div></div>';

        // ---------------------------------------------------------------------------
        // TAB: 功能
        // ---------------------------------------------------------------------------
        echo '<div class="tab-content" id="tab-features">';
        echo '<div class="setting-group">';

        $bool_features = [
            ['OJ_SIM', '显示相似度（需配合 judge.conf 开关）'],
            ['OJ_DICT', '显示在线翻译'],
            ['OJ_AUTO_SHARE', '通过的题目可查看他人代码'],
            ['OJ_PRINTER', '启用打印服务'],
            ['OJ_ONLINE', '记录在线情况'],
            ['OJ_INDENT', '自动检测缩进规范'],
            ['OJ_BLOCKLY', '启用 Blockly 可视化编程'],
            ['OJ_TEST_RUN', '提交界面允许测试运行'],
            ['OJ_DOWNLOAD', '允许下载测试数据'],
            ['OJ_SHARE_CODE', '启用代码分享功能'],
            ['OJ_DIV_FILTER', '过滤题面中的 div（修复显示异常）'],
            ['OJ_ENCODE_SUBMIT', '启用 Base64 编码提交（规避 WAF 误拦）'],
            ['OJ_FREE_PRACTICE', '自由练习不受比赛作业用题限制'],
            ['OJ_PUBLIC_STATUS', '公开所有人的判题结果'],
            ['OJ_FANCY_RESULT', 'AC 时显示动画效果'],
            ['OJ_NO_CONTEST_WATCHER', '禁止无权限用户观战私有比赛'],
            ['OJ_CONTEST_TOTAL_100', '比赛按 100 分计分'],
            ['OJ_OLD_FASHIONED', '保留原始版本界面习惯'],
            ['OJ_AINO', '开启 AI 防作弊提示'],
            ['OJ_AI_SOLUTION_AUTO', '队列空闲且没有其他任务时，自动为已有 AC 提交但还没有题解的题目生成 AI 题解，以及为多人未通过的难题生成（待审核，需配置 $OJ_AI_API_URL）'],
            ['OJ_SHOW_DIFF', 'WA 时显示对比说明'],
            ['OJ_SHOW_METAL', '榜单按比例显示奖牌'],
            ['OJ_HIDE_RIGHT_ANSWER', '隐藏选择填空的正确答案'],
        ];
        foreach ($bool_features as $b) {
            echo '<div class="row">';
            echo '<div class="label"><code>$' . $b[0] . '</code><span class="label-desc">' . $b[1] . '</span></div>';
            echo '<div class="control">';
            $chk = cfg_chk($b[0]) ? 'checked' : '';
            echo '<input type="checkbox" name="cfg_' . $b[0] . '" value="1" ' . $chk . '></div></div>';
        }
        echo '</div></div>';

        // ---------------------------------------------------------------------------
        // TAB: 比赛
        // ---------------------------------------------------------------------------
        echo '<div class="tab-content" id="tab-contest">';
        echo '<div class="setting-group">';

        $contest_items = [
            ['OJ_RANK_LOCK_PERCENT', 'OJ_RANK_LOCK_PERCENT', '比赛封榜时间比例（0-1，如0.2=最后20%时间封榜）'],
            ['OJ_RANK_LOCK_DELAY', 'OJ_RANK_LOCK_DELAY', '赛后封榜持续时间（秒）'],
            ['OJ_SUBMIT_COOLDOWN_TIME', 'OJ_SUBMIT_COOLDOWN_TIME', '提交冷却时间（秒）'],
            ['OJ_CONTEST_LIMIT_KEYWORD', 'OJ_CONTEST_LIMIT_KEYWORD', '比赛中个人限时关键词'],
            ['OJ_NOIP_KEYWORD', 'OJ_NOIP_KEYWORD', 'NOIP 模式激活关键词（标题含此词即激活）'],
            ['OJ_RECENT_CONTEST', 'OJ_RECENT_CONTEST', '名校联赛 JSON 地址（留空关闭）'],
            ['OJ_MARK', 'OJ_MARK', '得分显示模式', 'select', ['mark'=>'mark（显示正确得分）','percent'=>'percent（显示错误比率）']],
            ['OJ_MARKDOWN', 'OJ_MARKDOWN', 'Markdown 渲染引擎', 'select', ['marked.js'=>'marked.js','markdown-it'=>'markdown-it']],
        ];
        foreach ($contest_items as $s) {
            echo '<div class="row">';
            echo '<div class="label"><code>$' . $s[0] . '</code><span class="label-desc">' . $s[2] . '</span></div>';
            echo '<div class="control">';
            if (isset($s[3]) && $s[3] === 'select') {
                echo '<select name="cfg_' . $s[0] . '">';
                foreach ($s[4] as $vk => $vv) {
                    $sel = (cfg($s[0]) == $vk) ? 'selected' : '';
                    echo '<option value="' . $vk . '" ' . $sel . '>' . $vv . '</option>';
                }
                echo '</select>';
            } else {
                $type = is_numeric(cfg($s[0])) ? 'number' : 'text';
                echo '<input type="' . $type . '" name="cfg_' . $s[0] . '" value="' . cfg($s[0]) . '">';
            }
            echo '</div></div>';
        }

        $bool_contest = [
            ['OJ_CONTEST_RANK_FIX_HEADER', '比赛排名时固定名单滚动'],
            ['OJ_OI_MODE', '开启 OI 比赛模式（禁用部分功能）'],
            ['OJ_OI_1_SOLUTION_ONLY', 'OI 模式：仅保留最后一次提交'],
            ['OJ_CE_PENALTY', '编译错误是否罚时'],
            ['OJ_APPENDCODE', '代码提交时自动附加模板'],
            ['OJ_OFFLINE_ZIP_CCF_DIRNAME', '导入离线比赛时按 CCF 规则校验目录名'],
            ['OJ_NOIP_HINT', 'NOIP 比赛中显示题目提示'],
            ['OJ_DL_1ST_WA_ONLY', '仅允许下载第一个 WA 的测试数据'],
        ];
        foreach ($bool_contest as $b) {
            echo '<div class="row">';
            echo '<div class="label"><code>$' . $b[0] . '</code><span class="label-desc">' . $b[1] . '</span></div>';
            echo '<div class="control">';
            $chk = cfg_chk($b[0]) ? 'checked' : '';
            echo '<input type="checkbox" name="cfg_' . $b[0] . '" value="1" ' . $chk . '></div></div>';
        }
        echo '</div></div>';

        // ---------------------------------------------------------------------------
        // TAB: 其他
        // ---------------------------------------------------------------------------
        echo '<div class="tab-content" id="tab-other">';
        echo '<div class="setting-group">';

        $other_items = [
            ['OJ_POISON_BOT_COUNT', 'OJ_POISON_BOT_COUNT', '机器人账号毒杀起始 AC 数'],
        ];
        foreach ($other_items as $s) {
            echo '<div class="row">';
            echo '<div class="label"><code>$' . $s[0] . '</code><span class="label-desc">' . $s[2] . '</span></div>';
            echo '<div class="control">';
            echo '<input type="number" name="cfg_' . $s[0] . '" value="' . intval(cfg($s[0])) . '">';
            echo '</div></div>';
        }

        $bool_other = [
            ['OJ_REMOTE_JUDGE', '启用 Remote Judge', 'beta'],
        ];
        foreach ($bool_other as $b) {
            echo '<div class="row">';
            echo '<div class="label"><code>$' . $b[0] . '</code>';
            if (isset($b[2]) && $b[2] === 'beta') echo '<span class="beta-tag">Beta</span>';
            echo '<span class="label-desc">' . $b[1] . '</span></div>';
            echo '<div class="control">';
            $chk = cfg_chk($b[0]) ? 'checked' : '';
            echo '<input type="checkbox" name="cfg_' . $b[0] . '" value="1" ' . $chk . '></div></div>';
        }
        echo '</div></div>';
        ?>

        <div id="cfg-no-result" class="cfg-no-result">没有找到匹配的配置项，请尝试其他关键词或取消“仅看已修改项”。</div>

        <?php require_once ("../include/set_post_key.php"); ?>
        <div class="card tab-footer" style="border-radius:6px; margin-top:0;">
            <button type="submit" class="btn-save">💾 保存设置</button>
        </div>
    </form>
</div>

<script>
$(function() {
    function activateTab(tabId) {
        $('.tab-nav a').removeClass('active');
        $('.tab-nav a[data-tab="' + tabId + '"]').addClass('active');
        $('.tab-content').removeClass('active');
        $('#' + tabId).addClass('active');
    }

    var $rows = $('.tab-content .row').filter(function() {
        return $(this).find('[name^="cfg_"]').length > 0;
    });

    function rowState($row) {
        var state = [];
        $row.find('[name^="cfg_"]').each(function() {
            var el = this;
            state.push([el.name, el.type === 'checkbox' ? (el.checked ? '1' : '0') : el.value]);
        });
        return JSON.stringify(state);
    }

    $rows.each(function() {
        var $row = $(this);
        $row.data('cfgBaseline', rowState($row));
    });

    function isModified($row) {
        return rowState($row) !== $row.data('cfgBaseline');
    }

    function rowSearchText($row) {
        var parts = [$row.text()];
        $row.find('[name^="cfg_"]').each(function() {
            parts.push(this.name);
            if (this.type !== 'checkbox') parts.push(this.value);
        });
        return parts.join(' ').toLowerCase();
    }

    function applyFilter() {
        var q = $.trim(String($('#cfg-search').val() || '')).toLowerCase();
        var onlyMod = $('#cfg-only-modified').is(':checked');
        var filtering = q !== '' || onlyMod;
        var totalShown = 0;
        var modifiedCount = 0;
        var counts = {};

        $('.tab-content').each(function() {
            var tabId = this.id;
            var shown = 0;
            $(this).find('.row').each(function() {
                var $row = $(this);
                if (!$row.find('[name^="cfg_"]').length) return;
                var mod = isModified($row);
                $row.toggleClass('cfg-modified', mod);
                if (mod) modifiedCount++;
                var match = true;
                if (onlyMod && !mod) match = false;
                if (match && q !== '' && rowSearchText($row).indexOf(q) === -1) match = false;
                $row.toggleClass('cfg-hidden', !match);
                if (match) { shown++; totalShown++; }
            });
            counts[tabId] = shown;
        });

        $('.tab-nav a').each(function() {
            var $a = $(this);
            var tabId = $a.data('tab');
            var $badge = $a.find('.tab-count');
            if (!$badge.length) {
                $badge = $('<span class="tab-count"></span>').appendTo($a);
            }
            if (filtering) {
                $badge.text(counts[tabId] || 0).show();
            } else {
                $badge.hide().text('');
            }
        });

        if (filtering) {
            var $active = $('.tab-nav a.active');
            var activeTab = $active.data('tab');
            if (!counts[activeTab]) {
                var $first = $('.tab-nav a').filter(function() {
                    return (counts[$(this).data('tab')] || 0) > 0;
                }).first();
                if ($first.length) {
                    activateTab($first.data('tab'));
                }
            }
        }

        var summary = '';
        if (filtering) {
            summary = '匹配 ' + totalShown + ' 项';
            if (onlyMod) summary += '（已修改 ' + modifiedCount + ' 项）';
        } else if (modifiedCount > 0) {
            summary = '已修改 ' + modifiedCount + ' 项';
        }
        $('#cfg-filter-summary').text(summary);
        $('#cfg-no-result').toggle(totalShown === 0 && filtering);
    }

    $('.tab-nav a').click(function(e) {
        e.preventDefault();
        activateTab($(this).data('tab'));
    });

    $('#cfg-search').on('input', applyFilter);
    $('#cfg-search').on('keydown', function(e) {
        if (e.key === 'Enter' || e.keyCode === 13) {
            e.preventDefault();
        }
    });
    $('#cfg-only-modified').on('change', applyFilter);
    $('#cfg-reset-filter').on('click', function() {
        $('#cfg-search').val('');
        $('#cfg-only-modified').prop('checked', false);
        applyFilter();
    });
    $('#settings-form').on('input change', '[name^="cfg_"]', applyFilter);

    applyFilter();
});
</script>

</body>
</html>
