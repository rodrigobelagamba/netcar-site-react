<?php
/** Request-time stock for purchase landings. Never use a build as live evidence. */
require_once __DIR__ . '/helpers.php';
require_once dirname(__DIR__) . '/vehicle-images.php';

function netcar_landing_api_base()
{
    $config = dirname(__DIR__) . '/netcar-config.php';
    if (is_readable($config)) require_once $config;
    return rtrim(defined('NETCAR_API_BASE_URL') ? NETCAR_API_BASE_URL : SEO_SITE_URL . '/api/v1', '/');
}

function netcar_landing_request_page($offset, $remainingMs = 5000)
{
    if (!function_exists('curl_init')) return null;
    $base = netcar_landing_api_base();
    $ch = curl_init($base . '/veiculos.php?limit=500&offset=' . (int) $offset);
    curl_setopt_array($ch, array(
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_ENCODING => '',
        CURLOPT_CONNECTTIMEOUT_MS => min(2000, $remainingMs),
        CURLOPT_TIMEOUT_MS => min(5000, $remainingMs),
        CURLOPT_HTTPHEADER => array('Accept: application/json', 'Cache-Control: no-cache'),
    ));
    $body = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    if (PHP_VERSION_ID < 80000) curl_close($ch);
    return array('status' => $status, 'payload' => is_string($body) ? json_decode($body, true) : null);
}

/** The endpoint counts each page, and may cap it below the requested limit. */
function netcar_landing_fetch_stock($requestPage = null)
{
    $requestPage = $requestPage ?: 'netcar_landing_request_page';
    $rows = array();
    $seen = array();
    $offset = 0;
    $deadline = microtime(true) + 8;
    for ($page = 0; $page < 20; $page++) {
        $remainingMs = (int) floor(($deadline - microtime(true)) * 1000);
        if ($remainingMs <= 0) return null;
        try {
            $response = call_user_func($requestPage, $offset, $remainingMs);
        } catch (Throwable $error) {
            return null;
        }
        $status = $response['status'] ?? 0;
        $payload = $response['payload'] ?? null;
        if (!is_array($payload) || !isset($payload['data']) || !is_array($payload['data'])
            || !isset($payload['total_results']) || !is_int($payload['total_results'])
            || $payload['total_results'] !== count($payload['data'])) return null;
        $data = $payload['data'];
        $terminal = count($data) === 0 && (
            ($status === 200 && ($payload['success'] ?? null) === true)
            || ($status === 404 && ($payload['success'] ?? null) === false
                && ($payload['message'] ?? '') === 'Nenhum carro encontrado')
        );
        // An empty/error first page is not proof that the entire stock sold.
        if ($terminal && count($rows) > 0) return $rows;
        if ($status !== 200 || ($payload['success'] ?? null) !== true
            || count($data) === 0 || count($data) > 500) return null;
        foreach ($data as $vehicle) {
            if (!is_array($vehicle)) return null;
            $id = $vehicle['id'] ?? null;
            $price = $vehicle['valor'] ?? null;
            if ((!is_int($id) && !is_string($id)) || !preg_match('/^[1-9][0-9]*$/D', (string) $id)
                || isset($seen[(string) $id]) || !is_string($vehicle['marca'] ?? null)
                || !is_string($vehicle['modelo'] ?? null)
                || (!is_int($price) && !is_float($price) && !is_string($price))
                || !preg_match('/^[0-9]+(?:\.[0-9]+)?$/D', (string) $price)
                || !is_finite((float) $price)) return null;
            $seen[(string) $id] = true;
            $rows[] = $vehicle;
        }
        $offset += count($data);
    }
    return null;
}

function netcar_landing_stock_cache_ttl()
{
    return defined('NETCAR_STOCK_CACHE_TTL') ? max(0, (int) NETCAR_STOCK_CACHE_TTL) : 60;
}

