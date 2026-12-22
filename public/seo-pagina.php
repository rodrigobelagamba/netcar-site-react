<?php
/**
 * HTML com conteúdo real para crawlers/bots nas rotas principais da SPA.
 * Usuários normais continuam no React (index.html).
 */

require_once __DIR__ . '/seo/helpers.php';
require_once __DIR__ . '/seo/landing-stock.php';

header('Vary: User-Agent');

function netcar_render_demand_links($limit = null)
{
    $file = __DIR__ . '/seo/landings.json';
    $items = is_readable($file)
        ? json_decode((string) @file_get_contents($file), true)
        : array();
    echo '<ul>';
    echo '<li><a href="' . SEO_SITE_URL . '/comparar">Comparar carros seminovos lado a lado</a></li>';
    echo '<li><a href="' . SEO_SITE_URL . '/seminovos-automaticos">Seminovos automáticos</a></li>';
    $rendered = 0;
    if (is_array($items)) {
        $typeOrder = array('modelo' => 0, 'faixa' => 1, 'combustivel' => 2, 'categoria' => 3, 'marca' => 4);
        usort($items, function ($left, $right) use ($typeOrder) {
            $leftType = isset($left['type']) ? (string) $left['type'] : '';
            $rightType = isset($right['type']) ? (string) $right['type'] : '';
            $leftOrder = isset($typeOrder[$leftType]) ? $typeOrder[$leftType] : 99;
            $rightOrder = isset($typeOrder[$rightType]) ? $typeOrder[$rightType] : 99;
            if ($leftOrder !== $rightOrder) return $leftOrder <=> $rightOrder;
            $leftPriority = empty($left['footerPriority']) ? 1 : 0;
            $rightPriority = empty($right['footerPriority']) ? 1 : 0;
            if ($leftPriority !== $rightPriority) return $leftPriority <=> $rightPriority;
            return strcmp((string) ($left['name'] ?? ''), (string) ($right['name'] ?? ''));
        });
        foreach ($items as $landing) {
            if (
                ($limit !== null && $rendered >= $limit) ||
                empty($landing['indexable']) ||
                empty($landing['slug']) ||
                empty($landing['name'])
            ) {
                continue;
            }
            echo '<li><a href="' . SEO_SITE_URL . '/comprar-'
                . rawurlencode((string) $landing['slug']) . '">'
                . htmlspecialchars((string) $landing['name'], ENT_QUOTES, 'UTF-8')
                . '</a></li>';
            $rendered++;
        }
    }
    echo '</ul>';
}

function netcar_seminovos_has_filters()
{
    $requestUri = isset($_SERVER['REQUEST_URI']) ? $_SERVER['REQUEST_URI'] : '';
    $query = (string) parse_url($requestUri, PHP_URL_QUERY);
    $filterKeys = array(
        'busca', 'marca', 'modelo', 'precoMin', 'precoMax', 'anoMin', 'anoMax',
        'cambio', 'combustivel', 'cor', 'categoria', 'ordem', 'disponiveis',
    );
    foreach (explode('&', $query) as $pair) {
        $parts = explode('=', $pair, 2);
        $name = urldecode($parts[0]);
        $baseName = explode('[', $name, 2)[0];
        if (!in_array($baseName, $filterKeys, true)) {
            continue;
        }
        if ($baseName !== $name || (isset($parts[1]) && urldecode($parts[1]) !== '')) {
            return true;
        }
    }
    return false;
}

$page = seo_resolve_page();
if ($page === null) {
    header('Location: /');
    exit;
}

$priceSelection = $page === 'seminovos' ? netcar_catalog_price_request($_SERVER['REQUEST_URI'] ?? '') : null;
$catalogUnavailable = false;
if ($priceSelection !== null) {
    header('Cache-Control: no-store');
    $catalogStock = netcar_landing_live_stock();
    $catalogUnavailable = !is_array($catalogStock);
    $vehicles = $catalogUnavailable ? array() : netcar_landing_selection($catalogStock, $priceSelection);
} else {
    $vehicles = in_array($page, ['home', 'seminovos'], true) ? seo_fetch_available_vehicles() : [];
}

