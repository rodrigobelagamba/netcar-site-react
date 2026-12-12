<?php
require __DIR__ . '/../../public/seo/showcase-stock.php';

$checks = 0;
function check_showcase($condition, $message) {
    global $checks;
    $checks++;
    if (!$condition) throw new RuntimeException($message);
}
function showcase_vehicle($id, $model, $price, $photo = true) {
    return array('id' => (string) $id, 'marca' => 'VOLKSWAGEN', 'modelo' => $model,
        'valor' => $price, 'ano' => 2026, 'km' => 15000, 'cambio' => 'AUTOMATICO',
        'imagens_site' => array('tem_fotos' => $photo ? 1 : 0,
            'capa_thumb' => $photo ? './imagens/fixture ' . $id . '.png' : null));
}
function showcase_marker($config, $stale = 'STALE-20018-156900') {
    return '<!--netcar:showcase:' . base64_encode(json_encode($config)) . ':start-->' . $stale . '<!--netcar:showcase:end-->';
}
function showcase_schema($html) {
    preg_match_all('#<script\b[^>]*type="application/ld\+json"[^>]*>(.*?)</script>#s', $html, $matches);
    foreach ($matches[1] as $raw) {
        $schema = json_decode($raw, true);
        if (($schema['@type'] ?? null) === 'ItemList') return $schema;
    }
    return null;
}
$canonical = SEO_SITE_URL . '/vender-carro-campo-bom';
$head = '<!doctype html><html><head><title>Campo Bom</title><link rel="canonical" href="' . $canonical . '"><script type="application/ld+json">{"@type":"WebPage","name":"EDITORIAL-SCHEMA"}</script></head><body><p>EDITORIAL-PRESERVED</p>';
$config = array('version' => 1, 'mode' => 'selection', 'heading' => 'Carros para troca', 'limit' => 8, 'order' => 'api', 'ctaHref' => SEO_SITE_URL . '/seminovos', 'ctaLabel' => 'Ver estoque');
$template = $head . showcase_marker($config) . '</body></html>';
$old = showcase_vehicle(20018, 'NIVUS GTS', 156900);
$remaining = showcase_vehicle(20019, 'TERA', 129900);
$initial = netcar_showcase_html($template, array($old, $remaining), $canonical);
check_showcase(is_string($initial) && strpos($initial, '156.900') !== false, 'initial current inventory is rendered');
check_showcase(strpos($initial, 'STALE-') === false, 'build-time offers are replaced');
check_showcase(strpos($initial, 'EDITORIAL-PRESERVED') !== false && strpos($initial, 'EDITORIAL-SCHEMA') !== false, 'editorial body and unrelated schema preserved');
check_showcase(strpos($initial, '<link rel="canonical" href="' . $canonical . '">') !== false, 'canonical preserved');
$added = showcase_vehicle(20020, 'T CROSS', 139900);
$changed = $remaining;
$changed['valor'] = 127900;
$changed['km'] = 8800;
$changed['modelo'] = 'TERA HIGH';
$changed['imagens_site']['capa_thumb'] = './imagens/updated photo.png';
$next = netcar_showcase_html($template, array($changed, $added), $canonical);
check_showcase(strpos($next, '20018') === false && strpos($next, '156.900') === false, 'absent ID and its old price disappear without rebuilding');
check_showcase(strpos($next, '20020') !== false && strpos($next, '139.900') !== false, 'new vehicle enters the showcase without rebuilding');
check_showcase(strpos($next, '127.900') !== false && strpos($next, '129.900') === false && strpos($next, 'TERA HIGH') !== false, 'current price and model replace initial data');
check_showcase(strpos($next, '8.800') !== false && strpos($next, '15.000') !== false, 'current mileage shown for each unit');
check_showcase(strpos($next, '/imagens/updated%20photo.png') !== false, 'changed media is canonical and encoded');
check_showcase(stripos($next, 'vendido') === false, 'missing source ID is not described as sold');
$schema = showcase_schema($next);
check_showcase(is_array($schema) && $schema['numberOfItems'] === 2 && count($schema['itemListElement']) === 2, 'schema describes exactly the current visible selection');
foreach ($schema['itemListElement'] as $item) check_showcase(strpos($next, 'href="' . $item['url'] . '"') !== false, 'each schema URL has a visible offer');
$noPrice = showcase_vehicle(20021, 'POLO', 0);
$noPhoto = showcase_vehicle(20022, 'GOLF', 100000, false);
$filteredConfig = array_replace($config, array('photosOnly' => true, 'match' => array('field' => 'cambio', 'pattern' => 'AUTOMATICO')));
$manual = showcase_vehicle(20023, 'FOX', 50000);
$manual['cambio'] = 'MANUAL';
$selected = netcar_showcase_selection(array($noPrice, $noPhoto, $manual, $added), $filteredConfig);
check_showcase(array_column($selected, 'id') === array('20020'), 'current field filter, availability and real-photo requirement apply together');
$accented = $added;
$accented['cambio'] = 'Automático';
check_showcase(count(netcar_showcase_selection(array($accented), $filteredConfig)) === 1, 'Portuguese accents do not exclude automatic transmission');
$diff = $added;
$diff['diferenciais'] = array(array('tag' => 'unico_dono', 'descricao' => 'Único dono'));
$differentialConfig = array_replace($config, array('match' => array('field' => 'diferenciais', 'pattern' => 'unico_dono|garantia_fabrica')));
check_showcase(array_column(netcar_showcase_selection(array($manual, $diff), $differentialConfig), 'id') === array('20020'), 'content tag filter reads current differential tags');
$limited = netcar_showcase_html($head . showcase_marker(array_replace($config, array('limit' => 1))) . '</body></html>', array($remaining, $added), $canonical);
check_showcase(showcase_schema($limited)['numberOfItems'] === 1, 'schema count uses displayed limit');
$editorialConfig = array('version' => 1, 'mode' => 'ids', 'ids' => array('20018', '20019'), 'limit' => 8);
$editorial = netcar_showcase_html($head . showcase_marker($editorialConfig) . '</body></html>', array($changed, $added), $canonical);
check_showcase(strpos($editorial, '20019') !== false && strpos($editorial, '127.900') !== false, 'article exact-ID card uses live fields');
check_showcase(strpos($editorial, '20018') === false && strpos($editorial, '20020') === false, 'article removes missing citation without substituting unrelated unit');
$reactivated = netcar_showcase_html($head . showcase_marker($editorialConfig) . '</body></html>', array($old, $changed), $canonical);
check_showcase(strpos($reactivated, '20018') !== false, 'returned exact-ID vehicle reappears');
function selection_vehicle($id, $price, $extra = array()) {
    return array_merge(showcase_vehicle($id, 'MODELO', $price), array('categoria' => 'SUV'), $extra);
}
$priceInventory = array(
    selection_vehicle(22, 90000, array('cambio' => 'CVT')),
    selection_vehicle(7, 90000, array('cambio' => 'AUTOMÁTICO')),
    selection_vehicle(41, 100000, array('cambio' => 'CVT')),
    selection_vehicle(31, 100000.01),
    selection_vehicle(1, 80000, array('cambio' => 'MANUAL')),
    selection_vehicle(2, 0, array('cambio' => 'CVT')),
);
$stockUrl = netcar_price_selection_url(array('categoria' => 'SUV', 'cambio' => 'AUTOMATICO', 'precoMax' => 100000));
$routerUrl = '/seminovos?categoria=SUV&cambio=AUTOMATICO&precoMax=%22100000%22&ordem=preco-asc&disponiveis=%221%22';
foreach (array($stockUrl, $routerUrl) as $requestUri) {
    $filters = netcar_catalog_price_request($requestUri);
    check_showcase($filters['filters'] === array('categoria' => 'SUV', 'cambio' => 'AUTOMATICO', 'precoMax' => 100000.0), 'ordinary and TanStack URLs preserve the same intersection');
    check_showcase(array_column(netcar_landing_selection($priceInventory, $filters), 'id') === array('7', '22', '41'), 'destination honors availability, automatic/CVT, ceiling, cents, and numeric ID tie-break');
}
check_showcase(netcar_landing_matches($priceInventory[0], array('cambio' => 'CVT')) && !netcar_landing_matches($priceInventory[1], array('cambio' => 'CVT')), 'explicit CVT search stays specific');
check_showcase(netcar_catalog_price_request('/seminovos') === null, 'general stock keeps existing behavior');