function netcar_landing_stock_cache_file($base = null)
{
    $ttl = netcar_landing_stock_cache_ttl();
    if ($ttl <= 0) return null;
    $base = is_string($base) ? $base : netcar_landing_api_base();
    $host = strtolower((string) parse_url($base, PHP_URL_HOST));
    if ($host === '' || $host === 'localhost' || $host === '127.0.0.1' || $host === '::1') return null;
    return rtrim(sys_get_temp_dir(), '/\\') . '/netcar_live_stock_' . substr(md5($base), 0, 12) . '.json';
}

function netcar_landing_stock_cache_read($file, $ttl)
{
    if (!is_string($file) || !is_readable($file)) return null;
    $mtime = @filemtime($file);
    if ($mtime === false || (time() - (int) $mtime) >= $ttl) return null;
    $raw = @file_get_contents($file);
    if (!is_string($raw) || $raw === '') return null;
    $cached = json_decode($raw, true);
    if (!is_array($cached) || !isset($cached['expires']) || (int) $cached['expires'] <= time()) return null;
    if (!isset($cached['rows']) || !is_array($cached['rows']) || count($cached['rows']) === 0) return null;
    return $cached['rows'];
}

function netcar_landing_stock_cache_write($file, $rows, $ttl)
{
    if (!is_string($file) || !is_array($rows) || count($rows) === 0 || $ttl <= 0) return false;
    $encoded = json_encode(array('expires' => time() + $ttl, 'rows' => $rows), JSON_UNESCAPED_SLASHES);
    if (!is_string($encoded) || $encoded === '') return false;
    $tmp = $file . '.' . getmypid() . '.' . mt_rand(1000, 999999) . '.tmp';
    if (@file_put_contents($tmp, $encoded, LOCK_EX) === false) return false;
    if (!@rename($tmp, $file)) {
        @unlink($tmp);
        return false;
    }
    return true;
}

function netcar_landing_live_stock()
{
    static $loaded = false;
    static $stock = null;
    if (!$loaded) {
        $loaded = true;
        $ttl = netcar_landing_stock_cache_ttl();
        $cacheFile = netcar_landing_stock_cache_file();
        $cached = $cacheFile !== null ? netcar_landing_stock_cache_read($cacheFile, $ttl) : null;
        if (is_array($cached)) {
            $stock = $cached;
            return $stock;
        }
        $stock = netcar_landing_fetch_stock();
        if (is_array($stock) && count($stock) > 0 && $cacheFile !== null) {
            netcar_landing_stock_cache_write($cacheFile, $stock, $ttl);
        }
    }
    return $stock;
}

function netcar_landing_ascii($value)
{
    // iconv transliteration varies with the server locale. Fold Portuguese
    // accents first so filters and canonical model slugs match the JS client.
    $value = strtr((string) $value, array('á'=>'a','à'=>'a','â'=>'a','ã'=>'a','ä'=>'a','Á'=>'A','À'=>'A','Â'=>'A','Ã'=>'A','Ä'=>'A','é'=>'e','è'=>'e','ê'=>'e','ë'=>'e','É'=>'E','È'=>'E','Ê'=>'E','Ë'=>'E','í'=>'i','ì'=>'i','î'=>'i','ï'=>'i','Í'=>'I','Ì'=>'I','Î'=>'I','Ï'=>'I','ó'=>'o','ò'=>'o','ô'=>'o','õ'=>'o','ö'=>'o','Ó'=>'O','Ò'=>'O','Ô'=>'O','Õ'=>'O','Ö'=>'O','ú'=>'u','ù'=>'u','û'=>'u','ü'=>'u','Ú'=>'U','Ù'=>'U','Û'=>'U','Ü'=>'U','ç'=>'c','Ç'=>'C','ñ'=>'n','Ñ'=>'N'));
    $ascii = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $value);
    return $ascii === false ? $value : $ascii;
}

function netcar_landing_normalized($value)
{
    return trim(preg_replace('/[^A-Z0-9]+/', ' ', strtoupper(netcar_landing_ascii($value))));
}

function netcar_landing_vehicle_slug($vehicle)
{
    $vehicle['marca'] = netcar_landing_ascii($vehicle['marca'] ?? '');
    $vehicle['modelo'] = netcar_landing_ascii($vehicle['modelo'] ?? '');
    return seo_generate_vehicle_slug($vehicle);
}

