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
        $out .= "源代码：\n" . ai_tutor_truncate($code, 1800) . "\n";
        if (trim($err) !== '') {
            $out .= "报错/评测信息：\n" . ai_tutor_truncate($err, 600) . "\n";
        }
        return $out;
    }
}

if (!function_exists('ai_tutor_reference_context')) {
    // 读取该题已审核通过的题解和已有的 AC 提交代码，作为 AI 助教的参考材料。
    // 必须明确标注为“参考材料”，与当前学生本人的最近一次提交区分开，避免 AI 混淆。
    function ai_tutor_reference_context($pid) {
        $pid = intval($pid);
        if ($pid <= 0) return '';

        $solutions = pdo_query(
            "SELECT `id`, `title`, `content` FROM `problem_solution`
             WHERE `problem_id`=? AND `status`=1
             ORDER BY `update_time` DESC, `id` DESC LIMIT 2",
            $pid
        );
        $ac_rows = pdo_query(
            "SELECT s.solution_id, s.language, sc.source AS source
             FROM `solution` s
             LEFT JOIN `source_code_user` sc ON sc.solution_id=s.solution_id
             WHERE (s.problem_id=? OR s.problem_id=?) AND s.result=4
             ORDER BY s.solution_id ASC LIMIT 1",
            $pid, -$pid
        );

        $sol_blocks = array();
        if (is_array($solutions)) {
            $idx = 0;
            foreach ($solutions as $row) {
                $content = isset($row['content']) ? trim((string)$row['content']) : '';
                if ($content === '') continue;
                $idx++;
                $title = isset($row['title']) ? trim((string)$row['title']) : '';
                if ($title === '') $title = '题解 #' . intval($row['id']);
                $sol_blocks[] = $idx . '. 标题：' . $title . "\n" . ai_tutor_truncate($content, 700);
                if ($idx >= 2) break;
            }
        }

        $ac_block = '';
        if (is_array($ac_rows) && isset($ac_rows[0])) {
            $ac = $ac_rows[0];
            $ac_sid = intval(isset($ac['solution_id']) ? $ac['solution_id'] : 0);
            $ac_lang = intval(isset($ac['language']) ? $ac['language'] : 0);
            $ac_code = isset($ac['source']) ? (string)$ac['source'] : '';
            if (trim($ac_code) === '' && $ac_sid > 0) {
                $sc = pdo_query("SELECT `source` FROM `source_code` WHERE `solution_id`=? LIMIT 1", $ac_sid);
                if (!empty($sc) && isset($sc[0]['source'])) $ac_code = (string)$sc[0]['source'];
            }
            if (trim($ac_code) !== '') {
                $ac_block = "【参考：已有 AC 代码】（提交 #{$ac_sid}，语言编号 {$ac_lang}；仅作参考，不是学生本人的提交）\n```\n"
                    . ai_tutor_truncate($ac_code, 1400) . "\n```";
            }
        }

        if (empty($sol_blocks) && $ac_block === '') return '';

        $out = "【参考材料（非学生本人提交）】\n"
            . "以下内容是站点为本题准备的参考资料，仅用于帮助你核对思路与实现；它们不是学生本人的代码或提交，"
            . "请勿当作学生的作答来分析，也不要向学生原样给出完整可提交代码。\n";
        if (!empty($sol_blocks)) {
            $out .= "【参考：已审核题解】\n" . implode("\n\n", $sol_blocks) . "\n";
        }
        if ($ac_block !== '') {
            $out .= $ac_block . "\n";
        }
        return $out;
    }
}

