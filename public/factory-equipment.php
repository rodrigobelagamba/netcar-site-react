<?php
ini_set('display_errors', '0');

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    http_response_code(405);
} elseif (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
    http_response_code(415);
} elseif (!is_readable(__DIR__ . '/seo/factory-equipment.php')) {
    http_response_code(503);
} else {
    require_once __DIR__ . '/seo/factory-equipment.php';
    $keys = netcarFactoryKeys(file_get_contents('php://input', false, null, 0, 49153));
    if (!$keys) {
        http_response_code(400);
    } else {
        $rules = netcarFactoryRules($keys);
        if ($rules !== null) {
            echo json_encode(array('version' => 1, 'rules' => (object) $rules), JSON_UNESCAPED_UNICODE);
            exit;
        }
        http_response_code(503);
    }
}
echo '{"error":"unavailable"}';
