<?php
// Test-only echo endpoint used by the unit harness (copied into webroot/__e2e at runtime).
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
echo json_encode(array(
    'method' => isset($_SERVER['REQUEST_METHOD']) ? $_SERVER['REQUEST_METHOD'] : '',
    'query' => $_GET,
    'post' => $_POST,
    'cookie' => $_COOKIE,
), JSON_UNESCAPED_UNICODE);