if (!function_exists('ai_tutor_sanitize_history')) {
    // 清洗前端提交的多轮对话历史：只保留 user/assistant 角色，限制条数、单条与总长度。
    function ai_tutor_sanitize_history($raw, $max_items = 4, $max_chars = 600, $max_total = 2000) {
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

if (!function_exists('ai_tutor_response_answer')) {
    // 从 openai_task_queue.response_body 中提取可展示的回答文本（兼容 OpenAI 格式与纯文本）。
    function ai_tutor_response_answer($response_body) {
        $response_body = (string)$response_body;
        if (trim($response_body) === '') return '';
        $decoded = json_decode($response_body);
        if (is_object($decoded) && isset($decoded->choices[0]->message->content)) {
            $answer = (string)$decoded->choices[0]->message->content;
        } else {
            $answer = $response_body;
        }
        return trim($answer) === '' ? '' : $answer;
    }
}

if (!function_exists('ai_tutor_issue_ask_token')) {
    // 生成一次性提问令牌并存入当前会话（支持多标签页，最多保留 16 个待用令牌）。
    // AI 助教提交、尤其是缓存答案复用必须携带有效令牌，防止直接脚本刷接口套取他人答案。
    function ai_tutor_issue_ask_token() {
        global $skpre;
        $token = function_exists('random_bytes')
            ? bin2hex(random_bytes(16))
            : md5(uniqid((string)mt_rand(), true));
        $key = $skpre . '_ai_tutor_tokens';
        if (!isset($_SESSION[$key]) || !is_array($_SESSION[$key])) {
            $_SESSION[$key] = array();
        }
        $_SESSION[$key][] = $token;
        if (count($_SESSION[$key]) > 16) {
            $_SESSION[$key] = array_slice($_SESSION[$key], -16);
        }
        return $token;
    }
}

if (!function_exists('ai_tutor_consume_ask_token')) {
    // 校验并作废一次性提问令牌：无论匹配到哪一个都立即从会话中移除。
    function ai_tutor_consume_ask_token($token) {
        global $skpre;
        $token = (string)$token;
        if ($token === '') return false;
        $key = $skpre . '_ai_tutor_tokens';
        if (!isset($_SESSION[$key]) || !is_array($_SESSION[$key])) return false;
        $found = false;
        $rest = array();
        foreach ($_SESSION[$key] as $t) {
            if (!$found && is_string($t) && (function_exists('hash_equals') ? hash_equals($t, $token) : $t === $token)) {
                $found = true;
                continue;
            }
            $rest[] = $t;
        }
        if ($found) {
            $_SESSION[$key] = array_values($rest);
        }
        return $found;
    }
}

if (!function_exists('ai_tutor_find_cached_answer')) {
    // 在 openai_task_queue 中查找已完成的、问题完全相同的 AI 助教任务，直接复用其答案。
    // 匹配规则：任务类型 ai_tutor.php、status=2、同一题目（problem_id）；
    // 排除 system 提示词后，历史消息与当前 user prompt（包含题目/提交上下文与学生问题）
    // 必须逐条完全一致，避免把不同题目或不同代码上下文下的回答错误套用。
    // 返回 array('id'=>任务id, 'answer'=>回答文本) 或 null。
    function ai_tutor_find_cached_answer($pid, $prompt_user, $history = array()) {
        $pid = intval($pid);
        $prompt_user = (string)$prompt_user;
        if ($prompt_user === '') return null;

        $expected = array();
        if (is_array($history)) {
            foreach ($history as $m) {
                if (!is_array($m)) continue;
                $role = isset($m['role']) ? (string)$m['role'] : '';
                $content = isset($m['content']) ? (string)$m['content'] : '';
                if ($role === '' || $content === '') continue;
                $expected[] = array('role' => $role, 'content' => $content);
            }
        }
        $expected[] = array('role' => 'user', 'content' => $prompt_user);

        // 先用最终 user prompt 的 JSON 编码片段做 SQL 预筛选（同一编码参数与入队时一致）
        $encoded = json_encode($prompt_user);
        if ($encoded === false || strlen($encoded) < 3) return null;
        $needle = substr($encoded, 1, -1);
        $needle = str_replace(array('\\', '%', '_'), array('\\\\', '\\%', '\\_'), $needle);
        $like = '%' . $needle . '%';

        $rows = pdo_query(
            "SELECT id, request_body, response_body
             FROM openai_task_queue
             WHERE task_type='ai_tutor.php' AND status=2 AND problem_id=?
               AND response_body IS NOT NULL AND response_body<>''
               AND request_body LIKE ?
             ORDER BY id DESC LIMIT 200",
            $pid, $like
        );
        if (empty($rows) || !is_array($rows)) return null;

        foreach ($rows as $row) {
            $req = json_decode((string)$row['request_body'], true);
            if (!is_array($req) || empty($req['messages']) || !is_array($req['messages'])) continue;

            $msgs = array();
            foreach ($req['messages'] as $m) {
                if (!is_array($m)) { $msgs = array(); break; }
                $role = isset($m['role']) ? (string)$m['role'] : '';
                if ($role === 'system') continue;
                $content = isset($m['content']) ? (string)$m['content'] : '';
                $msgs[] = array('role' => $role, 'content' => $content);
            }
            if (count($msgs) !== count($expected)) continue;

            $same = true;
            for ($i = 0, $n = count($expected); $i < $n; $i++) {
                if ($msgs[$i]['role'] !== $expected[$i]['role']
                    || $msgs[$i]['content'] !== $expected[$i]['content']) {
                    $same = false;
                    break;
                }
            }
            if (!$same) continue;

            $answer = ai_tutor_response_answer($row['response_body']);
            if ($answer === '') continue;
            return array('id' => intval($row['id']), 'answer' => $answer);
        }
        return null;
    }
}

if (!function_exists('ai_tutor_estimate_tokens')) {
    // 粗略估算文本 token 数：CJK/全角字符约 1 token/字，其余字符约 4 字符/token。
    function ai_tutor_estimate_tokens($text) {
        $text = (string)$text;
        $len = function_exists('mb_strlen') ? mb_strlen($text, 'UTF-8') : strlen($text);
        if ($len <= 0) return 0;
        $cjk = preg_match_all('/[\x{2E80}-\x{9FFF}\x{AC00}-\x{D7AF}\x{F900}-\x{FAFF}\x{FE30}-\x{FE4F}\x{FF00}-\x{FFEF}]/u', $text);
        if ($cjk === false) $cjk = 0;
        $others = max(0, $len - $cjk);
        return (int)($cjk + ceil($others / 4));
    }
}

if (!function_exists('ai_tutor_estimate_seconds_from_messages')) {
    // 根据发送给 AI 的 messages 估算 token 数，按 60 token/s 折算预计回复秒数（至少 1 秒）。
    function ai_tutor_estimate_seconds_from_messages($messages, $tokens_per_second = 60) {
        $tokens = 0;
        if (is_array($messages)) {
            foreach ($messages as $m) {
                if (is_array($m) && isset($m['content'])) {
                    $tokens += ai_tutor_estimate_tokens($m['content']);
                }
            }
        }
        $tokens_per_second = $tokens_per_second > 0 ? $tokens_per_second : 60;
        return max(1, (int)ceil($tokens / $tokens_per_second));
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