/** Keep the model-family boundary and aliases aligned with landingModelMatch.mjs. */
function netcar_landing_model_canonical($value)
{
    $model = netcar_landing_normalized($value);
    $model = preg_replace('/^H\s*R\s*V(?=\s|$)/', 'HRV', $model);
    $model = preg_replace('/^W\s*R\s*V(?=\s|$)/', 'WRV', $model);
    $model = preg_replace('/^T\s*CROSS(?=\s|$)/', 'T CROSS', $model);
    $model = preg_replace('/^TIGGO\s*5\s*X(?=\s|$)/', 'TIGGO 5X', $model);
    $model = preg_replace('/^TIGGO\s*8(?=\s|$)/', 'TIGGO 8', $model);
    return preg_replace('/^KWID E\s*TECH(?=\s|$)/', 'KWID E TECH', $model);
}

function netcar_landing_model_matches($value, $filter, $brand = '')
{
    $model = netcar_landing_normalized($value);
    $brandPrefix = netcar_landing_normalized($brand);
    if ($brandPrefix !== '' && strpos($model, $brandPrefix . ' ') === 0) {
        $model = substr($model, strlen($brandPrefix) + 1);
    }
    $model = netcar_landing_model_canonical($model);
    $prefix = netcar_landing_model_canonical($filter);
    // Keep the electric E-Tech out of the combustion Kwid family selection.
    if ($prefix === 'KWID' && preg_match('/^KWID E TECH(?: |$)/', $model)) {
        return false;
    }
    // Keep Corolla Cross separate even when the source category is wrong.
    if ($prefix === 'COROLLA' && preg_match('/^COROLLA CROSS(?: |$)/', $model)) {
        return false;
    }
    if ($prefix === 'CORSA SEDAN' && preg_match('/\bCLASSIC\b/', $model)) {
        return false;
    }
    return $prefix !== '' && ($model === $prefix || strpos($model, $prefix . ' ') === 0);
}

function netcar_landing_matches($vehicle, $filters)
{
    if ((float) ($vehicle['valor'] ?? 0) <= 0) return false;
    foreach (array('marca', 'combustivel', 'cor') as $field) {
        if (!empty($filters[$field]) && netcar_landing_normalized($vehicle[$field] ?? '') !== netcar_landing_normalized($filters[$field])) return false;
    }
    if (!empty($filters['cambio'])) {
        $cambio = netcar_landing_normalized($vehicle['cambio'] ?? '');
        $wanted = netcar_landing_normalized($filters['cambio']);
        if (in_array($wanted, array('AUTOMATICO', 'AUTOMATICA'), true) ? !preg_match('/AUTOMATIC|CVT/', $cambio) : $cambio !== $wanted) return false;
    }
    if (!empty($filters['modelo']) && !netcar_landing_model_matches($vehicle['modelo'] ?? $vehicle['name'] ?? '', $filters['modelo'], $vehicle['marca'] ?? '')) return false;
    $model = netcar_landing_normalized($vehicle['modelo'] ?? '');
    $category = netcar_landing_normalized($vehicle['categoria'] ?? '');
    if (preg_match('/\b(RENEGADE|KICKS)\b/', $model)) $category = 'SUV';
    if (netcar_landing_normalized($vehicle['marca'] ?? '') === 'HONDA' && preg_match('/^CITY\b/', $model) && !preg_match('/\bHATCH\b/', $model)) $category = 'SEDAN';
    if (!empty($filters['categoria']) && $category !== netcar_landing_normalized($filters['categoria'])) return false;
    if (isset($filters['precoMin']) && (float) $vehicle['valor'] < (float) $filters['precoMin']) return false;
    if (isset($filters['precoMax']) && (float) $vehicle['valor'] > (float) $filters['precoMax']) return false;
    if (isset($filters['anoMin']) && (int) ($vehicle['ano'] ?? 0) < (int) $filters['anoMin']) return false;
    if (isset($filters['anoMax']) && (int) ($vehicle['ano'] ?? 0) > (int) $filters['anoMax']) return false;
    return true;
}

