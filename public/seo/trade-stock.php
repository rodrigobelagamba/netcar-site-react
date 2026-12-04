<?php
require_once __DIR__ . '/landing-stock.php';

/** Same catalog format and monetary limit as vehicleTradePriceCents in the SPA. */
function netcar_trade_price_cents($value)
{
    if (!is_string($value) && !is_int($value) && !is_float($value)) return null;
    if (!preg_match('/^(\d+)(?:\.(\d{1,2}))?$/D', trim((string) $value), $parts)) return null;
    $reais = ltrim($parts[1], '0');
    if (strlen($reais) > 8) return null;
    return ((int) $reais * 100) + (int) str_pad($parts[2] ?? '', 2, '0');
}

function netcar_trade_stock_sample($stock)
{
    $rows = [];
    foreach ($stock as $vehicle) {
        $base = netcar_trade_price_cents($vehicle['valor'] ?? null);
        if ($base === null || $base === 0) continue;
        $price = isset($vehicle['preco_com_troca'])
            ? netcar_trade_price_cents($vehicle['preco_com_troca'])
            : $base;
        if ($price === null) continue;
        $rows[] = [
            'vehicle' => $vehicle,
            'price' => $price === 0 ? $base : $price,
            'name' => trim($vehicle['marca'] . ' ' . $vehicle['modelo']),
        ];
    }
    usort($rows, static function ($a, $b) {
        return ($a['price'] <=> $b['price'])
            ?: strcasecmp(netcar_landing_ascii($a['name']), netcar_landing_ascii($b['name']))
            ?: strnatcmp((string) $a['vehicle']['id'], (string) $b['vehicle']['id']);
    });
    return array_slice($rows, 0, 20);
}

function netcar_render_trade_stock($stock)
{
    echo '<h2>Seminovos para troca</h2>';
    if ($stock === null) {
        echo '<p>Não foi possível consultar os veículos agora. Fale com a equipe para confirmar as opções disponíveis.</p>';
        return;
    }
    $rows = netcar_trade_stock_sample($stock);
    if (!$rows) {
        echo '<p>Nenhum veículo com preço de troca disponível no momento.</p>';
        return;
    }
    echo '<ol>';
    foreach ($rows as $row) {
        $vehicle = $row['vehicle'];
        $url = SEO_SITE_URL . '/veiculo/' . netcar_landing_vehicle_slug($vehicle);
        $label = trim($row['name'] . ' ' . ($vehicle['ano'] ?? ''));
        echo '<li><a href="' . seo_h($url) . '">' . seo_h($label) . '</a>';
        echo ' · Preço na troca: R$ ' . number_format($row['price'] / 100, 2, ',', '.') . '</li>';
    }
    echo '</ol>';
}