$automaticPrices = array_replace($config, array('limit' => 2, 'order' => 'price', 'match' => array('field' => 'cambio', 'pattern' => 'automatic|cvt')));
$cvtWithoutPhotos = showcase_vehicle(10, 'AUTO CVT', 42000, false);
$cvtWithoutPhotos['cambio'] = 'CVT';
$tie = showcase_vehicle(7, 'AUTOMÁTICO', 42000);
$manualCheap = showcase_vehicle(2, 'MANUAL', 18000);
$manualCheap['cambio'] = 'MANUAL';
$lowest = netcar_showcase_selection(array($manualCheap, $old, $cvtWithoutPhotos, $tie, $noPrice), $automaticPrices, $automaticCount);
check_showcase($automaticCount === 3 && strpos(netcar_showcase_fragment($lowest, $automaticPrices, $automaticCount), 'Mostrando 2 de 3 veículos') !== false, 'price preview discloses its full eligible count before the cap');
check_showcase(array_column($lowest, 'id') === array('7', '10'), 'automatic preview sorts before slicing, accepts CVT without photos, excludes manual and sold, and breaks price ties by numeric ID');

$pending = showcase_vehicle(70, 'CARRO AGUARDANDO FOTOS', 30000, false);
$pending['imagens_site'] = array('tem_fotos' => 0, 'capa' => './imagens/banner/preparacao.png');
$missing = $pending;
$missing['id'] = '71';
unset($missing['imagens_site']['capa'], $missing['imagens']);
$pendingHtml = netcar_showcase_fragment(array($pending, $missing), $automaticPrices);
check_showcase(strpos($pendingHtml, 'src="/imagens/banner/preparacao.png"') !== false, 'an explicit preparation banner remains visible');
check_showcase(strpos($pendingHtml, 'src="/images/semcapa.webp"') !== false, 'missing cover renders the official local artwork');
check_showcase(substr_count($pendingHtml, 'alt="Fotos em preparação') === 2, 'pending art is not described as an actual vehicle photo');