function netcar_stock_price_compare($a, $b)
{
    return (float) $a['valor'] <=> (float) $b['valor'] ?: strnatcasecmp((string) $a['id'], (string) $b['id']);
}

function netcar_gallery_first_landing($landing)
{
    return in_array($landing['slug'] ?? '', array('automaticos-ate-80-mil', 'carros-ate-80-mil'), true);
}

function netcar_has_stock_gallery($vehicle)
{
    $vehicle = netcarSanitizeVehicleImages($vehicle);
    $images = $vehicle['imagens_site'] ?? array();
    if ((string) ($images['tem_fotos'] ?? $vehicle['have_galery'] ?? '') !== '1'
        || !is_array($images['galeria'] ?? null)) return false;
    foreach ($images['galeria'] as $photo) {
        $path = netcarNormalizeImagePath($photo);
        if ($path !== null && !preg_match('#(?:^|/)(?:imagens/banner/|images/semcapa\.)#i', $path)) return true;
    }
    return false;
}

function netcar_gallery_price_compare($a, $b)
{
    return netcar_has_stock_gallery($b) <=> netcar_has_stock_gallery($a)
        ?: netcar_stock_price_compare($a, $b);
}

function netcar_landing_by_price($landing)
{
    return in_array($landing['type'] ?? '', array('faixa', 'categoria', 'combustivel'), true);
}

function netcar_price_selection_url($filters)
{
    $params = array();
    foreach (array('categoria', 'cambio', 'combustivel', 'precoMin', 'precoMax') as $field) {
        if (isset($filters[$field]) && $filters[$field] !== '') $params[$field] = $filters[$field];
    }
    $params['ordem'] = 'preco-asc';
    $params['disponiveis'] = '1';
    return SEO_SITE_URL . '/seminovos?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986);
}

/** Aceita parâmetros convencionais e as strings JSON usadas pelo TanStack Router. */
function netcar_catalog_price_request($requestUri)
{
    parse_str((string) parse_url($requestUri, PHP_URL_QUERY), $raw);
    $query = array();
    foreach ($raw as $key => $value) {
        if (!is_string($value)) continue;
        if (strlen($value) >= 2 && $value[0] === '"') {
            $decoded = json_decode($value, true);
            if (is_string($decoded)) $value = $decoded;
        }
        if ($value !== '') $query[$key] = $value;
    }
    if (($query['ordem'] ?? '') !== 'preco-asc') return null;
    $filters = array_intersect_key($query, array_flip(array('categoria', 'cambio', 'combustivel', 'marca', 'modelo', 'cor')));
    foreach (array('precoMin', 'precoMax', 'anoMin', 'anoMax') as $key) {
        if (isset($query[$key]) && is_numeric($query[$key])) $filters[$key] = (float) $query[$key];
    }
    return array('type' => 'faixa', 'filters' => $filters);
}

function netcar_landing_selection($stock, $landing)
{
    $rows = array_values(array_filter($stock, function ($vehicle) use ($landing) {
        return netcar_landing_matches($vehicle, $landing['filters'] ?? array());
    }));
    $priceOrder = netcar_gallery_first_landing($landing) ? 'netcar_gallery_price_compare' : 'netcar_stock_price_compare';
    usort($rows, netcar_landing_by_price($landing) ? $priceOrder : function ($a, $b) {
        return strnatcasecmp(netcar_landing_normalized($a['modelo']), netcar_landing_normalized($b['modelo']))
            ?: strnatcasecmp(netcar_landing_normalized($a['marca']), netcar_landing_normalized($b['marca']));
    });
    return $rows;
}

