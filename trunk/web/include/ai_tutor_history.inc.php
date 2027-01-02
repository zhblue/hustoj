<?php
// AI 助教历史记录辅助函数：从 openai_task_queue 的 ai_tutor.php 任务中提取问题与回答
if (!function_exists('ai_tutor_history_extract_question')) {
    function ai_tutor_history_extract_question($request_body) {
        $data = json_decode((string)$request_body, true);
        if (!is_array($data) || !isset($data['messages']) || !is_array($data['messages'])) return '';
        $question = '';
        for ($i = count($data['messages']) - 1; $i >= 0; $i--) {
            $m = $data['messages'][$i];
            if (isset($m['role']) && $m['role'] === 'user' && isset($m['content'])) {
                $question = (string)$m['content'];
                break;
            }
        }
        $marker = '【学生当前问题】';
        $pos = strpos($question, $marker);
        if ($pos !== false) {
            $question = substr($question, $pos + strlen($marker));
        }
        $tail = "\n\n请用循序渐进的提示";
        $tpos = strpos($question, $tail);
        if ($tpos !== false) {
            $question = substr($question, 0, $tpos);
        }
        $question = trim($question);
        if (function_exists('mb_strlen') && mb_strlen($question, 'UTF-8') > 1000) {
            $question = mb_substr($question, 0, 1000, 'UTF-8') . '…';
        }
        return $question;
    }
}

if (!function_exists('ai_tutor_history_extract_answer')) {
    function ai_tutor_history_extract_answer($response_body) {
        $data = json_decode((string)$response_body, true);
        if (is_array($data) && isset($data['choices'][0]['message']['content'])) {
            return (string)$data['choices'][0]['message']['content'];
        }
        return '';
    }
}

if (!function_exists('ai_tutor_history_status')) {
    function ai_tutor_history_status($row) {
        $st = isset($row['status']) ? intval($row['status']) : 0;
        if ($st === 2) return array('label' => '已完成', 'class' => 'label-success');
        if ($st === 3) return array('label' => '失败', 'class' => 'label-danger');
        if ($st === 1) return array('label' => '生成中', 'class' => 'label-info');
        return array('label' => '排队中', 'class' => 'label-warning');
    }
}

if (!function_exists('ai_tutor_history_hot')) {
    // 扫描最近 $scan_limit 条 AI 助教任务并聚合高频问题；数据版本（任务数+最大ID）不变时复用临时缓存
    function ai_tutor_history_hot($scan_limit = 3000) {
        $scan_limit = max(1, intval($scan_limit));
        $cache_ttl = 300;
        $db_name = isset($GLOBALS['DB_NAME']) ? (string)$GLOBALS['DB_NAME'] : '';
        $cache_file = rtrim(sys_get_temp_dir(), "/\\") . DIRECTORY_SEPARATOR . 'hustoj_ai_hot_' . md5(__DIR__ . '|' . $db_name) . '.json';

        $ver = '';
        $ver_rows = pdo_query("SELECT COUNT(1) AS cnt, COALESCE(MAX(id),0) AS max_id FROM openai_task_queue WHERE task_type='ai_tutor.php'");
        if (!empty($ver_rows) && isset($ver_rows[0]['cnt'])) {
            $ver = intval($ver_rows[0]['max_id']) . ':' . intval($ver_rows[0]['cnt']);
        }
        if (is_file($cache_file) && (time() - @filemtime($cache_file)) < $cache_ttl) {
            $cached = @file_get_contents($cache_file);
            if ($cached !== false) {
                $data = json_decode($cached, true);
                if (is_array($data) && isset($data['version']) && $data['version'] === $ver && isset($data['rows']) && is_array($data['rows'])) {
                    return array(
                        'scanned' => isset($data['scanned']) ? intval($data['scanned']) : 0,
                        'distinct' => isset($data['distinct']) ? intval($data['distinct']) : 0,
                        'repeated' => isset($data['repeated']) ? intval($data['repeated']) : 0,
                        'rows' => $data['rows'],
                    );
                }
            }
        }

        $recent = pdo_query(
            "SELECT id,user_id,problem_id,create_date,request_body
             FROM openai_task_queue
             WHERE task_type='ai_tutor.php' AND request_body IS NOT NULL AND request_body<>''
             ORDER BY id DESC LIMIT $scan_limit"
        );
        $hot_map = array();
        $scanned = 0;
        if (is_array($recent)) {
            foreach ($recent as $r) {
                $scanned++;
                $q = ai_tutor_history_extract_question(isset($r['request_body']) ? $r['request_body'] : '');
                $q = trim(preg_replace('/\s+/u', ' ', $q));
                if ($q === '') continue;
                $key = mb_strtolower($q, 'UTF-8');
                if (!isset($hot_map[$key])) {
                    $hot_map[$key] = array(
                        'question' => $q,
                        'count' => 0,
                        'users' => array(),
                        'problems' => array(),
                        'first_time' => (string)(isset($r['create_date']) ? $r['create_date'] : ''),
                        'last_time' => (string)(isset($r['create_date']) ? $r['create_date'] : ''),
                    );
                }
                $hot_map[$key]['count']++;
                if (isset($r['user_id']) && $r['user_id'] !== '') $hot_map[$key]['users'][(string)$r['user_id']] = true;
                $hp = isset($r['problem_id']) ? intval($r['problem_id']) : 0;
                if ($hp > 0) $hot_map[$key]['problems'][$hp] = true;
                $ct = (string)(isset($r['create_date']) ? $r['create_date'] : '');
                if ($ct !== '' && ($hot_map[$key]['first_time'] === '' || strcmp($ct, $hot_map[$key]['first_time']) < 0)) {
                    $hot_map[$key]['first_time'] = $ct;
                }
                if ($ct !== '' && strcmp($ct, $hot_map[$key]['last_time']) > 0) {
                    $hot_map[$key]['last_time'] = $ct;
                }
            }
        }
        $hot_list = array();
        foreach ($hot_map as $item) {
            $item['user_count'] = count($item['users']);
            $item['problem_ids'] = array_keys($item['problems']);
            sort($item['problem_ids']);
            $hot_list[] = $item;
        }
        usort($hot_list, function ($a, $b) {
            if ($a['count'] !== $b['count']) return $b['count'] <=> $a['count'];
            return strcmp($b['last_time'], $a['last_time']);
        });
        $hot_repeated = 0;
        foreach ($hot_list as $h) {
            if ($h['count'] >= 2) $hot_repeated++;
        }
        $rows = array();
        foreach (array_slice($hot_list, 0, 50) as $h) {
            $rows[] = array(
                'question' => $h['question'],
                'count' => $h['count'],
                'user_count' => $h['user_count'],
                'problem_ids' => $h['problem_ids'],
                'last_time' => $h['last_time'],
            );
        }
        $result = array(
            'scanned' => $scanned,
            'distinct' => count($hot_list),
            'repeated' => $hot_repeated,
            'rows' => $rows,
        );
        @file_put_contents($cache_file, json_encode(array('version' => $ver) + $result, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
        return $result;
    }
}
