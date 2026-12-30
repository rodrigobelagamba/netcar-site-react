#!/usr/bin/env node

/** Regressões que voltariam a criar soft 404, metadado da home ou telefone só via JS. */
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { isHomeHeroCandidate } from "../src/lib/homeHeroSelection.mjs";
import { matchesLandingModel } from "../src/lib/landingModelMatch.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");
const htaccess = read("public/.htaccess");
const controller = read("public/index.php");
const initialHtml = read("index.html");
const analytics = read("src/lib/analytics.ts");
const waTracking = read("src/lib/waTracking.ts");
const vehiclesEndpoint = read("src/catalog/endpoints/vehicles.ts");
const vehicleSeoRenderer = read("public/detalhe-veiculo.php");
const crawlerPageRenderer = read("public/seo-pagina.php");
const vehicleQueryHook = read("src/catalog/queries/useVehiclesQuery.ts");
const landingFilters = read("src/data/seo/filters.ts");
const homePage = read("src/modules/home/pages/HomePage.tsx");
const homeStock = read("src/lib/homeStock.ts");
const homeHeroSelection = read("src/lib/homeHeroSelection.mjs");
const homeHeroPhp = read("public/home-hero.php");
const showroomPage = read("src/modules/seminovos/pages/SeminovosPage.tsx");
const stockBootstrap = read("src/lib/stockBootstrap.ts");
const seoAssets = read("scripts/generate-seo-assets.js");
const compareTrackingSource = analytics.slice(
  analytics.indexOf("export function trackCompareInteraction("),
  analytics.indexOf("/** Evento GA4: scroll 50%"),
);
const fetchVehiclesSource = vehiclesEndpoint.slice(
  vehiclesEndpoint.indexOf("export async function fetchVehicles("),
  vehiclesEndpoint.indexOf("export async function fetchVehicleById("),
);
const errors = [];

function expect(condition, message) {
  if (!condition) errors.push(message);
}