function netcar_landing_paragraphs($landing, $rows)
{
    $fallback = $landing['paragraphs'] ?? array();
    if (!$rows || empty($landing['paragraphTemplates'])) return $fallback;
    $prices = array_column($rows, 'valor');
    $years = array_map(function ($vehicle) { return $vehicle['ano'] ?? null; }, $rows);
    $completeYears = count(array_filter($years, function ($value) { return is_numeric($value) && is_finite((float) $value) && (float) $value > 0; })) === count($rows);
    $values = array(
        '{{minPrice}}' => 'R$ ' . number_format(round(min($prices)), 0, ',', '.'),
        '{{maxPrice}}' => 'R$ ' . number_format(round(max($prices)), 0, ',', '.'),
        '{{prices}}' => min($prices) == max($prices) ? 'R$ ' . number_format(round(min($prices)), 0, ',', '.') : 'R$ ' . number_format(round(min($prices)), 0, ',', '.') . ' a R$ ' . number_format(round(max($prices)), 0, ',', '.'),
        '{{minYear}}' => $completeYears ? (string) min($years) : null, '{{maxYear}}' => $completeYears ? (string) max($years) : null,
        '{{years}}' => $completeYears ? (min($years) == max($years) ? (string) min($years) : min($years) . ' a ' . max($years)) : null,
        '{{count}}' => (string) count($rows),
    );
    $complete = true;
    $paragraphs = array_map(function ($text) use ($values, &$complete) {
        return preg_replace_callback('/\{\{[^{}]+\}\}/', function ($match) use ($values, &$complete) {
            if (!isset($values[$match[0]])) { $complete = false; return ''; }
            return $values[$match[0]];
        }, $text);
    }, $landing['paragraphTemplates']);
    return $complete ? $paragraphs : $fallback;
}

function netcar_landing_faq($landing, $rows)
{
    $faq = $landing['faq'] ?? array();
    if (!$rows && isset($faq[0]) && in_array($landing['type'] ?? '', array('marca', 'categoria', 'combustivel'), true)) $faq[0]['a'] = 'Consulte o estoque atualizado nesta página ou fale com a equipe para confirmar a disponibilidade.';
    return $faq;
}

function netcar_landing_bootstrap_vehicle($vehicle)
{
    // Match the current gallery before the compact bootstrap drops it.
    $vehicle = netcarRestoreVerifiedCover($vehicle);
    // Project only public presentation fields; never embed supplier/admin data.
    $result = array();
    foreach (array('marca', 'modelo', 'cor', 'motor', 'combustivel', 'cambio', 'potencia', 'placa', 'categoria', 'valor_formatado', 'preco_com_troca_formatado', 'pdf', 'pdf_url') as $key) {
        if (isset($vehicle[$key]) && is_scalar($vehicle[$key])) $result[$key] = (string) $vehicle[$key];
    }
    $result['id'] = (string) $vehicle['id'];
    $result['name'] = trim($vehicle['marca'] . ' ' . $vehicle['modelo']);
    $result['slug'] = netcar_landing_vehicle_slug($vehicle);
    foreach (array('valor' => 'price', 'ano' => 'year', 'ano_fabricacao' => 'anoFabricacao', 'km' => 'km', 'preco_com_troca' => 'preco_com_troca', 'portas' => 'portas', 'lugares' => 'lugares', 'destaque' => 'destaque', 'promocao' => 'promocao') as $source => $target) {
        if (isset($vehicle[$source]) && is_numeric($vehicle[$source])) $result[$target] = (float) $vehicle[$source];
    }
    $thumbs = $vehicle['imagens']['thumb'] ?? array();
    $thumb = netcarNormalizeImagePath(is_array($thumbs) ? ($thumbs[0] ?? null) : null);
    $result['images'] = $thumb === null ? array() : array($thumb);
    $result['imagens_site'] = array();
    foreach (array('capa', 'capa_thumb', 'capa_opengraph') as $key) {
        if (isset($vehicle['imagens_site'][$key])) {
            $result['imagens_site'][$key] = netcarNormalizeImagePath($vehicle['imagens_site'][$key]) ?? '';
        }
    }
    if (isset($vehicle['imagens_site']['tem_fotos']) && is_scalar($vehicle['imagens_site']['tem_fotos'])) {
        $result['imagens_site']['tem_fotos'] = $vehicle['imagens_site']['tem_fotos'];
    }
    $result['imagens_site']['galeria'] = array();
    $result['opcionais'] = array();
    $result['diferenciais'] = array();
    foreach (is_array($vehicle['diferenciais'] ?? null) ? $vehicle['diferenciais'] : array() as $item) {
        if (is_array($item) && in_array($item['tag'] ?? '', array('garantia_fabrica', 'unico_dono'), true)) {
            $result['diferenciais'][] = array('tag' => $item['tag'], 'descricao' => is_string($item['descricao'] ?? null) ? $item['descricao'] : '');
        }
    }
    // Preserve the same raw warranty gate as the JS API adapter, hashing identity.
    $warranty = array('diferenciais' => array());
    foreach (array('id', 'marca', 'modelo', 'motor', 'cambio') as $key) {
        if (is_string($vehicle[$key] ?? null)) $warranty[$key] = $vehicle[$key];
    }
    foreach (array('ano' => 'year', 'ano_fabricacao' => 'anoFabricacao', 'km' => 'km', 'valor' => 'price') as $source => $target) {
        if (is_int($vehicle[$source] ?? null) || is_float($vehicle[$source] ?? null)) $warranty[$target] = $vehicle[$source];
    }
    $vin = strtoupper(trim(is_string($vehicle['chassi'] ?? null) ? $vehicle['chassi'] : ''));
    $plate = strtoupper(trim(is_string($vehicle['placa'] ?? null) ? $vehicle['placa'] : ''));
    if (preg_match('/^[A-HJ-NPR-Z0-9]{17}$/D', $vin)) $warranty['unitKey'] = 'vin-sha256:' . hash('sha256', $vin);
    elseif ((!isset($vehicle['chassi']) || (is_string($vehicle['chassi']) && trim($vehicle['chassi']) === '')) && preg_match('/^(?:[A-Z]{3}-?[0-9]{4}|[A-Z]{3}[0-9][A-Z][0-9]{2})$/D', $plate)) $warranty['unitKey'] = 'plate-sha256:' . hash('sha256', str_replace('-', '', $plate));
    foreach ($result['diferenciais'] as $item) {
        if ($item['tag'] === 'garantia_fabrica') $warranty['diferenciais'][] = array('tag' => 'garantia_fabrica', 'descricao' => '');
    }
    $warranty['observedAt'] = (int) floor(microtime(true) * 1000);
    $result['factoryWarrantyVehicle'] = $warranty;
    return netcarSanitizeVehicleImages($result);
}

