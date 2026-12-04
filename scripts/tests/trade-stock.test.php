<?php
require_once __DIR__ . '/../../public/seo/trade-stock.php';

function trade_fixture($id, $base, $trade = null, $name = 'HATCH')
{
    return ['id' => $id, 'marca' => 'MARCA', 'modelo' => $name, 'ano' => 2022,
        'placa' => 'ABC1D23', 'valor' => $base, 'preco_com_troca' => $trade];
}

function trade_html($stock)
{
    ob_start();
    netcar_render_trade_stock($stock);
    return ob_get_clean();
}

$stock = [
    trade_fixture(50, '100.99', 0),
    trade_fixture(60, '80', '150.50'),
    trade_fixture(40, 190, '99.99', 'MODELO & TESTE'),
    trade_fixture(8, 300, 160),
    trade_fixture(2, 300, 160),
    trade_fixture(10, 300, 160),
    trade_fixture(20, 600),
    trade_fixture(70, 0, 90),
    trade_fixture(80, 70, 'errado'),
    trade_fixture(90, '100000000', 80),
    trade_fixture(100, 10, '0.011'),
];
$rows = netcar_trade_stock_sample($stock);
$ids = array_column(array_column($rows, 'vehicle'), 'id');
if ($ids !== [40, 50, 60, 2, 8, 10, 20]) throw new RuntimeException('Seleção ou desempate incorretos.');
if (array_column($rows, 'price') !== [9999, 10099, 15050, 16000, 16000, 16000, 60000]) {
    throw new RuntimeException('Valor de troca, valor alternativo ou centavos incorretos.');
}
$html = trade_html($stock);
$canonical = SEO_SITE_URL . '/veiculo/' . netcar_landing_vehicle_slug($stock[2]);
if (substr_count($html, '<li>') !== 7 || strpos($html, 'href="' . $canonical . '"') === false
    || strpos($html, 'MODELO &amp; TESTE') === false || strpos($html, 'R$ 150,50') === false) {
    throw new RuntimeException('Preço, limites, referência ou texto do anúncio incorretos.');
}
$largeStock = [];
foreach (range(24, 1) as $id) {
    $largeStock[] = trade_fixture($id, 50000 + $id);
}
$firstPage = netcar_trade_stock_sample($largeStock);
if (array_column(array_column($firstPage, 'vehicle'), 'id') !== range(1, 20)
    || substr_count(trade_html($largeStock), '<li>') !== 20) {
    throw new RuntimeException('O crawler deve exibir os primeiros 20 veículos em ordem de preço.');
}
if (strpos(trade_html(null), 'Não foi possível consultar') === false
    || strpos(trade_html([]), 'Nenhum veículo') === false) {
    throw new RuntimeException('Falha do estoque e seleção vazia precisam de respostas diferentes.');
}
echo "Seleção de troca no crawler validada.\n";
