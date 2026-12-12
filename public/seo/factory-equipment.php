<?php
/** Read only the per-unit decisions. Never send API rows, plates or browser headers. */
function netcarFactoryKeys($body)
{
    if (!is_string($body) || strlen($body) > 49152) return null;
    $input = json_decode($body, false, 4);
    $keys = $input->keys ?? null;
    if (!is_array($keys) || !$keys || count($keys) > 500) return null;
    foreach ($keys as $key) {
        if (!is_string($key) || !preg_match('/^[0-9a-f]{64}$/D', $key)) return null;
    }
    return array_values(array_unique($keys));
}

function netcarFactoryRequest($keys)
{
    if (!function_exists('curl_init')) return null;
    $curl = curl_init('https://www.netcar-rc.com.br/fabrica/php/api/opcionais-site.php');
    if (!$curl) return null;
    $body = '';
    curl_setopt_array($curl, array(
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode(array('keys' => $keys)),
        CURLOPT_HTTPHEADER => array('Content-Type: application/json', 'Accept: application/json'),
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_CONNECTTIMEOUT_MS => 700,
        CURLOPT_TIMEOUT_MS => 1800,
        CURLOPT_WRITEFUNCTION => function ($curl, $chunk) use (&$body) {
            if (strlen($body) + strlen($chunk) > 2097152) return 0;
            $body .= $chunk;
            return strlen($chunk);
        },
    ));
    $ok = curl_exec($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
    if (PHP_VERSION_ID < 80000) curl_close($curl);
    return $ok && $status === 200 ? json_decode($body, false, 8) : null;
}

// Rebuild the response from known fields. Never turn an invalid exclusion into
// an apparent return to automatic mode, or forward internal attribution data.
function netcarFactoryItems($items)
{
    if (!is_array($items) || count($items) > 500) return null;
    $result = array();
    foreach ($items as $item) {
        if (!in_array($item->mode ?? null, array('include', 'exclude'), true)) return null;
        foreach (array('tag', 'descricao') as $name) {
            $text = $item->$name ?? null;
            if (!is_string($text) || trim($text) === '' || strlen($text) > 200
                || preg_match('/[\x00-\x1f\x7f<>]/', $text)) return null;
        }
        $result[] = array('tag' => $item->tag, 'descricao' => $item->descricao, 'mode' => $item->mode);
    }
    return $result;
}

// A single bounded cache for the whole inventory, including negative answers.
// Do not create files per untrusted key or hold a lock during the network call.
function netcarFactoryCachePath()
{
    $dir = rtrim(sys_get_temp_dir(), '/\\') . '/netcar-equipment-' . substr(hash('sha256', __DIR__), 0, 16);
    if (!is_dir($dir)) @mkdir($dir, 0700);
    if (!is_dir($dir) || is_link($dir) || (@fileperms($dir) & 0077)
        || (function_exists('posix_geteuid') && @fileowner($dir) !== posix_geteuid())) return null;
    return $dir . '/v1.json';
}

function netcarFactoryCache($file, $updates = array())
{
    if (!$file || is_link($file)) return array();
    $handle = @fopen($file, 'c+');
    if (!$handle) return array();
    try {
        if (!flock($handle, $updates ? LOCK_EX : LOCK_SH)) return array();
        $contents = json_decode((string) stream_get_contents($handle, 3145728), false, 8);
        $entries = is_object($contents) ? (array) $contents : array();
        if (!$updates) return $entries;
        foreach ($updates as $key => $entry) {
            if (($entries[$key]->at ?? 0) <= $entry->at) $entries[$key] = $entry;
        }
        uasort($entries, function ($a, $b) { return ($b->at ?? 0) <=> ($a->at ?? 0); });
        $json = json_encode(array_slice($entries, 0, 1024, true), JSON_UNESCAPED_UNICODE);
        if (is_string($json) && strlen($json) <= 3145728) {
            rewind($handle);
            if (ftruncate($handle, 0)) fwrite($handle, $json);
        }
        return $entries;
    } finally {
        fclose($handle);
    }
}

/** Null means unavailable. An empty map means automatic for every requested key. */
function netcarFactoryRules($keys, $allowStale = true, $request = 'netcarFactoryRequest', $file = null, $now = null)
{
    $now = $now ?? microtime(true);
    $file = $file ?? netcarFactoryCachePath();
    $cache = netcarFactoryCache($file);
    $refresh = array();
    $rules = array();
    $complete = true;
    foreach ($keys as $key) {
        $entry = $cache[$key] ?? null;
        $age = $now - (is_numeric($entry->at ?? null) ? $entry->at : 0);
        $items = $age >= 0 && $age <= 3600 ? netcarFactoryItems($entry->items ?? null) : null;
        if ($items === null) $complete = false;
        elseif ($items) $rules[$key] = $items;
        if ($items === null || $age >= 15) $refresh[] = $key;
    }
    if (!$refresh) return $rules;
    $fallback = $allowStale && $complete ? $rules : null;
    try {
        $data = $request($refresh);
    } catch (Throwable $error) {
        return $fallback;
    }
    if (($data->version ?? null) !== 1 || !is_object($data->rules ?? null)
        || array_diff_key((array) $data->rules, array_flip($refresh))) return $fallback;
    $updates = array();
    foreach ($refresh as $key) {
        $items = property_exists($data->rules, $key) ? netcarFactoryItems($data->rules->$key) : array();
        if ($items === null) return $fallback;
        if ($items) $rules[$key] = $items;
        else unset($rules[$key]);
        $updates[$key] = (object) array('at' => $now, 'items' => $items);
    }
    netcarFactoryCache($file, $updates);
    return $rules;
}

// A schema-4 build snapshot only covers the original catalog. A pending or
// active override invalidates it until the unit returns to automatic mode.
function netcarFactorySnapshotItems($vehicle, $items, $lookup = 'netcarFactoryRules')
{
    if (!$items) return array();
    $key = netcarEquipmentPhysicalIdentityKey($vehicle);
    return $key && $lookup(array($key), false) === array() ? $items : array();
}