function netcar_landing_bootstrap()
{
    $stock = netcar_landing_live_stock();
    if ($stock === null) return null;
    $available = array_values(array_filter($stock, function ($vehicle) { return (float) $vehicle['valor'] > 0; }));
    return array('generatedAt' => gmdate('c'), 'scope' => 'available', 'vehicles' => array_map('netcar_landing_bootstrap_vehicle', $available));
}

/** Render the supplied catalog cover even when it is the official preparation banner. */
function netcar_stock_card_image_html($vehicle, $name, $photo = null)
{
    $candidate = netcarNormalizeImagePath($photo);
    if ($candidate === null) {
        $vehicle = netcarSanitizeVehicleImages($vehicle);
        foreach (array($vehicle['imagens_site']['capa_thumb'] ?? null, $vehicle['imagens_site']['capa'] ?? null, $vehicle['imagens']['thumb'][0] ?? null) as $source) {
            $candidate = netcarNormalizeImagePath($source);
            if ($candidate !== null) break;
        }
    }
    $pending = $candidate === null || (string) ($vehicle['imagens_site']['tem_fotos'] ?? '') === '0';
    return '<img src="' . seo_h($candidate ?? '/images/semcapa.webp') . '" alt="'
        . seo_h($pending ? 'Fotos em preparação — ' . $name : $name) . '" loading="lazy" />';
}

