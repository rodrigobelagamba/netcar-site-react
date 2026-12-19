#!/usr/bin/env node

/**
 * Valida o HTML que o Apache entrega aos crawlers depois da geração.
 * Complementa validate-regional-seo.js, que verifica apenas a fonte JSON.
 */

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { BRAND_BUYER_GUIDES } from "./lib/brand-buyer-guides.mjs";
import { MODEL_BUYER_GUIDES } from "./lib/model-buyer-guides.mjs";
import { regionalOffer } from "../src/lib/regionalOffers.mjs";
import { regionalTradeChange } from "../src/lib/tradeChangeMention.mjs";
import { PORTO_ALEGRE_STOCK_GROUPS } from "../src/lib/portoAlegreStock.mjs";
import { priceSelectionPath } from "../src/lib/stockPriceSelection.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const site = "https://www.netcarmultimarcas.com.br";
const expectedEmail = "contato@netcarmultimarcas.com.br";
const cities = JSON.parse(
  readFileSync(join(root, "src/data/seo/cities.json"), "utf8"),
);
const regionalFocus = JSON.parse(
  readFileSync(join(root, "src/data/seo/regional-focus.json"), "utf8"),
);
const regionalFocusSlugs = Array.isArray(regionalFocus.citySlugs)
  ? regionalFocus.citySlugs
  : [];
const regionalSelection = JSON.parse(
  readFileSync(join(root, "src/data/seo/regional-selection.json"), "utf8"),
);
const contentPages = JSON.parse(
  readFileSync(join(root, "src/data/seo/content-pages.json"), "utf8"),
);
const landings = JSON.parse(
  readFileSync(join(root, "src/data/seo/landings.json"), "utf8"),
);
const regionalInventorySlugs = Array.isArray(regionalFocus.inventorySlugs)
  ? regionalFocus.inventorySlugs
  : [];
const expectedRegionalInventoryHrefs = regionalInventorySlugs
  .map((slug) => landings.find((landing) => landing.slug === slug))
  .filter((landing) => landing?.indexable && landing.count > 0)
  .map((landing) => `${site}/comprar-${landing.slug}`);
const expectedNearbyMarketHrefs = regionalFocusSlugs.map(
  (slug) => `${site}/seminovos-${slug}`,
);
const sitemap = readFileSync(join(root, "public/sitemap.xml"), "utf8");
const crawlerHome = readFileSync(join(root, "public/seo-pagina.php"), "utf8");
const footerSource = readFileSync(
  join(root, "src/design-system/components/layout/Footer.tsx"),
  "utf8",
);
const contactSource = readFileSync(
  join(root, "src/modules/contato/pages/ContatoPage.tsx"),
  "utf8",
);
const locationSource = readFileSync(
  join(root, "src/design-system/components/layout/Localizacao.tsx"),
  "utf8",
);
const errors = [];
// O blog rastreável precisa publicar a mesma coleção visível no React.
const manualPosts = JSON.parse(
  readFileSync(join(root, "src/data/seo/blog-posts.json"), "utf8"),
);
const autoPosts = JSON.parse(
  readFileSync(join(root, "src/data/seo/blog-auto.json"), "utf8"),
);
const expectedBlogIndex = [
  ...manualPosts,
  ...autoPosts.filter(
    (post) => !manualPosts.some((manual) => manual.slug === post.slug),
  ),
]
  .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))
  .map(({ slug, title, description, publishedAt, readMinutes }) => ({
    slug,
    title,
    description,
    publishedAt,
    readMinutes,
  }));
const blogIndex = JSON.parse(
  readFileSync(join(root, "public/seo/blog-index.json"), "utf8"),
);
if (JSON.stringify(blogIndex) !== JSON.stringify(expectedBlogIndex)) {
  errors.push(
    "Blog: índice rastreável diverge da coleção/ordem exibida no React",
  );
}
if (
  !crawlerHome.includes("/seo/blog-index.json") ||
  !crawlerHome.includes("rawurlencode($post['slug'])")
) {
  errors.push("Blog: renderizador PHP não publica os links do índice gerado");
}
const purchaseReact = readFileSync(
  join(root, "src/modules/compra/pages/CompraPage.tsx"),
  "utf8",
);
for (const text of [
  "Quais veículos compramos diretamente?",
  "No máximo 6 anos de uso",
  "Até 80.000 km rodados",
  "Primeiro emplacamento no Rio Grande do Sul",
  "Sem origem de locadora",
  "Sem passagem por leilão, sinistro, furto ou roubo",
  "Na troca, os limites de ano e quilometragem não se aplicam.",
  "calculamos a quitação dentro da negociação.",
]) {
  if (!purchaseReact.includes(text) || !crawlerHome.includes(text)) {
    errors.push(
      `Compra: informação aprovada ausente em uma das versões (${text})`,
    );
  }
}
if (
  regionalInventorySlugs.length === 0 ||
  new Set(regionalInventorySlugs).size !== regionalInventorySlugs.length
) {
  errors.push("regional-focus: seleções de estoque devem existir e ser únicas");
}
for (const slug of regionalInventorySlugs) {
  if (!landings.some((landing) => landing.slug === slug)) {
    errors.push(`regional-focus: seleção de estoque desconhecida (${slug})`);
  }
}
const expectedRegionalFocusSlugs = [
  "canoas",
  "sapucaia-do-sul",
  "nova-santa-rita",
  "sao-leopoldo",
  "gravatai",
  "cachoeirinha",
  "novo-hamburgo",
  "porto-alegre",
];
if (
  regionalFocusSlugs.length !== expectedRegionalFocusSlugs.length ||
  new Set(regionalFocusSlugs).size !== expectedRegionalFocusSlugs.length ||
  expectedRegionalFocusSlugs.some((slug) => !regionalFocusSlugs.includes(slug))
) {
  errors.push("Foco regional: preservar as 8 cidades prioritárias únicas");
}
for (const slug of regionalFocusSlugs) {
  if (!cities.some((city) => city.slug === slug)) {
    errors.push(`Foco regional: cidade inexistente ${String(slug)}`);
  }
}
const canonicals = new Set();
const expectedRegionalSlugs = [
  "canoas",
  "nova-santa-rita",
  "sapucaia-do-sul",
  "sao-leopoldo",
  "novo-hamburgo",
  "gravatai",
  "cachoeirinha",
  "porto-alegre",
  "alvorada",
  "viamao",
  "guaiba",
  "campo-bom",
  "estancia-velha",
  "ivoti",
  "montenegro",
  "taquara",
  "igrejinha",
  "gramado",
  "caxias-do-sul",
  "bento-goncalves",
];
if (
  JSON.stringify(cities.map((city) => city.slug).sort()) !==
    JSON.stringify([...expectedRegionalSlugs].sort()) ||
  cities.filter((city) => city.sell).length !== expectedRegionalSlugs.length
) {
  errors.push(
    `Páginas regionais: preservar as ${expectedRegionalSlugs.length} cidades e suas URLs de compra e venda`,
  );
}
const tractionRecoverySlugs = new Set([
  "canoas",
  "sao-leopoldo",
  "gravatai",
  "cachoeirinha",
  "estancia-velha",
]);
const organizationId = `${site}/#organization`;
const expectedDealers = {
  [`${site}/#loja-1`]: {
    url: `${site}/contato#loja-1`,
    branchCode: "Loja1",
    name: "Netcar Multimarcas",
    telephone: "+55-51-3473-7900",
    streetAddress: "Av. Presidente Vargas, 740",
    postalCode: "93260-490",
    latitude: -29.8380385,
    longitude: -51.1702399,
    hasMap: "https://maps.google.com/maps?cid=9144067949621682127",
  },
  [`${site}/#loja-2`]: {
    url: `${site}/contato#loja-2`,
    branchCode: "Loja2",
    name: "Netcar Multimarcas - Loja 2",
    telephone: "+55-51-3033-3900",
    streetAddress: "Av. Presidente Vargas, 1106",
    postalCode: "93260-048",
    latitude: -29.8411446,
    longitude: -51.1721442,
    hasMap: "https://maps.google.com/maps?cid=10839197980729051544",
  },
};

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function occurrences(text, value) {
  return text.split(value).length - 1;
}

function attributeValue(tag, name) {
  return tag.match(new RegExp(`\\b${name}=(["'])(.*?)\\1`, "i"))?.[2] || "";
}

function parsedSchemas(html, label) {
  const schemas = [];
  for (const match of html.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      schemas.push(JSON.parse(match[1]));
    } catch {
      errors.push(`${label}: JSON-LD inválido no HTML gerado`);
    }
  }
  return schemas;
}