switch ($page) {
    case 'home':
        $title = 'Seminovos e revenda de carros em Esteio, RS | Netcar';
        $description = 'Carros seminovos na Grande Porto Alegre com estoque nas 2 lojas da Netcar em Esteio/RS. Fotos, preços, garantia, financiamento e pós-venda Nethelp.';
        $canonical = SEO_SITE_URL . '/';
        seo_render_head($title, $description, $canonical);
        echo '<h1>Seminovos e revenda de carros em Esteio/RS com Garantia</h1>';
        echo '<p class="intro">A Netcar Multimarcas é revenda de carros seminovos vistoriados em Esteio e na Região Metropolitana de Porto Alegre desde 1997. ';
        echo 'Duas lojas na Av. Presidente Vargas (740 e 1106), em Esteio/RS, financiamento facilitado, Fábrica de Valor e pós-venda Nethelp.</p>';
        echo '<h2>Destaques do estoque</h2>';
        seo_render_vehicle_list($vehicles, 12);
        echo '<p><a href="' . SEO_SITE_URL . '/seminovos">Ver todos os seminovos disponíveis</a></p>';
        echo '<h2>Encontre por modelo, perfil ou orçamento</h2>';
        netcar_render_demand_links(14);
        echo '<p>Avaliamos seu usado na troca, inclusive com <a href="' . SEO_SITE_URL . '/troca-com-troco">possibilidade de troco</a>.</p>';
        echo '<h2>Guias para decidir com segurança</h2>';
        echo '<ul>';
        echo '<li><a href="' . SEO_SITE_URL . '/como-selecionamos-nossos-carros">Como selecionamos nossos carros</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/carro-de-locadora-vale-a-pena">Carro de locadora vale a pena?</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/localiza-seminovos-vale-a-pena">Localiza Seminovos em Porto Alegre e Canoas: compare antes</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/movida-seminovos-vale-a-pena">Movida Seminovos em Porto Alegre e Canoas: compare antes</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/unidas-seminovos-vale-a-pena">Unidas Seminovos em Porto Alegre e Canoas: compare antes</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/carro-de-leilao-vale-a-pena">Carro de leilão vale a pena?</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/carro-de-enchente-como-identificar-rs">Carro de enchente no RS: como identificar</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/indice-seminovos-rs">Panorama de seminovos na Grande Porto Alegre</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/financiamento">Financiamento de seminovos na Grande Porto Alegre</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/blog/trocar-carro-financiado">Trocar carro financiado por outro: como funciona</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/blog/hatch-ou-sedan-qual-escolher">Carro hatch ou sedan: diferenças e qual escolher</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/blog/documentacao-compra-seminovo-rs">Transferência de veículo e ATPV-e no RS: documentos</a></li>';
        echo '</ul>';
        $pinnedBlogSlugs = ['trocar-carro-financiado', 'hatch-ou-sedan-qual-escolher', 'documentacao-compra-seminovo-rs'];
        $homeBlogFile = __DIR__ . '/seo/blog-index.json';
        $homePosts = is_readable($homeBlogFile) ? json_decode((string) file_get_contents($homeBlogFile), true) : [];
        if (is_array($homePosts) && count($homePosts) > 0) {
            echo '<h2>Artigos do blog</h2><ul>';
            $shownPosts = 0;
            foreach ($homePosts as $post) {
                if ($shownPosts >= 6) break;
                if (!is_array($post) || empty($post['title']) || !preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D', (string) ($post['slug'] ?? ''))) {
                    continue;
                }
                if (in_array($post['slug'], $pinnedBlogSlugs, true)) {
                    continue;
                }
                echo '<li><a href="' . SEO_SITE_URL . '/blog/' . rawurlencode($post['slug']) . '">' . seo_h($post['title']) . '</a></li>';
                $shownPosts++;
            }
            echo '</ul><p><a href="' . SEO_SITE_URL . '/blog">Ver todos os artigos do blog</a></p>';
        }
        echo '<h2>Atendimento regional</h2>';
        echo '<p>Consulte estoque e pré-avaliação antes de viajar. As lojas físicas ficam somente na Av. Presidente Vargas, em Esteio.</p>';
        echo '<p><a href="' . SEO_SITE_URL . '/regioes-atendidas">Ver regiões atendidas</a></p>';
        echo '<ul>';
        echo '<li><a href="' . SEO_SITE_URL . '/seminovos-canoas">Seminovos para Canoas</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/seminovos-sapucaia-do-sul">Seminovos para Sapucaia do Sul</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/seminovos-nova-santa-rita">Seminovos para Nova Santa Rita</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/seminovos-sao-leopoldo">Seminovos para São Leopoldo</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/seminovos-novo-hamburgo">Seminovos para Novo Hamburgo</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/seminovos-cachoeirinha">Seminovos para Cachoeirinha</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/seminovos-gravatai">Seminovos para Gravataí</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/seminovos-porto-alegre">Seminovos para Porto Alegre</a></li>';
        echo '<li><a href="' . SEO_SITE_URL . '/seminovos-estancia-velha">Seminovos para Estância Velha</a></li>';
        echo '</ul>';
        break;

    case 'seminovos':
        $title = 'Seminovos e Usados na Grande Porto Alegre | Netcar';
        $description = 'Carros seminovos e usados na Grande Porto Alegre com fotos e preços. 2 lojas em Esteio/RS; avaliamos seu usado na troca por qualquer carro do estoque.';
        $canonical = SEO_SITE_URL . '/seminovos';
        $extraHead = '';
        if (netcar_seminovos_has_filters()) {
            header('X-Robots-Tag: noindex, follow');
            $extraHead = '<meta name="robots" content="noindex, follow" />';
        }
        if ($catalogUnavailable) {
            http_response_code(503);
            header('Retry-After: 60');
        }
        seo_render_head($title, $description, $canonical, $extraHead);
        echo '<h1>Carros seminovos e usados na Grande Porto Alegre</h1>';
        if ($catalogUnavailable) {
            echo '<p>Não foi possível atualizar o estoque. Tente novamente em instantes.</p>';
            break;
        }
        echo '<p class="intro">Estoque disponível nas duas lojas da Netcar, na Av. Presidente Vargas, em Esteio/RS, atendendo toda a Região Metropolitana de Porto Alegre. Veja fotos, preço e ano. ';
        echo count($vehicles) . ' veículos disponíveis.</p>';
        echo '<p>Avaliamos seu usado na troca por qualquer carro do estoque, inclusive com <a href="' . SEO_SITE_URL . '/troca-com-troco">possibilidade de troco</a>.</p>';
        seo_render_vehicle_list($vehicles);
        echo '<h2>Outras formas de encontrar seu carro</h2>';
        netcar_render_demand_links();
        break;

    case 'sobre':
        $title = 'Sobre a Netcar Multimarcas | Revenda em Esteio';
        $description = 'Conheça a Netcar Multimarcas em Esteio/RS: Fábrica de Valor, garantia, Nethelp e duas lojas. Seminovos com procedência desde 1997.';
        $canonical = SEO_SITE_URL . '/sobre';
        seo_render_head($title, $description, $canonical);
        echo '<h1>Sobre a Netcar Multimarcas</h1>';
        echo '<p class="intro">Desde 1997, a Netcar seleciona seminovos com histórico, qualidade e transparência em Esteio/RS.</p>';
        echo '<h2>Nossa história</h2>';
        echo '<p>Somos uma revenda multimarcas com duas lojas no Centro de Esteio, na Av. Presidente Vargas. ';
        echo 'Cada veículo passa pela Fábrica de Valor, com mais de 60 itens verificados antes da venda.</p>';
        echo '<h2>Diferenciais</h2>';
        echo '<ul>';
        echo '<li>Fábrica de Valor — vistoria completa</li>';
        echo '<li>Garantia e procedência</li>';
        echo '<li>Financiamento facilitado</li>';
        echo '<li>Nethelp — pós-venda exclusivo</li>';
        echo '</ul>';
        echo '<p><a href="' . SEO_SITE_URL . '/seminovos">Ver estoque de seminovos</a></p>';
        break;

    case 'contato':
        $title = 'Contato | Netcar Multimarcas — 2 Lojas Esteio';
        $description = 'WhatsApp (51) 99729-3118. Av. Presidente Vargas 740 e 1106, Esteio/RS.';
        $canonical = SEO_SITE_URL . '/contato';
        seo_render_head($title, $description, $canonical);
        echo '<h1>Fale com a Netcar Multimarcas</h1>';
        echo '<p class="intro">Entre em contato para comprar, vender ou financiar seu seminovo em Esteio/RS.</p>';
        echo '<h2>Nossas lojas</h2>';
        echo '<address>';
        echo '<p><strong>Matriz</strong><br />Av. Presidente Vargas, 740 — Centro — Esteio/RS — CEP 93260-490<br /><a href="tel:+555134737900">Tel: (51) 3473-7900</a></p>';
        echo '<p><strong>Filial</strong><br />Av. Presidente Vargas, 1106 — Centro — Esteio/RS — CEP 93260-048<br /><a href="tel:+555130333900">Tel: (51) 3033-3900</a></p>';
        echo '</address>';
        echo '<p><a href="https://wa.me/5551997293118?text=Ol%C3%A1%21%20Vim%20pelo%20site%20da%20Netcar%20e%20quero%20mais%20informa%C3%A7%C3%B5es.">WhatsApp: (51) 99729-3118</a> · <a href="' . SEO_SITE_URL . '/atendimento-24h">Atendimento 24h</a><br /><a href="mailto:contato@netcarmultimarcas.com.br">E-mail: contato@netcarmultimarcas.com.br</a></p>';
        echo '<p>Horário: Seg–Sex 9h–18h · Sáb 9h–16h30</p>';
        break;

    case 'compra':
        $title = 'Netcar - Venda ou troque seu carro em Esteio';
        $description = 'Venda ou troque seu carro na Netcar, em Esteio. Avaliamos veículos financiados; a proposta considera o modelo, o estado e a documentação.';
        $canonical = SEO_SITE_URL . '/compra';
        seo_render_head($title, $description, $canonical);
        echo '<h1>Quer vender ou trocar seu carro?</h1>';
        echo '<p class="intro">Você envia os dados, traz o veículo para avaliação e recebe uma proposta da Netcar. ';
        echo 'Se houver financiamento em aberto, calculamos a quitação dentro da negociação.</p>';
        echo '<h2>Como funciona a venda ou troca</h2>';
        echo '<ol><li>Conte modelo, ano, km e se ainda tem financiamento</li>';
        echo '<li>Traga o veículo e os documentos para a avaliação presencial</li>';
        echo '<li>Se houver acordo, escolha entre vender ou usar o valor na troca</li></ol>';
        echo '<p>Atendemos vendedores de Esteio, Canoas, Sapucaia do Sul, São Leopoldo, Novo Hamburgo, Gravataí, Cachoeirinha e região metropolitana de Porto Alegre.</p>';
        echo '<h2>O que a Netcar resolve na negociação</h2>';
        echo '<p>Avaliamos seu carro para compra direta ou troca por qualquer veículo do estoque, inclusive com possibilidade de troco. ';
        echo '<a href="' . SEO_SITE_URL . '/troca-com-troco">Simular a diferença na troca</a></p>';
        echo '<ul><li><strong>Sem anúncio particular:</strong> Você negocia diretamente com a loja, sem receber visitas de desconhecidos.</li>';
        echo '<li><strong>Avaliação explicada:</strong> Estado do carro, versão, quilometragem e mercado entram na análise.</li>';
        echo '<li><strong>Financiamento em aberto:</strong> O saldo para quitação pode ser calculado dentro da negociação.</li>';
        echo '<li><strong>Venda ou troca:</strong> Você pode receber uma proposta de compra ou usar o valor em outro carro.</li></ul>';
        echo '<h2>Quais veículos compramos diretamente?</h2>';
        echo '<p>Estes são os critérios iniciais. A compra depende da avaliação do carro, da documentação e do interesse da loja naquele modelo.</p>';
        echo '<ul><li>No máximo 6 anos de uso</li><li>Até 80.000 km rodados</li>';
        echo '<li>Primeiro emplacamento no Rio Grande do Sul</li><li>Sem origem de locadora</li>';
        echo '<li>Sem passagem por leilão, sinistro, furto ou roubo</li></ul>';
        echo '<p><strong>Na troca, os limites de ano e quilometragem não se aplicam.</strong> Avaliamos seu usado por qualquer carro do estoque, inclusive com possibilidade de troco. O recebimento depende do modelo, do estado, da documentação e do interesse da loja.</p>';
        echo '<h2>Começar avaliação pelo WhatsApp</h2>';
        echo '<p>Envie modelo, ano e quilometragem. A equipe usa esses dados para iniciar a avaliação e combinar a vistoria.</p>';
        $purchaseMessage = 'Estava olhando o site da Netcar e gostaria de vender meu carro para a Netcar.';
        echo '<p><a href="https://wa.me/5551997293118?text=' . rawurlencode($purchaseMessage) . '">Começar pelo WhatsApp</a></p>';
        break;

    case 'troca-com-troco':
        require_once __DIR__ . '/seo/trade-stock.php';
        header('Cache-Control: no-store');
        $title = 'Netcar - Troca com troco: simule a diferença';
        $description = 'Estime quanto pode sobrar na troca do seu carro após a quitação e compare seminovos do estoque da Netcar em Esteio. A proposta depende da avaliação.';
        $canonical = SEO_SITE_URL . '/troca-com-troco';
        seo_render_head($title, $description, $canonical);
        echo '<h1>Troca com troco</h1>';
        echo '<p>Informe quanto estima receber pelo seu usado. Se o carro ainda estiver financiado, informe o saldo para quitar o financiamento hoje, disponível no seu banco.</p>';
        echo '<h2>Quanto pode sobrar na troca?</h2>';
        echo '<p>Do valor do seu carro, desconte a quitação e o preço de troca do próximo seminovo. A diferença positiva é o troco estimado.</p>';
        echo '<p>Por exemplo, com um usado de R$ 100 mil e quitação de R$ 20 mil, sobram R$ 80 mil para a troca. Ao escolher um seminovo de R$ 60 mil, o troco estimado é de R$ 20 mil.</p>';
        echo '<p>Na seleção de seminovos, você pode filtrar por faixa de preço e categoria. Após a simulação, aparecem os carros que podem deixar troco conforme os valores informados.</p>';
        echo '<p>A simulação é uma estimativa. A proposta final depende da vistoria do usado, da documentação, do saldo de quitação e da disponibilidade do seminovo escolhido.</p>';
        netcar_render_trade_stock(netcar_landing_live_stock());
        $tradeMessage = "Estava olhando o site da Netcar e quero avaliar meu carro para usar na troca.\nNegociação: Usar na troca\nTenho interesse em uma troca com troco.";
        echo '<p><a href="' . SEO_SITE_URL . '/seminovos">Ver estoque completo</a> · <a href="https://wa.me/5551997293118?text=' . rawurlencode($tradeMessage) . '">Pedir uma avaliação ao iAN</a></p>';
        break;

    case 'blog':
        $title = 'Blog de seminovos na Grande Porto Alegre | Netcar';
        $description = 'Dicas de compra, financiamento e guias para quem busca seminovo em Esteio e região metropolitana de Porto Alegre.';
        $canonical = SEO_SITE_URL . '/blog';
        seo_render_head($title, $description, $canonical);
        echo '<h1>Blog de seminovos na Grande Porto Alegre</h1>';
        echo '<p class="intro">Respostas para dúvidas sobre compra, troca e financiamento de seminovos na Grande Porto Alegre.</p>';
        $blogFile = __DIR__ . '/seo/blog-index.json';
        $posts = is_readable($blogFile) ? json_decode((string) file_get_contents($blogFile), true) : [];
        if (is_array($posts)) {
            foreach ($posts as $post) {
                if (!is_array($post) || empty($post['title']) || !preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D', (string) ($post['slug'] ?? ''))) {
                    continue;
                }
                echo '<article><h2><a href="' . SEO_SITE_URL . '/blog/' . rawurlencode($post['slug']) . '">' . seo_h($post['title']) . '</a></h2>';
                $publishedAt = (string) ($post['publishedAt'] ?? '');
                if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/D', $publishedAt, $date)) {
                    echo '<p><time datetime="' . seo_h($publishedAt) . '">' . seo_h($date[3] . '/' . $date[2] . '/' . $date[1]) . '</time>';
                    if (!empty($post['readMinutes'])) echo ' · ' . (int) $post['readMinutes'] . ' min';
                    echo '</p>';
                }
                echo '<p>' . seo_h($post['description'] ?? '') . '</p></article>';
            }
        }
        break;
}

seo_render_foot();