function netcar_landing_html($source, $landing, $stock)
{
    $rows = netcar_landing_selection($stock, $landing);
    $canonical = SEO_SITE_URL . '/comprar-' . $landing['slug'];
    $byPrice = netcar_landing_by_price($landing);
    $cards = '<h2>Veículos desta seleção</h2>';
    if ($rows && netcar_gallery_first_landing($landing)) {
        $prefix = count($rows) > 12 ? 'Mostrando 12 de ' . count($rows) . ' veículos. ' : '';
        $cards .= '<p>' . $prefix . 'Carros com fotos primeiro, em ordem de preço.</p>';
    } elseif ($byPrice && count($rows) > 12) $cards .= '<p>Mostrando 12 de ' . count($rows) . ' veículos, do menor para o maior preço.</p>';
    $list = array();
    if (!$rows) $cards .= '<p>Nenhum veículo anunciado nesta seleção no momento.</p><p>Veja outras opções do estoque ou fale com a equipe sobre o carro e a faixa de preço que procura.</p>';
    else $cards .= '<div class="blog-cars">';
    foreach (array_slice($rows, 0, 12) as $index => $vehicle) {
        $url = SEO_SITE_URL . '/veiculo/' . netcar_landing_vehicle_slug($vehicle);
        $name = trim($vehicle['marca'] . ' ' . $vehicle['modelo'] . ' ' . ($vehicle['ano'] ?? ''));
        $cards .= '<a class="blog-car" href="' . seo_h($url) . '">'
            . netcar_stock_card_image_html($vehicle, $name)
            . '<span class="blog-car__info"><b>' . seo_h($name) . '</b><small>'
            . seo_h(($vehicle['ano'] ?? '') . ' · ' . number_format((float) ($vehicle['km'] ?? 0), 0, ',', '.') . ' km · ' . ($vehicle['cambio'] ?? ''))
            . '</small><strong>R$ ' . number_format((float) $vehicle['valor'], 0, ',', '.') . '</strong></span></a>';
        $list[] = array('@type' => 'ListItem', 'position' => $index + 1, 'url' => $url, 'name' => $name);
    }
    if ($rows) $cards .= '</div>';
    $fullUrl = $byPrice ? netcar_price_selection_url($landing['filters']) : SEO_SITE_URL . '/seminovos';
    $cards .= '<p><a href="' . seo_h($fullUrl) . '">' . ($byPrice ? 'Ver todos desta seleção' : 'Ver todo o estoque') . '</a></p>';
    $paragraphs = implode('', array_map(function ($text) { return '<p>' . seo_h($text) . '</p>'; }, netcar_landing_paragraphs($landing, $rows)));
    $faq = netcar_landing_faq($landing, $rows);
    $faqHtml = implode('', array_map(function ($item) {
        $answer = preg_replace('/possibilidade de troco/i', '<a href="' . SEO_SITE_URL . '/troca-com-troco">$0</a>', seo_h($item['a']), 1);
        return '<h3>' . seo_h($item['q']) . '</h3><p>' . $answer . '</p>';
    }, $faq));
    foreach (array('stock' => $cards, 'paragraphs' => $paragraphs, 'faq' => $faqHtml) as $key => $replacement) {
        $count = 0;
        $source = preg_replace_callback('#<!--netcar:landing-' . $key . ':start-->.*?<!--netcar:landing-' . $key . ':end-->#s', function () use ($replacement) { return $replacement; }, $source, 1, $count);
        if ($count !== 1) return null;
    }
    $schemas = array(
        'collection' => array('@context' => 'https://schema.org', '@type' => 'CollectionPage', '@id' => $canonical . '#webpage', 'url' => $canonical, 'name' => $landing['h1'], 'description' => $landing['description'], 'inLanguage' => 'pt-BR', 'mainEntity' => array('@type' => 'ItemList', 'numberOfItems' => count($rows), 'itemListElement' => $list)),
        'faq' => array('@context' => 'https://schema.org', '@type' => 'FAQPage', 'mainEntity' => array_map(function ($item) { return array('@type' => 'Question', 'name' => $item['q'], 'acceptedAnswer' => array('@type' => 'Answer', 'text' => $item['a'])); }, $faq)),
    );
    foreach ($schemas as $key => $schema) {
        $count = 0;
        $source = preg_replace_callback('#<script\b(?=[^>]*\bdata-netcar-landing-' . $key . ')[^>]*>.*?</script>#s', function () use ($key, $schema) { return '<script type="application/ld+json" data-netcar-landing-' . $key . '>' . json_encode($schema, JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) . '</script>'; }, $source, 1, $count);
        if ($count !== 1) return null;
    }
    return $source;
}