$priceGroups = array(
    array('ate-60-mil', 'Carros até R$ 60 mil', array('precoMax' => 60000)),
    array('automaticos', 'Automáticos e CVT', array('cambio' => 'Automatico')),
    array('suv', 'SUVs', array('categoria' => 'SUV')),
);
$galleryFixture = array($pending, showcase_vehicle(72, 'Capa', 35000), showcase_vehicle(73, 'Carro A', 60000), showcase_vehicle(74, 'Carro B', 48000));
$galleryFixture[0]['imagens_site']['galeria'] = array('/imagens/placeholder.jpg');
$galleryFixture[1]['imagens_site']['galeria'] = array('/imagens/banner/pendente.png', '/images/semcapa.webp');
$galleryFixture[2]['imagens_site']['galeria'] = array('./imagens/unidade-a.jpg');
$galleryFixture[3]['imagens_site']['galeria'] = array('./imagens/unidade-b.jpg');
foreach (array('carros-ate-80-mil', 'automaticos-ate-80-mil', 'carros-ate-100-mil') as $slug) {
    $selection = netcar_landing_selection($galleryFixture, array('type' => 'faixa', 'slug' => $slug));
    $expected = $slug === 'carros-ate-100-mil' ? array('70', '72', '74', '73') : array('74', '73', '70', '72');
    check_showcase(array_column($selection, 'id') === $expected, 'gallery priority limited to selected landings: ' . $slug);
}
$preview = netcar_showcase_selection($galleryFixture, array('version' => 1, 'mode' => 'price-group',
    'groupId' => 'ate-60-mil', 'filters' => array('precoMax' => 60000), 'limit' => 3), $previewCount);
check_showcase($previewCount === 4 && array_column($preview, 'id') === array('74', '73', '70'),
    'Porto Alegre prefers real galleries before limiting results and can fill remaining slots with pending units');
$groupTemplate = $head;
foreach ($priceGroups as list($groupId, $heading, $filters)) {
    $groupTemplate .= showcase_marker(array('version' => 1, 'mode' => 'price-group',
        'groupId' => $groupId, 'heading' => $heading, 'filters' => $filters, 'limit' => 3,
        'ctaLabel' => 'Ver todos', 'ctaHref' => netcar_price_selection_url($filters)));
}
$groupTemplate .= '</body></html>';
$groupStock = array();
foreach (array(
    array(12, 45000, 'SUV', 'MANUAL'), array(2, 45000, 'HATCH', 'CVT'),
    array(31, 60000, 'SUV', 'AUTOMÁTICO'), array(30, 61000, 'HATCH', 'CVT'),
    array(32, 62000, 'SEDAN', 'AUTOMÁTICO'), array(33, 70000, 'SUV', 'CVT'),
    array(40, 72000, 'SUV', 'MANUAL'), array(41, 77000, 'SUV', 'MANUAL'),
    array(45, 93000, 'SUV', 'MANUAL'), array(1, 0, 'SUV', 'CVT'),
) as list($id, $price, $category, $transmission)) {
    $car = showcase_vehicle($id, 'Modelo ' . $id, $price);
    $car['categoria'] = $category;
    $car['cambio'] = $transmission;
    $groupStock[] = $car;
}
$portoCanonical = SEO_SITE_URL . '/seminovos-porto-alegre';
$porto = netcar_showcase_html($groupTemplate, $groupStock, $portoCanonical);
preg_match_all('/data-stock-vehicle="(\d+)"/', $porto, $matches);
check_showcase($matches[1] === array('2', '12', '31', '30', '32', '33', '40', '41', '45'),
    'regional groups include the exact price ceiling and CVT, break ties by ID and prefer unseen units');