function schemaNodes(value, nodes = []) {
  if (!value || typeof value !== "object") return nodes;
  if (value["@type"]) nodes.push(value);
  for (const child of Object.values(value)) {
    if (Array.isArray(child)) child.forEach((item) => schemaNodes(item, nodes));
    else if (child && typeof child === "object") schemaNodes(child, nodes);
  }
  return nodes;
}

function schemaTypes(schemas) {
  const types = new Set();
  for (const schema of schemas) {
    for (const node of schemaNodes(schema)) {
      const type = node["@type"];
      if (Array.isArray(type)) type.forEach((item) => types.add(item));
      else if (type) types.add(type);
    }
  }
  return types;
}

function anchorHrefs(html) {
  return [...html.matchAll(/<a\s+[^>]*href=(["'])(.*?)\1[^>]*>/gi)].map(
    (match) => match[2],
  );
}

function validateRegionalTradeChange(html, label) {
  if (
    anchorHrefs(html).filter((href) => href === site + regionalTradeChange.href).length !== 1 ||
    !html.includes(escapeHtml(regionalTradeChange.text))
  ) {
    errors.push(`${label}: o simulador regional precisa ter uma explicação e um único link para a rota canônica`);
  }
}

function validateRegionalExperience(html, city, variant, label) {
  const body = html.match(/<main>([\s\S]*?)<\/main>/i)?.[1] || "";
  validateRegionalTradeChange(body, label);
  const ctas = body.match(/<p data-regional-ctas>([\s\S]*?)<\/p>/)?.[0] || "";
  const stockSection =
    body.match(/<section id="estoque-regional">([\s\S]*?)<\/section>/)?.[0] ||
    "";
  const intro = variant === "sell" ? city.sell.intro : city.intro;
  const introPosition = body.indexOf(`<p>${escapeHtml(intro)}</p>`);
  const ctaPosition = ctas ? body.indexOf(ctas) : -1;
  const stockPosition = stockSection ? body.indexOf(stockSection) : -1;
  if (
    introPosition < 0 ||
    ctaPosition <= introPosition ||
    stockPosition <= ctaPosition ||
    occurrences(body, "data-regional-ctas") !== 1 ||
    occurrences(body, 'id="estoque-regional"') !== 1
  ) {
    errors.push(
      `${label}: introdução, CTAs e estoque precisam aparecer nessa ordem`,
    );
  }
  const stockHrefs = anchorHrefs(stockSection).filter((href) =>
    href.startsWith(`${site}/veiculo/`),
  );
  if (variant === "buy" && city.slug === "porto-alegre") {
    const groups = stockSection.split(/(?=<h3 id="estoque-)/).slice(1);
    if (groups.length !== PORTO_ALEGRE_STOCK_GROUPS.length) {
      errors.push(`${label}: quantidade de seleções de estoque inesperada`);
    }
    for (const [index, { id, title, filters }] of PORTO_ALEGRE_STOCK_GROUPS.entries()) {
      const group = groups[index] || "";
      const hrefs = anchorHrefs(group);
      if (
        !group.startsWith(`<h3 id="estoque-${id}">${escapeHtml(title)}</h3>`) ||
        !hrefs.includes(escapeHtml(site + priceSelectionPath(filters))) ||
        hrefs.filter((href) => href.startsWith(`${site}/veiculo/`)).length > 3
      ) {
        errors.push(`${label}: seleção de estoque inválida (${title})`);
      }
    }
  } else if (stockHrefs.length < 1 || stockHrefs.length > 8) {
    errors.push(
      `${label}: vitrine regional precisa ter de 1 a 8 veículos reais`,
    );
  }
  if (
    !ctas.includes(variant === "buy" ? "Falar no WhatsApp" : "Falar com a Netcar") ||
    /Falar com o iAN|24\/7/.test(ctas)
  ) {
    errors.push(`${label}: CTA regional deve usar atendimento da Netcar`);
  }

  const paragraphs =
    variant === "sell" ? city.sell.paragraphs : city.paragraphs;
  const paragraphPositions = paragraphs.map((paragraph) =>
    body.indexOf(`<p>${escapeHtml(paragraph)}</p>`),
  );
  if (paragraphPositions.some((position) => position < 0)) {
    errors.push(`${label}: conteúdo original da cidade ausente`);
  }
  if (city.routeNote && !body.includes(escapeHtml(city.routeNote))) {
    errors.push(`${label}: referência de trajeto da cidade ausente`);
  }

  if (variant === "buy") {
    const selection =
      body.match(
        /<section aria-labelledby="selecao-regional-titulo">([\s\S]*?)<\/section>/,
      )?.[0] || "";
    const selectionPosition = selection ? body.indexOf(selection) : -1;
    if (
      !selection.includes(escapeHtml(regionalSelection.heading)) ||
      !selection.includes(escapeHtml(regionalSelection.text)) ||
      !selection.includes(escapeHtml(regionalSelection.linkLabel)) ||
      !anchorHrefs(selection).includes(`${site}${regionalSelection.href}`)
    ) {
      errors.push(`${label}: seleção Netcar diverge do conteúdo compartilhado`);
    }
    if (
      selectionPosition <= stockPosition ||
      paragraphPositions.some((position) => position <= selectionPosition)
    ) {
      errors.push(
        `${label}: estoque e seleção devem preceder os textos da cidade`,
      );
    }
    const stockActions = (ctas.match(/<a\b[^>]*>/gi) || []).filter((tag) =>
      /\bdata-regional-action=(["'])view_stock\1/.test(tag),
    );
    const stockTargets = [
      ...body.matchAll(/<[^>]+\sid=(["'])estoque-regional\1[^>]*>/gi),
    ];
    if (
      stockActions.length !== 1 ||
      anchorHrefs(stockActions[0] || "")[0] !== "#estoque-regional" ||
      stockTargets.length !== 1 ||
      stockTargets[0]?.index !== stockPosition ||
      !stockSection
    ) {
      errors.push(
        `${label}: CTA inicial de estoque precisa apontar para a única vitrine #estoque-regional da página`,
      );
    }
  } else {
    const evaluation =
      body.match(
        /<section id="pre-avaliacao"[^>]*>([\s\S]*?)<\/section>/,
      )?.[0] || "";
    const evaluationPosition = evaluation ? body.indexOf(evaluation) : -1;
    if (
      !ctas.includes('href="#pre-avaliacao"') ||
      !ctas.includes("Pedir avaliação do meu carro") ||
      occurrences(body, 'id="pre-avaliacao"') !== 1 ||
      evaluationPosition <= ctaPosition ||
      evaluationPosition >= stockPosition ||
      paragraphPositions.some((position) => position <= evaluationPosition)
    ) {
      errors.push(
        `${label}: CTA e pré-avaliação local devem preceder conteúdo e estoque de troca`,
      );
    }
    const evaluationText = evaluation.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    if (!anchorHrefs(evaluation).includes(`${site}/troca-com-troco`)) {
      errors.push(`${label}: pré-avaliação sem link para o simulador de troca com troco`);
    }
    for (const criterion of [
      "Critérios para a Netcar comprar o seu carro",
      "No máximo 6 anos de uso",
      "Até 80.000 km rodados",
      "Primeiro emplacamento no Rio Grande do Sul",
      "Sem origem de locadora",
      "Sem passagem por leilão, sinistro, furto ou roubo",
      "Vai usar o carro na troca?",
      "Os limites de ano e quilometragem não se aplicam",
      "qualquer carro do estoque",
      "Avaliamos seu usado",
      "inclusive com possibilidade de troco",
      "O recebimento depende do modelo, do estado, da documentação e do interesse da loja",
    ]) {
      if (!evaluationText.includes(criterion)) {
        errors.push(
          `${label}: pré-avaliação sem critério ou distinção de troca: ${criterion}`,
        );
      }
    }
    const contactTag =
      evaluation.match(
        /<a\s+[^>]*data-wa-intent="sell_evaluation"[^>]*>/,
      )?.[0] || "";
    const contactHref = attributeValue(contactTag, "href").replace(
      /&amp;/g,
      "&",
    );
    let message = "";
    try {
      const contactUrl = new URL(contactHref);
      if (
        contactUrl.origin === "https://wa.me" &&
        /^\/\d{12,13}$/.test(contactUrl.pathname)
      ) {
        message = contactUrl.searchParams.get("text") || "";
      }
    } catch {
      // A mensagem vazia abaixo também reprova hrefs ausentes ou inválidos.
    }
    if (
      !message.includes(city.name) ||
      !message.includes("quero vender meu carro para a Netcar")
    ) {
      errors.push(
        `${label}: contato de pré-avaliação precisa manter cidade e intenção de venda`,
      );
    }
  }

  const routeOrigins = city.routeOrigins?.length
    ? city.routeOrigins
    : [{ id: "city", label: city.name, query: `${city.name}, RS` }];
  const planner =
    body.match(
      /<section aria-labelledby="planejador-visita-titulo">([\s\S]*?)<\/section>/,
    )?.[0] || "";
  const routeHrefs = anchorHrefs(planner).map((href) =>
    href.replace(/&amp;/g, "&"),
  );
  if (routeHrefs.length !== routeOrigins.length * 2) {
    errors.push(`${label}: planejador precisa ligar cada origem às duas lojas`);
  }
  const stores = [
    {
      name: "Netcar Multimarcas",
      address: "Av. Presidente Vargas, 740, Centro, Esteio, RS",
    },
    {
      name: "Filial",
      address: "Av. Presidente Vargas, 1106, Centro, Esteio, RS",
    },
  ];
  for (const origin of routeOrigins) {
    if (!planner.includes(`<strong>${escapeHtml(origin.label)}:</strong>`)) {
      errors.push(
        `${label}: origem ${origin.label} ausente no planejador estático`,
      );
    }
    for (const store of stores) {
      const expectedRoute = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin.query)}&destination=${encodeURIComponent(store.address)}&travelmode=driving`;
      if (!routeHrefs.includes(expectedRoute)) {
        errors.push(
          `${label}: rota incorreta de ${origin.label} para ${store.name}`,
        );
      }
      if (!planner.includes(`>Rota até a ${store.name}</a>`)) {
        errors.push(`${label}: rótulo de rota deve identificar ${store.name}`);
      }
    }
  }
  if (
    !planner.includes("Google Maps") ||
    !planner.includes("ajuste o endereço de saída")
  ) {
    errors.push(
      `${label}: planejador deve orientar ajuste da origem no Google Maps`,
    );
  }
}

function validateOrganizationGraph(nodes, label) {
  const roots = nodes.filter(
    (node) =>
      node["@type"] === "Organization" && node["@id"] === organizationId,
  );
  if (roots.length !== 1) {
    errors.push(`${label}: precisa ter uma Organization raiz única`);
    return;
  }

  const rootOrganization = roots[0];
  if (
    rootOrganization.url !== site ||
    rootOrganization.legalName !== "R&C Veículos Ltda" ||
    rootOrganization.taxID !== "02.237.969/0001-06" ||
    rootOrganization.email !== expectedEmail
  ) {
    errors.push(
      `${label}: entidade legal/CNPJ/e-mail da Organization divergente`,
    );
  }
  if (
    rootOrganization.logo?.["@id"] !== `${site}/#logo` ||
    rootOrganization.brand?.name !== "Netcar Multimarcas" ||
    rootOrganization.brand?.logo?.["@id"] !== `${site}/#logo`
  ) {
    errors.push(`${label}: marca/logo da Organization divergente`);
  }
  const sameAs = new Set(rootOrganization.sameAs || []);
  for (const socialUrl of [
    "https://www.instagram.com/netcar_rc",
    "https://www.facebook.com/NetcarRC",
  ]) {
    if (!sameAs.has(socialUrl)) {
      errors.push(`${label}: sameAs da Organization sem ${socialUrl}`);
    }
  }

  if ([...sameAs].some((url) => /maps\.google|google\.[^/]+\/maps/.test(url))) {
    errors.push(`${label}: perfis físicos não devem declarar equivalência com a Organization`);
  }

  const expectedDealerIds = Object.keys(expectedDealers).sort();
  const referencedDealerIds = (rootOrganization.subOrganization || [])
    .map((item) => item?.["@id"])
    .filter(Boolean)
    .sort();
  if (
    JSON.stringify(referencedDealerIds) !== JSON.stringify(expectedDealerIds)
  ) {
    errors.push(`${label}: Organization não referencia exatamente as 2 lojas`);
  }

  const servedNames = new Set(
    (rootOrganization.areaServed || [])
      .map((area) => area?.name)
      .filter(Boolean),
  );
  for (const servedCity of ["Esteio", ...cities.map((city) => city.name)]) {
    if (!servedNames.has(servedCity)) {
      errors.push(`${label}: areaServed sem ${servedCity}`);
    }
  }

  const dealers = nodes.filter((node) => node["@type"] === "AutoDealer");
  if (dealers.length !== 2) {
    errors.push(`${label}: precisa ter exatamente 2 AutoDealer, um por loja`);
  }
  const dealerIds = dealers.map((dealer) => dealer["@id"]).sort();
  if (JSON.stringify(dealerIds) !== JSON.stringify(expectedDealerIds)) {
    errors.push(`${label}: @ids das lojas físicas divergentes`);
  }

  for (const [dealerId, expected] of Object.entries(expectedDealers)) {
    const dealer = dealers.find((candidate) => candidate["@id"] === dealerId);
    if (!dealer) continue;
    if (
      dealer.name !== expected.name ||
      dealer.url !== expected.url ||
      dealer.branchCode !== expected.branchCode ||
      dealer.telephone !== expected.telephone ||
      dealer.email !== expectedEmail ||
      dealer.hasMap !== expected.hasMap ||
      dealer.parentOrganization?.["@id"] !== organizationId
    ) {
      errors.push(
        `${label}: identidade/NAP de ${expected.branchCode} divergente`,
      );
    }

    const address = dealer.address;
    if (
      address?.streetAddress !== expected.streetAddress ||
      address?.addressLocality !== "Esteio" ||
      address?.addressRegion !== "RS" ||
      address?.postalCode !== expected.postalCode ||
      address?.addressCountry !== "BR"
    ) {
      errors.push(`${label}: endereço de ${expected.branchCode} divergente`);
    }
    if (
      Number(dealer.geo?.latitude) !== expected.latitude ||
      Number(dealer.geo?.longitude) !== expected.longitude
    ) {
      errors.push(`${label}: geo de ${expected.branchCode} divergente`);
    }

    const hours = dealer.openingHoursSpecification || [];
    const weekdays = hours.find((item) => Array.isArray(item?.dayOfWeek));
    const saturday = hours.find((item) => item?.dayOfWeek === "Saturday");
    if (
      weekdays?.opens !== "09:00" ||
      weekdays?.closes !== "18:00" ||
      weekdays.dayOfWeek.join(",") !==
        "Monday,Tuesday,Wednesday,Thursday,Friday" ||
      saturday?.opens !== "09:00" ||
      saturday?.closes !== "16:30"
    ) {
      errors.push(`${label}: horários de ${expected.branchCode} divergentes`);
    }
  }

  if (
    contactSource.includes("contato@netcar-rc.com.br") ||
    crawlerHome.includes("contato@netcar-rc.com.br") ||
    !contactSource.includes(`mailto:${expectedEmail}`) ||
    !crawlerHome.includes(`mailto:${expectedEmail}`)
  ) {
    errors.push(
      `${label}: e-mail antigo ou contato oficial ausente nas superfícies`,
    );
  }

  for (const node of nodes) {
    const addresses = Array.isArray(node.address)
      ? node.address
      : node.address
        ? [node.address]
        : [];
    for (const address of addresses) {
      if (address?.addressLocality !== "Esteio") {
        errors.push(`${label}: schema declara endereço fora de Esteio`);
      }
    }
  }
}

function validatePage({
  file,
  canonical,
  title,
  description,
  h1,
  label,
  requireStock,
  city,
  variant,
}) {
  let html;
  try {
    html = readFileSync(join(root, "public/seo-static", file), "utf8");
  } catch {
    errors.push(`${label}: HTML gerado ausente (${file})`);
    return;
  }

  if (occurrences(html, `<title>${escapeHtml(title)}</title>`) !== 1) {
    errors.push(`${label}: title incorreto no HTML gerado`);
  }
  if (
    occurrences(
      html,
      `<meta name="description" content="${escapeHtml(description)}" />`,
    ) !== 1
  ) {
    errors.push(`${label}: description incorreta no HTML gerado`);
  }
  if (occurrences(html, `<link rel="canonical" href="${canonical}" />`) !== 1) {
    errors.push(`${label}: canonical incorreto no HTML gerado`);
  }
  if (occurrences(html, `<h1>${escapeHtml(h1)}</h1>`) !== 1) {
    errors.push(`${label}: precisa ter exatamente um H1 esperado`);
  }
  if (canonicals.has(canonical)) errors.push(`${label}: canonical duplicado`);
  canonicals.add(canonical);
  if (
    occurrences(html, `<meta property="og:url" content="${canonical}" />`) !== 1
  ) {
    errors.push(
      `${label}: og:url ausente, duplicado ou diferente do canonical`,
    );
  }
  const robotsTags = html.match(/<meta\s+name=["']robots["'][^>]*>/gi) || [];
  if (robotsTags.length !== 1) {
    errors.push(`${label}: deve ter exatamente uma meta robots`);
  } else {
    const robotsContent = attributeValue(robotsTags[0], "content")
      .toLowerCase()
      .split(",")
      .map((value) => value.trim());
    for (const directive of ["index", "follow", "max-image-preview:large"]) {
      if (!robotsContent.includes(directive)) {
        errors.push(`${label}: meta robots sem ${directive}`);
      }
    }
    if (
      robotsContent.includes("noindex") ||
      robotsContent.includes("nofollow")
    ) {
      errors.push(
        `${label}: landing regional não pode conter noindex/nofollow`,
      );
    }
  }

  const schemas = parsedSchemas(html, label);
  const nodes = schemas.flatMap((schema) => schemaNodes(schema));
  const types = schemaTypes(schemas);
  const pageType = variant === "buy" ? "CollectionPage" : "WebPage";
  for (const expected of [
    "Organization",
    "AutoDealer",
    pageType,
    "Service",
    "FAQPage",
    "BreadcrumbList",
  ]) {
    if (!types.has(expected))
      errors.push(`${label}: schema ${expected} ausente`);
  }

  validateOrganizationGraph(nodes, label);

  const service = nodes.find(
    (node) =>
      node["@type"] === "Service" && node["@id"] === `${canonical}#service`,
  );
  if (
    service?.areaServed?.name !== city.name ||
    service?.provider?.["@id"] !== `${site}/#organization`
  ) {
    errors.push(
      `${label}: Service precisa ligar a cidade-alvo à Organization raiz`,
    );
  }

  const breadcrumb = nodes.find(
    (node) =>
      node["@type"] === "BreadcrumbList" &&
      node["@id"] === `${canonical}#breadcrumb`,
  );
  const finalCrumb = breadcrumb?.itemListElement?.at?.(-1);
  if (
    finalCrumb?.item !== canonical ||
    !String(finalCrumb?.name || "").includes(city.name)
  ) {
    errors.push(
      `${label}: breadcrumb final não representa intenção e cidade da URL`,
    );
  }

  if (!html.includes(`${site}/regioes-atendidas`)) {
    errors.push(`${label}: link para o hub regional ausente`);
  }
  if (!html.includes(`${site}/seminovos`)) {
    errors.push(`${label}: link para o estoque ausente`);
  }
  if (requireStock && !html.includes(`${site}/veiculo/`)) {
    errors.push(`${label}: vitrine de estoque real ausente`);
  }

  const hrefs = anchorHrefs(html);
  if (variant === "buy") {
    const inventoryHrefs = hrefs.filter((href) =>
      href.startsWith(`${site}/comprar-`),
    );
    const offer = regionalOffer(city, landings, regionalInventorySlugs);
    const expected = regionalInventorySlugs.slice(0, 4)
      .map((slug) => site + "/comprar-" + slug)
      .filter((href) => expectedRegionalInventoryHrefs.includes(href));
    const personalLinks = offer.links.map(({ slug }) => site + "/comprar-" + slug);
    const otherLinks = expectedRegionalInventoryHrefs.filter((href) => !expected.includes(href));
    if (JSON.stringify(inventoryHrefs) !== JSON.stringify([...expected, ...personalLinks, ...otherLinks])) {
      errors.push(`${label}: seleções de estoque regional incompletas`);
    }
    const trade = html.match(/<section data-regional-trade>([\s\S]*?)<\/section>/)?.[1] ?? "";
    const target = anchorHrefs(trade).find((href) => href.startsWith("https://wa.me/"));
    if (!target || !new URL(target).searchParams.get("text")?.includes(offer.tradeText)
        || !trade.includes(escapeHtml(offer.history)) || !trade.includes('data-wa-intent="trade_in"')) {
      errors.push(`${label}: convite de troca ou histórico de vendas ausente`);
    }
  }
  if (variant === "buy" && tractionRecoverySlugs.has(city.slug)) {
    if (
      occurrences(html, `<h2>${escapeHtml(city.contentHeading || "")}</h2>`) !==
      1
    ) {
      errors.push(`${label}: H2 editorial de recuperação ausente`);
    }
    for (const path of ["/comparar", "/financiamento", "/compra"]) {
      if (!hrefs.includes(`${site}${path}`)) {
        errors.push(`${label}: atalho contextual ausente para ${path}`);
      }
    }
  }
  const relatedPrefix = `${site}/${variant === "buy" ? "seminovos" : "vender-carro"}-`;
  const relatedHrefs = hrefs.filter((href) => href.startsWith(relatedPrefix));
  const expectedRelated = city.relatedSlugs.map(
    (slug) => `${relatedPrefix}${slug}`,
  );
  if (JSON.stringify(relatedHrefs) !== JSON.stringify(expectedRelated)) {
    errors.push(`${label}: links de cidades próximas divergem de relatedSlugs`);
  }
  if (relatedHrefs.includes(canonical)) {
    errors.push(`${label}: página regional aponta para si mesma`);
  }
  const counterpart = `${site}/${variant === "buy" ? "vender-carro" : "seminovos"}-${city.slug}`;
  if (occurrences(hrefs.join("\n"), counterpart) !== 1) {
    errors.push(`${label}: link recíproco compra/venda ausente ou duplicado`);
  }

  if (
    variant === "buy" &&
    !html.includes("possui lojas físicas somente em Esteio")
  ) {
    errors.push(`${label}: aviso de lojas somente em Esteio ausente`);
  }
  validateRegionalExperience(html, city, variant, label);
  if (
    variant === "sell" &&
    !html.includes(
      `não possui unidade ou ponto de coleta em ${escapeHtml(city.name)}`,
    )
  ) {
    errors.push(`${label}: aviso de ausência de unidade na cidade ausente`);
  }

  const sitemapEntry = `<loc>${canonical}</loc>`;
  if (occurrences(sitemap, sitemapEntry) !== 1) {
    errors.push(`${label}: URL ausente ou duplicada no sitemap`);
  }
}

for (const city of cities) {
  validatePage({
    file: `city-${city.slug}.html`,
    canonical: `${site}/seminovos-${city.slug}`,
    title: city.title,
    description: city.description,
    h1: city.h1,
    label: `seminovos-${city.slug}`,
    requireStock: true,
    city,
    variant: "buy",
  });

  if (city.sell) {
    validatePage({
      file: `sell-city-${city.slug}.html`,
      canonical: `${site}/vender-carro-${city.slug}`,
      title: city.sell.title,
      description: city.sell.description,
      h1: city.sell.h1,
      label: `vender-carro-${city.slug}`,
      requireStock: true,
      city,
      variant: "sell",
    });
  }
}

const landingTitles = new Set();
const landingDescriptions = new Set();
const landingH1s = new Set();
const landingSlugs = new Set();
const permanentDemandContracts = {
  volkswagen: { type: "marca", filters: { marca: "VOLKSWAGEN" } },
  jeep: { type: "marca", filters: { marca: "JEEP" } },
  hyundai: { type: "marca", filters: { marca: "HYUNDAI" } },
  fiat: { type: "marca", filters: { marca: "FIAT" } },
  honda: { type: "marca", filters: { marca: "HONDA" } },
  nissan: { type: "marca", filters: { marca: "NISSAN" } },
  chevrolet: { type: "marca", filters: { marca: "CHEVROLET" } },
  chery: { type: "marca", filters: { marca: "CHERY" } },
  suv: { type: "categoria", filters: { categoria: "SUV" } },
  hatch: { type: "categoria", filters: { categoria: "HATCH" } },
  sedan: { type: "categoria", filters: { categoria: "SEDAN" } },
  "jeep-compass": {
    type: "modelo",
    filters: { marca: "JEEP", modelo: "COMPASS" },
  },
  "honda-hr-v": {
    type: "modelo",
    filters: { marca: "HONDA", modelo: "HRV" },
  },
  "volkswagen-t-cross": {
    type: "modelo",
    filters: { marca: "VOLKSWAGEN", modelo: "T CROSS" },
  },
  "chevrolet-tracker": {
    type: "modelo",
    filters: { marca: "CHEVROLET", modelo: "TRACKER" },
  },
  "volkswagen-nivus": {
    type: "modelo",
    filters: { marca: "VOLKSWAGEN", modelo: "NIVUS" },
  },
  "hyundai-creta": {
    type: "modelo",
    filters: { marca: "HYUNDAI", modelo: "CRETA" },
  },
  "nissan-kicks": {
    type: "modelo",
    filters: { marca: "NISSAN", modelo: "KICKS" },
  },
  "jeep-renegade": {
    type: "modelo",
    filters: { marca: "JEEP", modelo: "RENEGADE" },
  },
  "carros-ate-80-mil": {
    type: "faixa",
    filters: { precoMax: 80000 },
  },
  "automaticos-ate-80-mil": {
    type: "faixa",
    filters: { cambio: "AUTOMATICO", precoMax: 80000 },
  },
  "carros-ate-100-mil": {
    type: "faixa",
    filters: { precoMax: 100000 },
  },
  "automaticos-ate-100-mil": {
    type: "faixa",
    filters: { cambio: "AUTOMATICO", precoMax: 100000 },
  },
  "suv-ate-100-mil": {
    type: "faixa",
    filters: { categoria: "SUV", precoMax: 100000 },
  },
  "carros-de-100-a-150-mil": {
    type: "faixa",
    filters: { precoMin: 100000, precoMax: 150000 },
  },
  hibridos: {
    type: "combustivel",
    filters: { combustivel: "HIBRIDO" },
  },
};
const validLandingTypes = new Set([
  "marca",
  "categoria",
  "modelo",
  "faixa",
  "combustivel",
]);

function normalizedSeoText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function addUniqueSeoValue(set, value, label, field) {
  const normalized = normalizedSeoText(value);
  if (!normalized) {
    errors.push(`${label}: ${field} vazio`);
  } else if (set.has(normalized)) {
    errors.push(`${label}: ${field} duplicado entre landings transacionais`);
  }
  set.add(normalized);
}

function validateDemandLanding(landing) {
  const label = `comprar-${landing.slug}`;
  const canonical = `${site}/${label}`;
  let html;
  try {
    html = readFileSync(
      join(root, "public/seo-static", `landing-${landing.slug}.html`),
      "utf8",
    );
  } catch {
    errors.push(`${label}: HTML gerado ausente`);
    return;
  }

  // The request-time renderer must replace every commercial fact together.
  for (const block of ["stock", "paragraphs", "faq"]) {
    for (const edge of ["start", "end"]) {
      if (occurrences(html, `<!--netcar:landing-${block}:${edge}-->`) !== 1) {
        errors.push(`${label}: marcador de estoque atual ausente ou duplicado (${block}/${edge})`);
      }
    }
  }
  for (const schema of ["collection", "faq"]) {
    if (occurrences(html, `data-netcar-landing-${schema}`) !== 1) {
      errors.push(`${label}: schema atualizável ausente ou duplicado (${schema})`);
    }
  }

  if (!/^[a-z0-9-]+$/.test(landing.slug)) {
    errors.push(`${label}: slug inválido`);
  }
  if (landingSlugs.has(landing.slug)) {
    errors.push(`${label}: slug duplicado`);
  }
  landingSlugs.add(landing.slug);
  if (!validLandingTypes.has(landing.type)) {
    errors.push(`${label}: tipo de landing inválido`);
  }
  if (!landing.filters || typeof landing.filters !== "object") {
    errors.push(`${label}: filtros ausentes`);
  }
  const expectedIndexable =
    landing.type === "marca"
      ? Number(landing.count) >= 1 &&
        Object.hasOwn(BRAND_BUYER_GUIDES, landing.filters?.marca) &&
        Boolean(BRAND_BUYER_GUIDES[landing.filters?.marca])
      : landing.type === "modelo"
        ? Number(landing.count) >= 1
        : landing.type === "faixa"
          ? Number(landing.count) >= 4
          : landing.type === "combustivel"
            ? Number(landing.count) >= 3
            : Number(landing.count) >= 3;
  if (Boolean(landing.indexable) !== expectedIndexable) {
    errors.push(`${label}: indexabilidade diverge dos critérios de estoque e conteúdo editorial`);
  }
  if (
    !Array.isArray(landing.relatedSlugs) ||
    new Set(landing.relatedSlugs).size !== landing.relatedSlugs.length ||
    landing.relatedSlugs.length > 4 ||
    landing.relatedSlugs.includes(landing.slug)
  ) {
    errors.push(`${label}: relatedSlugs inválidos`);
  }
  addUniqueSeoValue(landingTitles, landing.title, label, "title");
  addUniqueSeoValue(
    landingDescriptions,
    landing.description,
    label,
    "description",
  );
  addUniqueSeoValue(landingH1s, landing.h1, label, "H1");

  if (occurrences(html, `<title>${escapeHtml(landing.title)}</title>`) !== 1) {
    errors.push(`${label}: title incorreto`);
  }
  if (
    occurrences(
      html,
      `<meta name="description" content="${escapeHtml(landing.description)}" />`,
    ) !== 1
  ) {
    errors.push(`${label}: description incorreta`);
  }
  if (occurrences(html, `<link rel="canonical" href="${canonical}" />`) !== 1) {
    errors.push(`${label}: canonical incorreto`);
  }
  if (
    occurrences(html, `<meta property="og:url" content="${canonical}" />`) !== 1
  ) {
    errors.push(`${label}: og:url diverge do canonical`);
  }
  if (occurrences(html, `<h1>${escapeHtml(landing.h1)}</h1>`) !== 1) {
    errors.push(`${label}: precisa ter exatamente um H1 esperado`);
  }
  if (canonicals.has(canonical)) errors.push(`${label}: canonical duplicado`);
  canonicals.add(canonical);

  const robotsTags = html.match(/<meta\s+name=["']robots["'][^>]*>/gi) || [];
  if (robotsTags.length !== 1) {
    errors.push(`${label}: deve ter exatamente uma meta robots`);
  } else {
    const directives = attributeValue(robotsTags[0], "content")
      .toLowerCase()
      .split(",")
      .map((value) => value.trim());
    const expectedIndex = landing.indexable ? "index" : "noindex";
    for (const directive of [
      expectedIndex,
      "follow",
      "max-image-preview:large",
    ]) {
      if (!directives.includes(directive)) {
        errors.push(`${label}: meta robots sem ${directive}`);
      }
    }
    if (landing.indexable && directives.includes("noindex")) {
      errors.push(`${label}: landing com estoque não pode ter noindex`);
    }
  }

  const schemas = parsedSchemas(html, label);
  const nodes = schemas.flatMap((schema) => schemaNodes(schema));
  const types = schemaTypes(schemas);
  for (const expected of [
    "Organization",
    "AutoDealer",
    "CollectionPage",
    "ItemList",
    "FAQPage",
    "BreadcrumbList",
  ]) {
    if (!types.has(expected))
      errors.push(`${label}: schema ${expected} ausente`);
  }
  validateOrganizationGraph(nodes, label);

  const collection = nodes.find(
    (node) =>
      node["@type"] === "CollectionPage" &&
      node["@id"] === `${canonical}#webpage`,
  );
  const itemList = collection?.mainEntity;
  if (Number(itemList?.numberOfItems) !== Number(landing.count)) {
    errors.push(`${label}: ItemList/count divergem do estoque gerado`);
  }
  if (
    !Array.isArray(itemList?.itemListElement) ||
    itemList.itemListElement.length !== Math.min(Number(landing.count), 12)
  ) {
    errors.push(`${label}: ItemList deve conter até 12 veículos reais`);
  }

  const hrefs = anchorHrefs(html);
  if (landing.selectionCta) {
    if (
      !hrefs.includes("#estoque-selecao") ||
      !/<section id="estoque-selecao">\s*<!--netcar:landing-stock:start-->[\s\S]*?<!--netcar:landing-stock:end-->\s*<\/section>/.test(html) ||
      !hrefs.includes(escapeHtml(site + priceSelectionPath(landing.filters)))
    ) {
      errors.push(`${label}: confira a âncora da vitrine dinâmica e o catálogo filtrado`);
    }
    if (!hrefs.some((href) => href.startsWith("https://wa.me/") &&
        new URL(href).searchParams.get("text")?.includes(landing.selectionCta.messageBody))) {
      errors.push(`${label}: WhatsApp sem a mensagem da seleção`);
    }
  }
  const vehicleHrefs = hrefs.filter((href) =>
    href.startsWith(`${site}/veiculo/`),
  );
  if (landing.indexable && vehicleHrefs.length < 1) {
    errors.push(`${label}: landing indexável sem veículo real no HTML`);
  }
  if (vehicleHrefs.length > 12) {
    errors.push(
      `${label}: vitrine excede 12 veículos e pode degradar performance`,
    );
  }
  const itemListUrls = Array.isArray(itemList?.itemListElement)
    ? itemList.itemListElement.map((item, index) => {
        if (Number(item?.position) !== index + 1) {
          errors.push(`${label}: posição inválida no ItemList`);
        }
        return String(item?.url || "");
      })
    : [];
  if (JSON.stringify(itemListUrls) !== JSON.stringify(vehicleHrefs)) {
    errors.push(`${label}: ItemList diverge dos cards visíveis da vitrine`);
  }
  const relatedHrefs = hrefs.filter((href) =>
    href.startsWith(`${site}/comprar-`),
  );
  const expectedRelated = [...(landing.modelSlugs || []), ...landing.relatedSlugs].map(
    (slug) => `${site}/comprar-${slug}`,
  );
  if (landing.relatedSlugs.length > 4) {
    errors.push(`${label}: mais de 4 landings relacionadas`);
  }
  if (JSON.stringify(relatedHrefs) !== JSON.stringify(expectedRelated)) {
    errors.push(`${label}: malha interna diverge de relatedSlugs`);
  }
  if (relatedHrefs.includes(canonical)) {
    errors.push(`${label}: landing aponta para si mesma`);
  }
  const nearbyMarketHrefs = hrefs.filter((href) =>
    href.startsWith(`${site}/seminovos-`),
  );
  if (
    JSON.stringify(nearbyMarketHrefs) !==
    JSON.stringify(expectedNearbyMarketHrefs)
  ) {
    errors.push(`${label}: mercados regionais próximos incompletos`);
  }

  const sitemapCount = occurrences(sitemap, `<loc>${canonical}</loc>`);
  if (landing.indexable && sitemapCount !== 1) {
    errors.push(`${label}: URL indexável ausente ou duplicada no sitemap`);
  }
  if (!landing.indexable && sitemapCount !== 0) {
    errors.push(`${label}: URL noindex não pode entrar no sitemap`);
  }
}

function sortedFlatObject(value) {
  return Object.fromEntries(
    Object.entries(value || {}).sort(([left], [right]) =>
      left.localeCompare(right),
    ),
  );
}

for (const [requiredSlug, contract] of Object.entries(
  permanentDemandContracts,
)) {
  const landing = landings.find((item) => item.slug === requiredSlug);
  if (!landing) {
    errors.push(`manifesto de demanda: hub permanente ausente ${requiredSlug}`);
    continue;
  }
  if (
    landing.type !== contract.type ||
    JSON.stringify(sortedFlatObject(landing.filters)) !==
      JSON.stringify(sortedFlatObject(contract.filters))
  ) {
    errors.push(
      `manifesto de demanda: contrato semântico inválido em ${requiredSlug}`,
    );
  }
}

for (const landing of landings) validateDemandLanding(landing);

const landingBySlug = new Map(
  landings.map((landing) => [landing.slug, landing]),
);

function validateBrandModelDiscovery(landing) {
  if (landing.type !== "marca") return;

  const ownModelSlugs = new Set(
    landings
      .filter(
        (candidate) =>
          candidate.type === "modelo" &&
          candidate.indexable &&
          normalizedSeoText(candidate.filters.marca) ===
            normalizedSeoText(landing.filters.marca),
      )
      .map((candidate) => candidate.slug),
  );
  const expectedSlots = Math.min(4, ownModelSlugs.size);
  if (JSON.stringify([...(landing.modelSlugs || [])].sort()) !== JSON.stringify([...ownModelSlugs].sort())) {
    errors.push(`comprar-${landing.slug}: navegação da marca não cobre todos os modelos disponíveis`);
  }
  const firstLinks = (landing.relatedSlugs || []).slice(0, expectedSlots);
  if (
    firstLinks.length !== expectedSlots ||
    firstLinks.some((slug) => !ownModelSlugs.has(slug))
  ) {
    errors.push(
      `comprar-${landing.slug}: modelos da própria marca com estoque indexável devem preceder alternativas`,
    );
  }
}

for (const landing of landings) {
  validateBrandModelDiscovery(landing);
  for (const relatedSlug of landing.relatedSlugs || []) {
    const related = landingBySlug.get(relatedSlug);
    if (!related || !related.indexable) {
      errors.push(
        `comprar-${landing.slug}: relatedSlug ausente ou não indexável ${relatedSlug}`,
      );
    }
  }
  if (landing.indexable) {
    const inbound = landings.some(
      (source) =>
        source.indexable &&
        [...(source.relatedSlugs || []), ...(source.modelSlugs || [])].includes(landing.slug),
    );
    if (!inbound && !landing.footerPriority) {
      errors.push(
        `comprar-${landing.slug}: landing indexável sem link interno de entrada`,
      );
    }
  }
}

const sitemapDemandUrls = new Set(
  [
    ...sitemap.matchAll(
      /<loc>(https:\/\/www\.netcarmultimarcas\.com\.br\/comprar-[^<]+)<\/loc>/g,
    ),
  ].map((match) => match[1]),
);
const expectedDemandUrls = new Set(
  landings
    .filter((landing) => landing.indexable)
    .map((landing) => `${site}/comprar-${landing.slug}`),
);
for (const url of sitemapDemandUrls) {
  if (!expectedDemandUrls.has(url)) {
    errors.push(`sitemap de demanda: URL órfã ${url}`);
  }
}
for (const url of expectedDemandUrls) {
  if (!sitemapDemandUrls.has(url)) {
    errors.push(`sitemap de demanda: URL ausente ${url}`);
  }
}

const comparisonPages = JSON.parse(
  readFileSync(join(root, "src/data/seo/comparisons.json"), "utf8"),
);

function validateComparator() {
  const label = "comparar";
  const canonical = `${site}/comparar`;
  const comparison = JSON.parse(
    readFileSync(join(root, "src/data/seo/comparison.json"), "utf8"),
  );
  const { title, description, h1 } = comparison;
  let html;
  try {
    html = readFileSync(
      join(root, "public/seo-static/page-comparar.html"),
      "utf8",
    );
  } catch {
    errors.push("comparar: HTML gerado ausente");
    return;
  }

  for (const [needle, problem] of [
    [`<title>${escapeHtml(title)}</title>`, "title incorreto"],
    [
      `<meta name="description" content="${escapeHtml(description)}" />`,
      "description incorreta",
    ],
    [`<link rel="canonical" href="${canonical}" />`, "canonical incorreto"],
    [`<meta property="og:url" content="${canonical}" />`, "og:url incorreto"],
    [`<h1>${escapeHtml(h1)}</h1>`, "H1 incorreto"],
    [
      `<p>${escapeHtml(comparison.intro)}</p>`,
      "introdução divergente do React",
    ],
    [
      `<h2 id="comparison-guide-title">${escapeHtml(comparison.guideTitle)}</h2>`,
      "título do guia divergente do React",
    ],
    [
      `<p>${escapeHtml(comparison.guideIntro)}</p>`,
      "introdução do guia divergente do React",
    ],
  ]) {
    if (occurrences(html, needle) !== 1) errors.push(`${label}: ${problem}`);
  }
  if ((html.match(/<h1\b/gi) || []).length !== 1) {
    errors.push("comparar: a página deve ter um único H1");
  }
  for (const criterion of comparison.criteria) {
    if (
      !html.includes(`<h3>${escapeHtml(criterion.title)}</h3>`) ||
      !html.includes(`<p>${escapeHtml(criterion.text)}</p>`)
    ) {
      errors.push(`comparar: critério do guia ausente (${criterion.title})`);
    }
  }
  for (const link of comparison.links) {
    if (
      !html.includes(
        `<a href="${site}${escapeHtml(link.path)}">${escapeHtml(link.label)}</a>`,
      )
    ) {
      errors.push(`comparar: link de pesquisa ausente (${link.path})`);
    }
  }
  const robots = html.match(/<meta\s+name=["']robots["'][^>]*>/gi) || [];
  const robotDirectives =
    robots.length === 1
      ? attributeValue(robots[0], "content")
          .toLowerCase()
          .split(",")
          .map((value) => value.trim())
      : [];
  if (
    robots.length !== 1 ||
    !["index", "follow", "max-image-preview:large"].every((directive) =>
      robotDirectives.includes(directive),
    ) ||
    robotDirectives.includes("noindex") ||
    robotDirectives.includes("nofollow")
  ) {
    errors.push("comparar: meta robots indexável inválida");
  }
  const schemas = parsedSchemas(html, label);
  const nodes = schemas.flatMap((schema) => schemaNodes(schema));
  const types = schemaTypes(schemas);
  for (const expected of [
    "Organization",
    "AutoDealer",
    "WebPage",
    "WebApplication",
    "BreadcrumbList",
  ]) {
    if (!types.has(expected))
      errors.push(`${label}: schema ${expected} ausente`);
  }
  validateOrganizationGraph(nodes, label);
  const webpage = nodes.find(
    (node) =>
      node["@type"] === "WebPage" && node["@id"] === `${canonical}#webpage`,
  );
  if (webpage?.mainEntity?.["@id"] !== `${canonical}#app`) {
    errors.push("comparar: WebPage não referencia o WebApplication");
  }
  if (webpage?.name !== h1 || webpage?.description !== description) {
    errors.push("comparar: dados da WebPage divergem do conteúdo visível");
  }
  if (types.has("FAQPage")) {
    errors.push("comparar: FAQPage sem perguntas e respostas visíveis");
  }
  if (
    anchorHrefs(html).filter((href) => href.startsWith(`${site}/veiculo/`))
      .length < 2
  ) {
    errors.push("comparar: exemplos/estoque real ausentes do HTML");
  }
  if (!anchorHrefs(html).includes(`${site}/seminovos`)) {
    errors.push("comparar: link para o estoque ausente");
  }
  for (const page of comparisonPages) {
    if (!anchorHrefs(html).includes(`${canonical}/${page.slug}`)) {
      errors.push(`comparar: link para o guia ausente (${page.slug})`);
    }
  }
  if (occurrences(sitemap, `<loc>${canonical}</loc>`) !== 1) {
    errors.push("comparar: URL ausente ou duplicada no sitemap");
  }
}

validateComparator();

function validateComparisonPages() {
  const expectedSlugs = [
    "jeep-compass-x-honda-hr-v",
    "chevrolet-tracker-x-hyundai-creta",
    "volkswagen-nivus-x-fiat-fastback",
    "volkswagen-tera-x-volkswagen-t-cross",
    "volkswagen-t-cross-x-hyundai-creta",
    "honda-hr-v-x-nissan-kicks",
    "jeep-renegade-x-volkswagen-t-cross",
    "byd-song-plus-x-gwm-haval-h6",
    "volkswagen-nivus-x-volkswagen-t-cross",
    "hyundai-creta-x-nissan-kicks",
    "chevrolet-tracker-x-volkswagen-t-cross",
    "honda-hr-v-x-hyundai-creta",
    "volkswagen-polo-x-hyundai-hb20",
    "volkswagen-polo-x-fiat-argo",
    "jeep-compass-x-volkswagen-taos",
    "byd-song-plus-x-byd-song-pro",
  ];
  if (
    comparisonPages.length !== expectedSlugs.length ||
    new Set(comparisonPages.map((page) => page.slug)).size !==
      expectedSlugs.length ||
    expectedSlugs.some(
      (slug) => !comparisonPages.some((page) => page.slug === slug),
    )
  ) {
    errors.push(
      "comparações: preservar os confrontos permanentes e seus slugs únicos",
    );
  }
  for (const page of comparisonPages) {
    const canonical = `${site}/comparar/${page.slug}`;
    let html;
    try {
      html = readFileSync(
        join(root, `public/seo-static/comparison-${page.slug}.html`),
        "utf8",
      );
    } catch {
      errors.push(`${page.slug}: HTML da comparação ausente`);
      continue;
    }
    for (const value of [
      `<title>${escapeHtml(page.title)}</title>`,
      `<meta name="description" content="${escapeHtml(page.description)}" />`,
      `<link rel="canonical" href="${canonical}" />`,
      `<meta property="og:url" content="${canonical}" />`,
      `<h1>${escapeHtml(page.h1)}</h1>`,
      `<p>${escapeHtml(page.intro)}</p>`,
      `<p>${escapeHtml(page.stockNote)}</p>`,
    ]) {
      if (occurrences(html, value) !== 1) {
        errors.push(
          `${page.slug}: metadado ou conteúdo principal divergente (${value})`,
        );
      }
    }
    if (
      occurrences(html, 'rel="canonical"') !== 1 ||
      (html.match(/<h1\b/gi) || []).length !== 1
    ) {
      errors.push(`${page.slug}: preservar H1 e canonical únicos`);
    }
    for (const value of [
      ...page.sections.flatMap((section) => [section.title, section.text]),
      ...page.checks,
    ]) {
      if (!html.includes(escapeHtml(value))) {
        errors.push(`${page.slug}: conteúdo editorial ausente (${value})`);
      }
    }
    const robots = html.match(/<meta\s+name=["']robots["'][^>]*>/gi) || [];
    const directives =
      robots.length === 1
        ? attributeValue(robots[0], "content")
            .toLowerCase()
            .split(",")
            .map((value) => value.trim())
        : [];
    if (
      !directives.includes("index") ||
      !directives.includes("follow") ||
      directives.includes("noindex") ||
      directives.includes("nofollow")
    ) {
      errors.push(
        `${page.slug}: guia deve permanecer indexável com ou sem estoque`,
      );
    }
    const hrefs = anchorHrefs(html);
    for (const destination of [
      `${site}/comparar`,
      `${site}/seminovos`,
      ...comparisonPages
        .filter((other) => other.slug !== page.slug)
        .map((other) => `${site}/comparar/${other.slug}`),
    ]) {
      if (!hrefs.includes(destination)) {
        errors.push(`${page.slug}: link de navegação ausente (${destination})`);
      }
    }
    const schemas = parsedSchemas(html, page.slug);
    const nodes = schemas.flatMap((schema) => schemaNodes(schema));
    const types = schemaTypes(schemas);
    const webpage = nodes.find((node) => node["@type"] === "WebPage");
    const breadcrumb = nodes.find((node) => node["@type"] === "BreadcrumbList");
    if (
      webpage?.url !== canonical ||
      webpage?.name !== page.h1 ||
      webpage?.description !== page.description ||
      webpage?.isPartOf?.["@id"] !== `${site}/comparar#webpage`
    ) {
      errors.push(`${page.slug}: WebPage divergente da comparação publicada`);
    }
    if (breadcrumb?.itemListElement?.at(-1)?.item !== canonical) {
      errors.push(`${page.slug}: breadcrumb deve terminar no confronto atual`);
    }
    if (types.has("FAQPage")) {
      errors.push(`${page.slug}: FAQPage sem perguntas e respostas visíveis`);
    }
    validateOrganizationGraph(nodes, page.slug);
    const stockState = html.match(/data-comparison-stock="([^"]+)"/)?.[1];
    if (!["complete", "partial", "empty"].includes(stockState)) {
      errors.push(`${page.slug}: estado da seleção do estoque ausente`);
    } else if (stockState === "complete") {
      if (
        occurrences(html, "data-comparison-vehicle=") !== 2 ||
        !html.includes("<table>")
      ) {
        errors.push(
          `${page.slug}: par completo precisa de dois carros e tabela`,
        );
      }
    } else if (
      html.includes("<table>") ||
      !html.includes("anunciadas para formar este par")
    ) {
      errors.push(
        `${page.slug}: estoque incompleto precisa de nota honesta sem tabela fictícia`,
      );
    }
    if (occurrences(sitemap, `<loc>${canonical}</loc>`) !== 1) {
      errors.push(`${page.slug}: URL ausente ou duplicada no sitemap`);
    }
  }
}

validateComparisonPages();

const regionsHub = readFileSync(
  join(root, "public/seo-static/regions-hub.html"),
  "utf8",
);
validateRegionalTradeChange(regionsHub, "hub regional");
const hubHrefs = anchorHrefs(regionsHub);
for (const city of cities) {
  for (const route of [
    `${site}/seminovos-${city.slug}`,
    `${site}/vender-carro-${city.slug}`,
  ]) {
    if (occurrences(hubHrefs.join("\n"), route) !== 1) {
      errors.push(`hub regional: ${route} precisa aparecer exatamente uma vez`);
    }
  }
}

if (!footerSource.includes("priorityCityPages")) {
  errors.push("footer: seleção curta de mercados prioritários ausente");
}
if (footerSource.includes('to="/vender-carro-{$citySlug}"')) {
  errors.push("footer: não deve repetir todas as páginas regionais de venda");
}
for (const storeId of ["loja-1", "loja-2"]) {
  if (occurrences(contactSource, `id="${storeId}"`) !== 1) {
    errors.push(`contato: fragmento #${storeId} ausente ou duplicado`);
  }
}
if (locationSource.includes("id={`loja-${loja.id}`}")) {
  errors.push("localização: fragments de loja duplicados fora de /contato");
}

const expectedRegionalUrls = new Set(
  cities.flatMap((city) => [
    `${site}/seminovos-${city.slug}`,
    `${site}/vender-carro-${city.slug}`,
  ]),
);
const prefixedContentUrls = new Set(
  contentPages
    .map((page) => `${site}/${page.slug}`)
    .filter(
      (url) =>
        url.startsWith(`${site}/seminovos-`) ||
        url.startsWith(`${site}/vender-carro-`),
    ),
);
const sitemapRegionalUrls = new Set(
  [
    ...sitemap.matchAll(
      /<loc>(https:\/\/www\.netcarmultimarcas\.com\.br\/(seminovos|vender-carro)-([^<]+))<\/loc>/g,
    ),
  ]
    .map((match) => match[1])
    .filter((url) => !prefixedContentUrls.has(url)),
);
for (const url of expectedRegionalUrls) {
  if (!sitemapRegionalUrls.has(url))
    errors.push(`sitemap regional: URL ausente ${url}`);
}
for (const url of sitemapRegionalUrls) {
  if (!expectedRegionalUrls.has(url))
    errors.push(`sitemap regional: URL órfã ${url}`);
  if (/[?#]|\/$/.test(url))
    errors.push(`sitemap regional: URL não canônica ${url}`);
}

if (
  sitemap.includes("<loc>https://www.netcarmultimarcas.com.br/index.php</loc>")
) {
  errors.push("sitemap não pode conter /index.php");
}

for (const slug of [
  "canoas",
  "sapucaia-do-sul",
  "sao-leopoldo",
  "novo-hamburgo",
  "cachoeirinha",
  "gravatai",
  "porto-alegre",
  "estancia-velha",
]) {
  if (!crawlerHome.includes(`/seminovos-${slug}`)) {
    errors.push(`home do crawler sem prioridade regional para ${slug}`);
  }
}

for (const match of sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(match[1])) {
    errors.push(`lastmod inválido no sitemap: ${match[1]}`);
  }
}

const expointer = JSON.parse(
  readFileSync(join(root, "src/data/seo/expointer.json"), "utf8"),
);
const expointerHtml = readFileSync(
  join(root, "public/seo-static/page-expointer-esteio.html"),
  "utf8",
);
const expointerUrl = `${site}/${expointer.slug}`;
for (const value of [
  expointer.title,
  expointer.description,
  expointer.h1,
  expointer.intro,
  expointer.event.dates,
  expointer.event.hours,
  expointer.hoursNote,
  expointer.locationNote,
  ...expointer.benefits.flatMap((item) => [item.title, item.text]),
  ...expointer.faq.flatMap((item) => [item.q, item.a]),
]) {
  if (!expointerHtml.includes(escapeHtml(value))) {
    errors.push(`Expointer: conteúdo da fonte ausente no HTML: ${value}`);
  }
}
if (
  occurrences(expointerHtml, "<h1") !== 1 ||
  !expointerHtml.includes(`rel="canonical" href="${expointerUrl}"`)
) {
  errors.push("Expointer: H1 único ou canonical ausente");
}
if (
  occurrences(sitemap, `<loc>${expointerUrl}</loc>`) !== 1 ||
  !hubHrefs.includes(expointerUrl)
) {
  errors.push("Expointer: sitemap ou link de descoberta no hub ausente");
}
const expointerHrefs = anchorHrefs(expointerHtml).map((href) =>
  href.replace(/&amp;/g, "&"),
);
for (const officialUrl of [
  expointer.event.officialUrl,
  expointer.event.accessUrl,
]) {
  if (!expointerHrefs.includes(officialUrl))
    errors.push(`Expointer: fonte oficial ausente ${officialUrl}`);
}
for (const store of expointer.stores) {
  const expectedRoute = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(expointer.origin)}&destination=${encodeURIComponent(store.address)}&travelmode=driving`;
  if (!expointerHrefs.includes(expectedRoute))
    errors.push(`Expointer: rota ausente para ${store.name}`);
}
const expointerSchemas = parsedSchemas(expointerHtml, "Expointer");
if (JSON.stringify(expointerSchemas).includes('"@type":"Event"')) {
  errors.push(
    "Expointer: página da loja não deve declarar organização do evento",
  );
}

function charLength(value) {
  return Array.from(String(value || "")).length;
}
function checkSnippet(label, title, description) {
  if (title && charLength(title) > 60) {
    errors.push(`${label}: title com ${charLength(title)} caracteres (${title})`);
  }
  if (description && charLength(description) > 160) {
    errors.push(
      `${label}: description com ${charLength(description)} caracteres`,
    );
  }
}
for (const city of cities) {
  checkSnippet(`Cidade ${city.slug}`, city.title, city.description);
  if (city.sell) {
    checkSnippet(`Venda ${city.slug}`, city.sell.title, city.sell.description);
  }
}
for (const page of contentPages) {
  checkSnippet(`Página ${page.slug}`, page.title, page.description);
}
for (const post of [...manualPosts, ...autoPosts]) {
  checkSnippet(`Blog ${post.slug}`, post.title, post.description);
}
for (const [slug, guide] of Object.entries(MODEL_BUYER_GUIDES)) {
  checkSnippet(`Guia ${slug}`, guide.title, guide.description);
}
for (const landing of landings) {
  checkSnippet(`Landing ${landing.slug}`, landing.title, landing.description);
}
const blogHubTitle = "Blog de seminovos na Grande Porto Alegre | Netcar";
for (const source of [
  crawlerHome,
  readFileSync(join(root, "public/index.php"), "utf8"),
  readFileSync(join(root, "src/modules/blog/pages/BlogPage.tsx"), "utf8"),
]) {
  if (
    !source.includes(blogHubTitle) ||
    source.includes("Netcar - Blog de Seminovos")
  ) {
    errors.push("Blog: title do índice ainda usa o formato antigo");
    break;
  }
}
const privacyHtml = readFileSync(
  join(root, "public/seo-static/page-privacidade.html"),
  "utf8",
);
if (!privacyHtml.includes("<h1>Seus dados, sem letra miúda</h1>")) {
  errors.push("Privacidade: HTML do bot sem o H1 da página");
}
if (!privacyHtml.includes('<meta name="twitter:card" content="summary_large_image" />')) {
  errors.push("Páginas estáticas SEO devem emitir meta twitter:card");
}
const sampleBlogPost = manualPosts[0];
if (sampleBlogPost) {
  const sampleBlogHtml = readFileSync(
    join(root, `public/seo-static/blog-${sampleBlogPost.slug}.html`),
    "utf8",
  );
  if (!sampleBlogHtml.includes('<meta property="og:type" content="article" />')) {
    errors.push(`Blog ${sampleBlogPost.slug}: HTML estático deve emitir og:type article`);
  }
  if (!sampleBlogHtml.includes('<meta property="article:published_time"')) {
    errors.push(`Blog ${sampleBlogPost.slug}: HTML estático deve emitir article:published_time`);
  }
}
try {
  const llmsTxt = readFileSync(join(root, "public/llms.txt"), "utf8");
  for (const requiredUrl of [
    `${site}/seminovos`,
    `${site}/comparar`,
    `${site}/como-selecionamos-nossos-carros`,
    `${site}/seminovos-porto-alegre`,
    `${site}/financiamento`,
    `${site}/sitemap.xml`,
  ]) {
    if (!llmsTxt.includes(requiredUrl)) {
      errors.push(`llms.txt: link obrigatório ausente (${requiredUrl})`);
    }
  }
} catch {
  errors.push("llms.txt ausente em public/llms.txt");
}

if (errors.length) {
  console.error("SEO gerado inválido:\n");
  for (const error of [...new Set(errors)]) console.error(`- ${error}`);
  process.exit(1);
}

console.log(
  `SEO gerado válido: ${cities.length} páginas regionais de compra, ${cities.filter((city) => city.sell).length} de venda, ${landings.length} landings transacionais, comparador e ${comparisonPages.length} guias de comparação.`,
);
