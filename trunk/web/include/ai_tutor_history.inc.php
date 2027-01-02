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