check_showcase(showcase_schema($porto)['numberOfItems'] === 9, 'schema contains all nine distinct units');
foreach ($priceGroups as list($id, $title, $filters)) {
    check_showcase(strpos($porto, 'id="estoque-' . $id . '"') !== false
        && strpos($porto, 'href="' . seo_h(netcar_price_selection_url($filters)) . '"') !== false,
        'group headings and links preserve the catalog selection');
}
$thin = netcar_showcase_html($groupTemplate, array($groupStock[0], $groupStock[1], $groupStock[3]), $portoCanonical);
preg_match_all('/data-stock-vehicle="(\d+)"/', $thin, $matches);
check_showcase($matches[1] === array('2', '12', '2', '30', '12'),
    'when few units qualify, groups reuse only the needed entries and retain price order');
check_showcase(showcase_schema($thin)['numberOfItems'] === 3, 'schema counts repeated units once');

$empty = netcar_showcase_html($template, array($noPrice), $canonical);
check_showcase(is_string($empty) && strpos($empty, 'STALE-') === false && strpos($empty, 'class="blog-car"') === false, 'confirmed zero active units clear old offer cards');
check_showcase(showcase_schema($empty)['numberOfItems'] === 0, 'empty current selection has zero schema offers');
check_showcase(stripos($empty, 'vendido') === false, 'empty selection does not invent a sale');
$malicious = showcase_vehicle(20024, '</script><script>alert(1)</script> & "x"', 100000);
$escaped = netcar_showcase_html($template, array($malicious), $canonical);
check_showcase(strpos($escaped, '<script>alert(1)') === false && strpos($escaped, '&lt;/script&gt;') !== false && is_array(showcase_schema($escaped)), 'source fields are escaped in HTML and JSON-LD');
check_showcase(netcar_showcase_html($head . '<!--netcar:showcase:!!!:start-->old<!--netcar:showcase:end--></body></html>', array($old), $canonical) === null, 'malformed marker fails closed');
check_showcase(netcar_showcase_html($head . showcase_marker(array('version' => 99, 'mode' => 'selection')) . '</body></html>', array($old), $canonical) === null, 'unknown manifest version fails closed');
check_showcase(netcar_showcase_html($head . '<!--netcar:showcase:' . base64_encode(json_encode($config)) . ':start-->old</body></html>', array($old), $canonical) === null, 'unterminated fragment fails closed');
$coverTemplate = $head . '<meta property="og:image" content="https://example.com/old.jpg"><script type="application/ld+json" data-netcar-blog-post>{"@type":"BlogPosting","headline":"Editorial title","image":["https://example.com/old.jpg"]}</script><!--netcar:blog-cover:start--><img src="https://example.com/old.jpg"><!--netcar:blog-cover:end-->' . showcase_marker($editorialConfig) . '</body></html>';
$cover = netcar_showcase_html($coverTemplate, array($changed), SEO_SITE_URL . '/blog/fixture');
check_showcase(strpos($cover, 'old.jpg') === false && substr_count($cover, 'updated%20photo.png') >= 3, 'article cover, social image and BlogPosting image follow current visible vehicle');
check_showcase(strpos($cover, 'Editorial title') !== false, 'blog headline is preserved when updating cover');
$neutralCover = netcar_showcase_html($coverTemplate, array($added), SEO_SITE_URL . '/blog/fixture');
check_showcase(strpos($neutralCover, 'old.jpg') === false && strpos($neutralCover, '/images/loja1.jpg') !== false, 'article with no cited active vehicle uses neutral cover');
check_showcase(netcar_showcase_selection(array($added), array_replace($config, array('match' => array('field' => 'cambio', 'pattern' => '[')))) === null, 'invalid source filter fails closed');
check_showcase(netcar_showcase_selection(array($added), array_replace($config, array('limit' => 501))) === null, 'invalid selection limit fails closed');
echo 'Showcase live stock PHP: ' . $checks . " checks passed\n";