expect(
  htaccess.includes("ErrorDocument 404 /404.html"),
  "ErrorDocument 404 ausente",
);
expect(
  htaccess.includes("ErrorDocument 410 /410.html"),
  "ErrorDocument 410 ausente",
);
const retiredCampaignRules = [
  "RewriteRule ^images/campaigns/acelerou-levou/ - [G,L,NC]",
  "RewriteRule ^images/campaigns/black-friday-2026/ - [G,L,NC]",
  "RewriteRule ^campaigns/black-friday-2026\\.json$ - [G,L,NC]",
];
for (const retiredCampaignRule of retiredCampaignRules) {
  expect(
    htaccess.includes(retiredCampaignRule) &&
      htaccess.indexOf(retiredCampaignRule) <
        htaccess.indexOf("RewriteCond %{REQUEST_FILENAME} -f"),
    `mídias/config retiradas precisam retornar 410 antes da regra de arquivos existentes (${retiredCampaignRule})`,
  );
}
expect(
  !controller.includes("netcar_september_campaign_active") &&
    !controller.includes("netcar-initial-campaign-shell") &&
    !initialHtml.includes("netcar-initial-campaign-shell") &&
    !controller.includes("netcar_black_friday_config") &&
    !controller.includes("netcar_black_friday_active") &&
    !controller.includes("__NETCAR_BLACK_FRIDAY__") &&
    !existsSync(join(root, "public/campaigns/black-friday-2026.json")),
  "HTML inicial ou configuração ainda contém a ativação ou apresentação de campanha encerrada",
);
expect(
  /\^noticias\?\\\.\(php\|html\?\)\$ \/blog/.test(htaccess),
  "301 de noticias.php/html ausente",
);
expect(
  /\^equipe\\\.\(php\|html\?\)\$ \/sobre/.test(htaccess),
  "301 de equipe.php/html ausente",
);
expect(
  /\^clientes\?\\\.\(php\|html\?\)\$ - \[G/.test(htaccess),
  "410 de cliente(s) ausente",
);
expect(
  /\^ficha-cadastral\\\.\(php\|html\?\)\$ - \[G/.test(htaccess),
  "410 de ficha cadastral ausente",
);
expect(
  controller.includes("netcar_render_error(404)"),
  "controlador sem 404 real para rota desconhecida",
);
expect(
  controller.includes("netcar_apply_route_meta"),
  "metadados por rota não são aplicados ao HTML comum",
);
expect(
  controller.includes("'/comparar' => 'page-comparar.html'") &&
    controller.includes("src/modules/seo/pages/ComparadorPage.tsx"),
  "comparador não está ligado ao HTML estático e ao chunk React",
);
expect(
  controller.includes("'#^/comparar/([a-z0-9-]+)$#' => 'comparison-%s.html'") &&
    controller.includes("src/modules/seo/pages/ComparisonLandingPage.tsx") &&
    controller.includes("|| $path === '/comparar'") &&
    controller.includes(
      "|| preg_match('#^/comparar/[a-z0-9-]+$#', (string) $path)",
    ),
  "pares do comparador sem HTML estático, chunk próprio ou bootstrap do estoque",
);
expect(
  htaccess.includes(
    "RewriteCond %{DOCUMENT_ROOT}/seo-static/comparison-$1.html -f",
  ) &&
    htaccess.includes(
      "RewriteRule ^comparar/([a-z0-9-]+)/?$ seo-comparison.php [L]",
    ) &&
    htaccess.includes("blog/[^/]+|comparar/[^/]+|") &&
    htaccess.includes("[R=404,L]"),
  "pares do comparador sem HTML para crawlers ou 404 real para slug ausente",
);
expect(
  controller.includes("'/expointer-esteio' => 'page-expointer-esteio.html'") &&
    controller.includes("src/modules/seo/pages/ExpointerPage.tsx") &&
    controller.includes("|| $path === '/expointer-esteio'") &&
    htaccess.includes("|expointer-esteio)") &&
    existsSync(join(root, "public/seo-static/page-expointer-esteio.html")),
  "Expointer sem rota no servidor, regra para crawler ou HTML gerado",
);
for (const slug of [
  "carro-de-locadora-vale-a-pena",
  "carro-de-leilao-vale-a-pena",
  "carro-de-enchente-como-identificar-rs",
  "indice-seminovos-rs",
  "localiza-seminovos-vale-a-pena",
  "movida-seminovos-vale-a-pena",
  "unidas-seminovos-vale-a-pena",
]) {
  expect(
    controller.includes(`'/${slug}' => 'page-${slug}.html'`) &&
      htaccess.includes(`|${slug}|`) &&
      existsSync(join(root, `public/seo-static/page-${slug}.html`)),
    `/${slug} sem rota no servidor, regra para crawler ou HTML gerado`,
  );
}
expect(
  controller.includes("'/privacidade' => [") &&
    controller.includes("'/privacidade' => 'page-privacidade.html'") &&
    controller.includes("src/modules/legal/pages/PrivacyPage.tsx") &&
    htaccess.includes("|privacidade|") &&
    existsSync(join(root, "public/seo-static/page-privacidade.html")),
  "privacidade não está registrada como rota válida no servidor",
);
expect(
  htaccess.includes("RewriteRule ^comparar/?$ seo-comparison.php [L]") &&
    existsSync(join(root, "public/seo-comparison.php")),
  "crawler não recebe o comparador com estoque atual",
);
expect(
  controller.includes("imagesrcset="),
  "preload responsivo do LCP ausente",
);
expect(
  controller.includes("(max-width: 767px) 50vw, 70vw"),
  "sizes do LCP da Home voltou a solicitar imagem excessiva no mobile",
);
expect(
  controller.includes("array(480, 640, 768, 960, 1280)"),
  "variantes leves do LCP da Home ausentes",
);
expect(
  !controller.includes("array_slice($vehicles, 0, 20)"),
  "Home ainda trunca o bootstrap e causa salto de 20 para o estoque completo",
);
expect(
  controller.includes("netcar_prepend_critical_head_markup($html, $preload)"),
  "preload da Home não está priorizado no início do head",
);
expect(
  controller.includes(
    "netcar_prepend_critical_head_markup($html, $stockCriticalPreload)",
  ),
  "preload do estoque não está priorizado no início do head",
);
expect(
  controller.includes("preg_match('#(?:/|-)([0-9]+)$#'"),
  "shell do veículo não reconhece o ID no slug canônico com hífen",
);
expect(
  controller.includes("str_replace('</body>', \"  {$stockBootstrapScript}"),
  "JSON do estoque voltou a bloquear a descoberta da imagem no head",
);
expect(
  controller.includes("$path === '/seminovos'") &&
    controller.includes("$value['showroomVehicles']") &&
    controller.includes(
      "'scope' => $path === '/seminovos' ? 'showroom' : 'available'",
    ) &&
    controller.includes("'vehicles' => $vehicles"),
  "showroom completo não está isolado na rota /seminovos",
);
expect(
  vehiclesEndpoint.includes("includeSold?: boolean") &&
    fetchVehiclesSource.includes("query?.includeSold") &&
    vehicleQueryHook.includes('key.push("includeSold", 1)') &&
    stockBootstrap.includes("query?.includeSold") &&
    stockBootstrap.includes('bootstrap?.scope !== "showroom"'),
  "contrato includeSold não está isolado na API, cache e query key",
);
expect(
  showroomPage.includes('includeSold: search.disponiveis !== "1"') &&
    showroomPage.includes("sortShowroomVehicles(filtered, sortBy)") &&
    !showroomPage.includes("eagerImage"),
  "showroom não inclui vendidos ou voltou a baixar imagens offscreen imediatamente",
);
expect(
  read("src/lib/showroomStock.ts").includes('case "az"') &&
    read("src/lib/showroomStock.ts").includes("compareModel(left, right)") &&
    !read("src/lib/showroomStock.ts").includes("leftSold !== rightSold"),
  "vendidos voltaram a ser empurrados para o fim da ordem alfabética",
);
expect(
  read("src/design-system/components/patterns/VehicleCard.tsx").includes(
    "onClick={handleClick}",
  ) &&
    read("src/design-system/components/patterns/VehicleCard.tsx").includes('const detailsHref = `/veiculo/${generateVehicleSlug(') &&
    read("src/design-system/components/patterns/VehicleCard.tsx").includes(
      "navigate({ to: detailsHref })",
    ),
  "card vendido perdeu a navegação para sua ficha",
);
expect(
  controller.includes("home-lcp.json"),
  "fallback de LCP gerado no build ausente",
);
expect(
  controller.includes("__NETCAR_HOME_LCP_ID__"),
  "LCP não está alinhado entre servidor e React",
);
expect(
  controller.includes("__NETCAR_HOME_HERO__"),
  "dados iniciais do hero não são entregues ao React",
);
expect(
  controller.includes("function netcar_daily_home_lcp()") &&
    homeHeroPhp.includes("new DateTimeZone('America/Sao_Paulo')") &&
    controller.includes(
      "netcar_select_home_hero_vehicles($stock['vehicles'], $day)",
    ) &&
    controller.includes("__NETCAR_HOME_ROTATION_DAY__"),
  "seleção da Home não compartilha o rodízio diário com o servidor",
);
expect(
  controller.includes("netcar_home_lcp_from_vehicle($selected[0])") &&
    controller.includes("return netcar_daily_home_lcp()") &&
    controller.includes("!netcar_is_home_hero_candidate(array("),
  "rotação diária da Home não tem payload único ou fallback do build",
);
expect(
  controller.includes("json_encode($buildHomeLcp['id']") &&
    controller.includes("json_encode($buildHomeLcp['hero']") &&
    controller.includes("$bannerUrl = $buildHomeLcp['image'];"),
  "ID, dados e imagem preloaded do hero não vêm da mesma seleção",
);
expect(
  homePage.includes("initialHeroVehicle?.id") &&
    homePage.includes("selectHomeHeroVehicles(vehicles") &&
    homePage.includes("preferredId: preferredHeroId") &&
    homePage.includes("vehicles === undefined && initialHeroVehicle") &&
    !homeHeroSelection.includes("Math.random()") &&
    !homePage.includes("Math.random()") &&
    !homeStock.includes("Math.random()"),
  "React voltou a sortear o hero e pode divergir do preload do servidor",
);
expect(
  homeStock.includes("temFotos === null") &&
    homePage.includes("isHomeHeroCandidate({") &&
    seoAssets.includes("selectHomeHeroVehicles(stockBootstrap") &&
    seoAssets.includes("temFotos !== null"),
  "contrato de foto da Home diverge entre PHP, React e gerador",
);
expect(
  controller.includes("__NETCAR_HOME_HAS_ACTIVE_BANNER__"),
  "estado inicial de banner não é entregue ao React",
);
expect(
  controller.includes('id="netcar-initial-lcp"'),
  "imagem do LCP ausente do HTML inicial",
);
expect(
  controller.includes("array(480, 768, 960, 1280"),
  "srcset do servidor diverge do React",
);
expect(
  !htaccess.includes('ExpiresByType text/html "access plus 0 seconds"'),
  "cache da Home é anulado por max-age=0 do mod_expires",
);
expect(
  initialHtml.includes('href="tel:+555134737900"'),
  "telefone ausente do HTML inicial",
);
expect(
  initialHtml.includes("https://wa.me/5551997293118"),
  "WhatsApp ausente do HTML inicial",
);
expect(
  initialHtml.includes(
    '<meta name="robots" content="index, follow, max-image-preview:large"',
  ),
  "meta robots indexável ausente do HTML inicial",
);
expect(initialHtml.includes("GTM-M8MZRTL9"), "container GTM ausente");
expect(initialHtml.includes("G-MGPNBDNQ9G"), "medição GA4 ausente");
expect(initialHtml.includes("367657940934075"), "Meta Pixel ausente");
expect(
  /n\.queue\s*=\s*\[\]/.test(initialHtml) &&
    initialHtml.includes("fbevents.js"),
  "fila/carregador oficial do Meta Pixel ausente",
);
expect(
  !initialHtml.includes("window.fbq = window.fbq || function"),
  "stub incompatível voltou a impedir o carregamento do Meta Pixel",
);
expect(
  analytics.includes('event: "whatsapp_click"') &&
    analytics.includes("wa_ads_conversion: true") &&
    analytics.includes("wa_ads_conversion: false"),
  "contrato de conversão única do WhatsApp/Google Ads foi alterado",
);
expect(
  analytics.includes('window.fbq("track", "Contact"') &&
    analytics.includes('window.fbq("trackCustom", "WhatsAppClick"'),
  "eventos Meta de contato pelo WhatsApp ausentes",
);
expect(
  analytics.includes('| "comparison"') &&
    analytics.includes('pathname === "/comparar"') &&
    analytics.includes("landing_type"),
  "dimensões de comparador/modelo/faixa ausentes do rastreamento",
);
expect(
  compareTrackingSource.includes("trackBusinessEvent(`compare_vehicle_") &&
    compareTrackingSource.includes('trackBusinessEvent("comparison_ready"') &&
    !compareTrackingSource.includes("whatsapp_click") &&
    !compareTrackingSource.includes("wa_ads_conversion") &&
    !compareTrackingSource.includes("fbq("),
  "interações do comparador precisam ser informativas, sem conversão Ads/Meta",
);
expect(
  analytics.includes("export function trackVehicleDiscoveryClick") &&
    analytics.includes('trackBusinessEvent("vehicle_discovery_click"') &&
    analytics.includes("discovery_target_type") &&
    analytics.includes("discovery_source"),
  "atalhos da ficha não registram a descoberta de marca/categoria/faixa",
);
expect(
  waTracking.includes("getOrCreateClickCode") &&
    waTracking.includes("appendWaRefToUrl") &&
    waTracking.includes("fbclid: measured?.fbclid") &&
    waTracking.includes("gclid: measured?.gclid"),
  "join Evolution/código/click IDs foi alterado",
);
for (const queryField of ["combustivel", "motor", "limit", "offset"]) {
  expect(
    vehicleQueryHook.includes(`query?.${queryField}`) &&
      vehicleQueryHook.includes(`key.push("${queryField}"`),
    `queryKey do estoque ignora ${queryField}`,
  );
}
expect(
  landingFilters.includes("matchesLandingModel(") &&
    matchesLandingModel("HR-V ADVANCE", "HRV") &&
    matchesLandingModel("TCROSS HIGHLINE", "T CROSS") &&
    !matchesLandingModel("HB20S COMFORT", "HB20") &&
    !matchesLandingModel("CROSSFOX", "FOX"),
  "filtro único de landings não normaliza aliases de modelo",
);
expect(
  crawlerPageRenderer.includes("netcar_render_demand_links") &&
    crawlerPageRenderer.includes("/comparar") &&
    crawlerPageRenderer.includes("/carro-de-locadora-vale-a-pena") &&
    crawlerPageRenderer.includes("netcar_seminovos_has_filters"),
  "Home/estoque do crawler sem links para demanda, comparador, locadora ou noindex em filtros",
);
expect(
  controller.includes("if ($path === '/seminovos' && netcar_stock_request_has_filters())") &&
    controller.includes("$routeMeta['robots'] = 'noindex, follow';"),
  "filtros em /seminovos precisam receber X-Robots-Tag e meta noindex, follow no servidor",
);
for (const file of [
  "public/seo-showcase.php",
  "public/seo-landing.php",
  "public/seo-comparison.php",
]) {
  const source = read(file);
  expect(
    source.includes("http_response_code(503)") &&
      source.includes("X-Robots-Tag: noindex, follow") &&
      source.includes('<meta name="robots" content="noindex, follow">'),
    `${file} precisa proteger fallback 503 com X-Robots-Tag e meta noindex, follow`,
  );
}
expect(
  vehicleSeoRenderer.includes('<meta property="og:type" content="product" />') &&
    vehicleSeoRenderer.includes('titleCase($marca)') &&
    !vehicleSeoRenderer.includes('<meta property="product:brand" content="Netcar" />'),
  "detalhe-veiculo.php deve emitir og:type product e product:brand da marca do carro",
);
expect(
  vehiclesEndpoint.includes(
    'throw new Error("API de veículos retornou uma resposta inválida")',
  ) &&
    vehiclesEndpoint.includes(
      'throw new Error("API de veículos retornou uma página inválida")',
    ) &&
    fetchVehiclesSource.includes("throw error;") &&
    !fetchVehiclesSource.includes("return [];"),
  "falha da API voltou a apagar o bootstrap/último estoque como lista vazia",
);
expect(
  vehicleSeoRenderer.includes(
    "json_last_error() === JSON_ERROR_NONE && is_array($data)",
  ) &&
    vehicleSeoRenderer.includes("$vehicleFound = (") &&
    vehicleSeoRenderer.includes("$vehicleMissing = (") &&
    vehicleSeoRenderer.includes("$httpCode === 404") &&
    vehicleSeoRenderer.includes("if (!$vehicleFound && !$vehicleMissing)"),
  "renderer de veículo não separa JSON inválido (503) de ausência confirmada (410)",
);
expect(
  vehicleSeoRenderer.includes("function netcarVehicleDiscoveryLandings") &&
    vehicleSeoRenderer.includes("empty($landing['indexable'])") &&
    vehicleSeoRenderer.includes("intval($landing['count'] ?? 0) <= 1"),
  "ficha estática liga para landing sem estoque indexável",
);

for (const path of ["public/404.html", "public/410.html"]) {
  expect(existsSync(join(root, path)), `${path} ausente`);
  if (existsSync(join(root, path))) {
    expect(
      read(path).includes('name="robots" content="noindex, follow"'),
      `${path} sem noindex`,
    );
  }
}

const homeLcpManifestPath = "public/seo/home-lcp.json";
expect(
  existsSync(join(root, homeLcpManifestPath)),
  "manifesto do LCP da Home ausente",
);
if (existsSync(join(root, homeLcpManifestPath))) {
  try {
    const manifest = JSON.parse(read(homeLcpManifestPath));
    // Null é válido quando não há estoque elegível. Nunca exigir um carro
    // fora da política só para preencher o banner.
    if (manifest !== null) {
      expect(
        isHomeHeroCandidate({
          id: manifest.id,
          marca: manifest.brand,
          modelo: manifest.model,
          year: manifest.year,
          price: manifest.price,
          km: manifest.km,
          imagens_site: { capa: manifest.image, tem_fotos: manifest.tem_fotos },
        }),
        "manifesto do LCP fora dos critérios de preço, modelo, km ou foto",
      );
    }
  } catch {
    errors.push("manifesto do LCP da Home inválido");
  }
}

for (const path of [
  "public/seo-static/regions-hub.html",
  "public/seo-static/city-porto-alegre.html",
  "public/seo-static/blog-seminovos-em-esteio-guia-completo.html",
  "public/seo-static/page-comparar.html",
  "public/seo/landings.json",
  "public/seo/comparisons.json",
]) {
  expect(existsSync(join(root, path)), `${path} não foi gerado`);
}

const comparisonDefinitions = JSON.parse(read("src/data/seo/comparisons.json"));
if (existsSync(join(root, "public/seo/comparisons.json"))) {
  expect(
    JSON.stringify(JSON.parse(read("public/seo/comparisons.json"))) === JSON.stringify(comparisonDefinitions),
    "definições do comparador PHP divergem da fonte React/editorial",
  );
}
if (existsSync(join(root, "public/seo-static/page-comparar.html"))) {
  const html = read("public/seo-static/page-comparar.html");
  for (const name of ["examples", "stock"]) {
    expect(html.includes(`<!--netcar:comparison-${name}:start-->`) && html.includes(`<!--netcar:comparison-${name}:end-->`), "comparador sem marcadores de atualização do estoque");
  }
}

// Headers de segurança e Vary: User-Agent nas rotas com renderização dinâmica
expect(
  htaccess.includes('Header set Referrer-Policy "strict-origin-when-cross-origin"'),
  ".htaccess sem Referrer-Policy",
);
expect(
  htaccess.includes('Header set Permissions-Policy "geolocation=(), microphone=(), camera=()"'),
  ".htaccess sem Permissions-Policy",
);
expect(
  htaccess.includes("ChatGPT-User|Claude-User|Perplexity-User"),
  ".htaccess precisa incluir ChatGPT-User nas regras de bots",
);
for (const phpFile of [
  "public/seo-pagina.php",
  "public/seo-landing.php",
  "public/seo-comparison.php",
  "public/detalhe-veiculo.php",
]) {
  expect(
    read(phpFile).includes("header('Vary: User-Agent');"),
    `${phpFile} precisa emitir Vary: User-Agent`,
  );
}
for (const comparison of comparisonDefinitions) {
  const slug = comparison.slug;
  expect(/^[a-z0-9-]+$/.test(slug), "slug inválido no catálogo de comparações");
  const path = `public/seo-static/comparison-${slug}.html`;
  expect(existsSync(join(root, path)), `${path} não foi gerado`);
  if (existsSync(join(root, path))) {
    expect(read(path).includes("<!--netcar:comparison-stock:start-->") && read(path).includes("<!--netcar:comparison-stock:end-->"), `${path} sem bloco de estoque atualizável`);
    expect(
      read(path).includes(
        `rel="canonical" href="https://www.netcarmultimarcas.com.br/comparar/${slug}"`,
      ),
      `${path} sem canônica limpa para o par`,
    );
  }
}

if (errors.length) {
  console.error("Roteamento/servidor inválido:\n");
  errors.forEach((error) => console.error(`- ${error}`));
  process.exit(1);
}

console.log(
  "Roteamento validado: 404/410, legado, metadados, demanda, comparador, tracking, LCP e contatos.",
);
