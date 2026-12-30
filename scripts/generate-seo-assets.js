#!/usr/bin/env node

/**
 * Gera sitemap.xml e HTML estático para crawlers (blog + páginas locais).
 * Roda no postbuild antes do deploy.
 */

import { readFileSync, mkdirSync, readdirSync, unlinkSync } from "fs";
import { join, dirname, resolve } from "path";
import { fileURLToPath } from "url";
import { writeTextFile } from "./lib/write-text-file.js";
import { resolvePageLastmod } from "./lib/page-lastmod.js";
import { factoryWarrantyCatalogFromApi } from "./lib/factory-warranty-catalog.js";
import { sanitizeVehicleImages } from "../src/lib/vehicleImagePolicy.mjs";
import { resolveLandingParagraphs, resolveLandingFaq, resolveModelSearchContact } from "../src/lib/landingStockCopy.mjs";
import { privacyPage } from "../src/data/legal/privacy.mjs";
import { regionalTradeChange, splitTradeChangeMention, tradeChangeParagraphIndex } from "../src/lib/tradeChangeMention.mjs";
import { relatedReading } from "../src/lib/blogRelated.mjs";
import { matchesLandingModel } from "../src/lib/landingModelMatch.mjs";
import { compareGalleryThenPrice, compareStockPrice, isAutomaticFamilyFilter, isAutomaticTransmission, isGalleryFirstLanding, isPriceSelection, priceSelectionPath } from "../src/lib/stockPriceSelection.mjs";
import { regionalOffer, regionalStock } from "../src/lib/regionalOffers.mjs";
import { selectPortoAlegreStock } from "../src/lib/portoAlegreStock.mjs";
import {
  homeHeroRotationDay,
  selectHomeHeroVehicles,
} from "../src/lib/homeHeroSelection.mjs";
import {
  fetchVehicleSitemapUrls,
  generateVehicleSlug,
  vehicleSitemapUrlsFromVehicles,
} from "./lib/vehicle-sitemap-urls.js";
import {
  readSeoBuildStockSnapshot,
} from "./lib/seo-stock-cache.js";
import {
  configureSeoStockNetwork,
  fetchCompleteSeoStock,
  validateSeoStockVehicles,
} from "./lib/seo-stock-source.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, "..");
const publicDir = join(rootDir, "public");
const seoStaticDir = join(publicDir, "seo-static");
const merchandisingConfig = JSON.parse(
  readFileSync(
    join(rootDir, "src", "data", "vehicle-merchandising.json"),
    "utf8",
  ),
);
const merchandisingProfiles = new Map(
  (merchandisingConfig.profiles || []).map((profile) => [
    String(profile.id),
    profile,
  ]),
);
const minimumManualMerchandisingPriority = Math.min(
  ...(merchandisingConfig.profiles || [])
    .map((profile) => Number(profile.priority))
    .filter((priority) => Number.isFinite(priority) && priority > 0),
);

function automaticLowMileagePriority(km) {
  const rawPriority = 25 + Math.round((25_000 - km) / 1_000);
  const manualCeiling = Number.isFinite(minimumManualMerchandisingPriority)
    ? Math.max(1, minimumManualMerchandisingPriority - 1)
    : rawPriority;
  return Math.min(rawPriority, manualCeiling);
}

function merchandisingInteger(value) {
  if (value === null || value === undefined || String(value).trim() === "") {
    return "";
  }
  const number = Number(value);
  return Number.isFinite(number) && number > 0
    ? Math.round(number).toLocaleString("pt-BR")
    : "";
}

function resolveMerchandisingTemplate(template, vehicle) {
  if (!template) return undefined;
  const values = {
    km: merchandisingInteger(vehicle?.km),
    year: merchandisingInteger(vehicle?.ano ?? vehicle?.year).replace(
      /\./g,
      "",
    ),
    power: merchandisingInteger(vehicle?.potencia),
  };
  const keys = Array.from(
    String(template).matchAll(/\{(km|year|power)\}/g),
    (match) => match[1],
  );
  if (keys.some((key) => !values[key])) return undefined;
  const resolved = String(template).replace(
    /\{(km|year|power)\}/g,
    (_, key) => values[key],
  );
  if (/\{[^}]+\}/.test(resolved)) return undefined;
  return resolved.replace(/\s+/g, " ").trim() || undefined;
}

function resolveVehicleMerchandising(vehicle) {
  const profile = merchandisingProfiles.get(String(vehicle?.id || ""));
  if (!profile) {
    const km = Number(vehicle?.km);
    const lowMileagePriority =
      Number.isFinite(km) && km > 0 && km < 25_000
        ? automaticLowMileagePriority(km)
        : 0;
    return {
      priority: lowMileagePriority,
      cardLabel:
        lowMileagePriority > 0
          ? `APENAS ${Math.round(km).toLocaleString("pt-BR")} KM`
          : undefined,
    };
  }
  return {
    priority: Number(profile.priority || 0),
    cardLabel: resolveMerchandisingTemplate(profile.cardTemplate, vehicle),
    heroLabel: resolveMerchandisingTemplate(profile.heroTemplate, vehicle),
  };
}

const SITE = "https://www.netcarmultimarcas.com.br";
const expointerPage = JSON.parse(
  readFileSync(join(rootDir, "src/data/seo/expointer.json"), "utf8"),
);
const regionalSelection = JSON.parse(
  readFileSync(join(rootDir, "src/data/seo/regional-selection.json"), "utf8"),
);
const regionalCustomerProof = JSON.parse(
  readFileSync(join(rootDir, "src/data/seo/regional-customer-proof.json"), "utf8"),
);
const STOCK_API_URL =
  process.env.NETCAR_SEO_STOCK_API_URL ||
  `${SITE}/api/v1/veiculos.php?limit=500`;
const WHATSAPP_IAN = "5551997293118";
const today = new Date().toISOString().slice(0, 10);

const SITE_WHATSAPP_PREFIX = "Estava olhando o site da Netcar e";

function siteWhatsAppMessage(body) {
  const trimmed = body.trim();
  if (!trimmed) {
    return `${SITE_WHATSAPP_PREFIX} gostaria de mais informações.`;
  }
  if (trimmed.startsWith(SITE_WHATSAPP_PREFIX)) {
    return trimmed.endsWith(".") ? trimmed : `${trimmed}.`;
  }
  const normalized = trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
  return `${SITE_WHATSAPP_PREFIX} ${normalized.endsWith(".") ? normalized : `${normalized}.`}`;
}

function cityWhatsAppLink(cityName, intent = "buy") {
  const text = siteWhatsAppMessage(
    intent === "sell"
      ? `vi a página da Netcar para ${cityName} e quero vender meu carro para a Netcar.`
      : `vi a página da Netcar para ${cityName} e estou procurando um seminovo.`,
  );
  return `https://wa.me/${WHATSAPP_IAN}?text=${encodeURIComponent(text)}`;
}

function landingWhatsAppLink(name) {
  const text = siteWhatsAppMessage(
    `estou procurando um ${name} seminovo em Esteio.`,
  );
  return `https://wa.me/${WHATSAPP_IAN}?text=${encodeURIComponent(text)}`;
}

function comparatorWhatsAppLink() {
  const text = siteWhatsAppMessage(
    "quero ajuda para comparar os seminovos que escolhi.",
  );
  return `https://wa.me/${WHATSAPP_IAN}?text=${encodeURIComponent(text)}`;
}

// Gera config PHP a partir do .env.production, para o index.php não duplicar
// a URL da API. O .env não vai para o servidor; este arquivo gerado vai.
try {
  const envFile = readFileSync(join(rootDir, ".env.production"), "utf-8");
  const apiBaseMatch = envFile.match(/^VITE_API_BASE_URL=(.+)$/m);
  const apiBaseUrl = apiBaseMatch
    ? apiBaseMatch[1].trim().replace(/^["']|["']$/g, "")
    : "";
  if (apiBaseUrl) {
    writeTextFile(
      join(publicDir, "netcar-config.php"),
      `<?php\n// Gerado no build a partir de .env.production — nao editar manualmente.\ndefine('NETCAR_API_BASE_URL', '${apiBaseUrl.replace(/'/g, "\\'")}');\n`,
    );
    console.log(`netcar-config.php gerado (API: ${apiBaseUrl})`);
  }
} catch {
  console.warn(
    "Aviso: .env.production não encontrado; netcar-config.php não gerado.",
  );
}

// Quem assina o blog. Antes o author era a própria Netcar Multimarcas, o que
// não diz nada sobre quem escreve nem sob qual critério: texto sem responsável
// identificável é o que o Google separa de conteúdo com supervisão editorial.
// A url aponta para a página que descreve o processo, incluindo o uso de
// geração automática a partir do estoque.
const EDITORIAL_AUTHOR = {
  "@type": "Organization",
  name: "Equipe editorial Netcar",
  url: `${SITE}/politica-editorial`,
};

function formatDateBr(isoDate) {
  const [year, month, day] = String(isoDate).split("-");
  return `${day}/${month}/${year}`;
}

// Entidade institucional + um LocalBusiness por endereço físico. Mantém o
// mesmo grafo de seo_org_schema() e do JSON-LD inicial em index.html.
const OPENING_HOURS_SCHEMA = [
  {
    "@type": "OpeningHoursSpecification",
    dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    opens: "09:00",
    closes: "18:00",
  },
  {
    "@type": "OpeningHoursSpecification",
    dayOfWeek: "Saturday",
    opens: "09:00",
    closes: "16:30",
  },
];

const ORG_ROOT_SCHEMA = {
  "@type": "Organization",
  "@id": `${SITE}/#organization`,
  name: "Netcar Multimarcas",
  alternateName: "Netcar Veículos",
  legalName: "R&C Veículos Ltda",
  taxID: "02.237.969/0001-06",
  foundingDate: "1997",
  description:
    "Revenda de carros seminovos em Esteio/RS para toda a Região Metropolitana de Porto Alegre. 2 lojas na Av. Presidente Vargas, garantia, vistoria e financiamento.",
  url: SITE,
  logo: {
    "@type": "ImageObject",
    "@id": `${SITE}/#logo`,
    url: `${SITE}/images/Logotipo7_1768863597989.png`,
  },
  brand: {
    "@type": "Brand",
    "@id": `${SITE}/#brand`,
    name: "Netcar Multimarcas",
    logo: { "@id": `${SITE}/#logo` },
  },
  image: [`${SITE}/images/loja1.jpg`, `${SITE}/images/loja2.jpg`],
  email: "contato@netcarmultimarcas.com.br",
  subOrganization: [{ "@id": `${SITE}/#loja-1` }, { "@id": `${SITE}/#loja-2` }],
  sameAs: [
    "https://www.instagram.com/netcar_rc",
    "https://www.facebook.com/NetcarRC",
  ],
};

const ORG_SCHEMA = {
  "@context": "https://schema.org",
  "@graph": [
    ORG_ROOT_SCHEMA,
    {
      "@type": "AutoDealer",
      "@id": `${SITE}/#loja-1`,
      name: "Netcar Multimarcas",
      branchCode: "Loja1",
      url: `${SITE}/contato#loja-1`,
      image: `${SITE}/images/loja1.jpg`,
      logo: { "@id": `${SITE}/#logo` },
      telephone: "+55-51-3473-7900",
      email: "contato@netcarmultimarcas.com.br",
      parentOrganization: { "@id": `${SITE}/#organization` },
      address: {
        "@type": "PostalAddress",
        streetAddress: "Av. Presidente Vargas, 740",
        addressLocality: "Esteio",
        addressRegion: "RS",
        postalCode: "93260-490",
        addressCountry: "BR",
      },
      geo: {
        "@type": "GeoCoordinates",
        latitude: -29.8380385,
        longitude: -51.1702399,
      },
      hasMap: "https://maps.google.com/maps?cid=9144067949621682127",
      openingHoursSpecification: OPENING_HOURS_SCHEMA,
      priceRange: "R$ 40.000 - R$ 300.000",
    },
    {
      "@type": "AutoDealer",
      "@id": `${SITE}/#loja-2`,
      name: "Netcar Multimarcas - Loja 2",
      branchCode: "Loja2",
      url: `${SITE}/contato#loja-2`,
      image: `${SITE}/images/loja2.jpg`,
      logo: { "@id": `${SITE}/#logo` },
      telephone: "+55-51-3033-3900",
      email: "contato@netcarmultimarcas.com.br",
      parentOrganization: { "@id": `${SITE}/#organization` },
      address: {
        "@type": "PostalAddress",
        streetAddress: "Av. Presidente Vargas, 1106",
        addressLocality: "Esteio",
        addressRegion: "RS",
        postalCode: "93260-048",
        addressCountry: "BR",
      },
      geo: {
        "@type": "GeoCoordinates",
        latitude: -29.8411446,
        longitude: -51.1721442,
      },
      hasMap: "https://maps.google.com/maps?cid=10839197980729051544",
      openingHoursSpecification: OPENING_HOURS_SCHEMA,
      priceRange: "R$ 40.000 - R$ 300.000",
    },
  ],
};

function faqSchema(faq) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

// Trilha Home > seção > página. Ajuda o Google a entender a hierarquia e pode
// renderizar breadcrumb no resultado no lugar da URL crua.
function breadcrumbSchema(items, id) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    ...(id ? { "@id": id } : {}),
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

function regionalPageSchema(city, variant, canonical) {
  const isBuy = variant === "buy";
  const page = isBuy ? city : city.sell;
  return {
    "@context": "https://schema.org",
    "@type": isBuy ? "CollectionPage" : "WebPage",
    "@id": `${canonical}#webpage`,
    url: canonical,
    name: page.h1,
    description: page.description,
    inLanguage: "pt-BR",
    isPartOf: {
      "@type": "CollectionPage",
      "@id": `${SITE}/regioes-atendidas#webpage`,
      url: `${SITE}/regioes-atendidas`,
      name: "Regiões atendidas pela Netcar",
    },
    breadcrumb: { "@id": `${canonical}#breadcrumb` },
    mainEntity: { "@id": `${canonical}#service` },
  };
}

function regionalServiceSchema(city, variant, canonical) {
  const isBuy = variant === "buy";
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${canonical}#service`,
    name: isBuy
      ? `Atendimento para compra de seminovos para ${city.name}`
      : `Pré-avaliação de carro para clientes de ${city.name}`,
    serviceType: isBuy
      ? "Pesquisa online e atendimento para compra presencial de carro seminovo"
      : "Pré-avaliação remota e compra presencial de veículo usado",
    areaServed: { "@type": "City", name: city.name },
    provider: { "@id": `${SITE}/#organization` },
    availableChannel: {
      "@type": "ServiceChannel",
      serviceUrl: canonical,
      availableLanguage: "pt-BR",
    },
  };
}

const HOME_CRUMB = { name: "Home", url: SITE };

const manualBlogPosts = JSON.parse(
  readFileSync(join(rootDir, "src/data/seo/blog-posts.json"), "utf-8"),
);
let autoBlogPosts = [];
try {
  autoBlogPosts = JSON.parse(
    readFileSync(join(rootDir, "src/data/seo/blog-auto.json"), "utf-8"),
  );
} catch {
  /* sem posts automáticos ainda */
}
// Manuais têm prioridade no slug
const blogPosts = [
  ...manualBlogPosts,
  ...autoBlogPosts.filter(
    (a) => !manualBlogPosts.some((m) => m.slug === a.slug),
  ),
];
// O índice PHP usa os mesmos artigos e a mesma ordem do BlogPage, sem
// depender do JavaScript nem copiar manualmente uma lista que envelhece.
writeTextFile(
  join(publicDir, "seo", "blog-index.json"),
  `${JSON.stringify(
    [...blogPosts]
      .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))
      .map(({ slug, title, description, publishedAt, readMinutes }) => ({
        slug,
        title,
        description,
        publishedAt,
        readMinutes,
      })),
    null,
    2,
  )}\n`,
);
const cities = JSON.parse(
  readFileSync(join(rootDir, "src/data/seo/cities.json"), "utf-8"),
);
const regionalFocus = JSON.parse(
  readFileSync(join(rootDir, "src/data/seo/regional-focus.json"), "utf-8"),
);
const regionalFocusSlugs = regionalFocus.citySlugs;
ORG_ROOT_SCHEMA.areaServed = [
  { "@type": "City", name: "Esteio" },
  ...cities.map((city) => ({ "@type": "City", name: city.name })),
  {
    "@type": "AdministrativeArea",
    name: "Região Metropolitana de Porto Alegre",
  },
];
writeTextFile(
  join(publicDir, "seo", "cities.json"),
  `${JSON.stringify(
    cities.map((city) => city.name),
    null,
    2,
  )}\n`,
);
let landings = [];
try {
  landings = JSON.parse(
    readFileSync(join(rootDir, "src/data/seo/landings.json"), "utf-8"),
  );
} catch {
  console.warn(
    "Aviso: landings.json não encontrado; landings de marca/categoria ignoradas.",
  );
}
writeTextFile(
  join(publicDir, "seo", "landings.json"),
  `${JSON.stringify(landings, null, 2)}\n`,
);
let contentPages = [];
try {
  contentPages = JSON.parse(
    readFileSync(join(rootDir, "src/data/seo/content-pages.json"), "utf-8"),
  );
} catch {
  console.warn("Aviso: content-pages.json não encontrado.");
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function regionalTradeChangeHtml(keepFormOpen = false) {
  const target = keepFormOpen ? ' target="_blank" rel="noopener noreferrer"' : "";
  const suffix = keepFormOpen ? " (nova aba)" : "";
  return `<div data-regional-trade-change><p><a href="${SITE}${regionalTradeChange.href}" data-regional-action="simulate_trade_change"${target}>${escapeHtml(regionalTradeChange.label)}${suffix}</a></p><p>${escapeHtml(regionalTradeChange.text)}</p></div>`;
}

function tradeChangeMentionHtml(text) {
  const parts = splitTradeChangeMention(text);
  if (!parts) return escapeHtml(text);
  const [before, mention, after] = parts.map(escapeHtml);
  return `${before}<a href="${SITE}/troca-com-troco">${mention}</a>${after}`;
}

function liveShowcaseMarker(config, html) {
  const encoded = Buffer.from(JSON.stringify({ version: 1, ...config }), "utf8").toString("base64");
  return `<!--netcar:showcase:${encoded}:start-->${html}<!--netcar:showcase:end-->`;
}

function editorialVehicleIds(cars) {
  return cars.map((car) => {
    const url = new URL(car.url, SITE);
    const match = url.pathname.match(/^\/veiculo\/(?:[a-z0-9]+-)*([1-9]\d*)\/?$/i);
    if (url.origin !== SITE || !match) throw new Error("Invalid editorial stock URL");
    return match[1];
  });
}

function renderSections(sections, liveCars = false, tradeParagraph = -1) {
  return sections
    .map((section, index) => {
      if (section.type === "h2") {
        return `<h2>${escapeHtml(section.text)}</h2>`;
      }
      if (section.type === "p") {
        return `<p>${index === tradeParagraph ? tradeChangeMentionHtml(section.text) : escapeHtml(section.text)}</p>`;
      }
      if (section.type === "ul" && section.items) {
        return `<ul>${section.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
      }
      if (section.type === "ol" && section.items) {
        return `<ol>${section.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ol>`;
      }
      if (section.type === "cars" && section.cars) {
        const availableCars = section.cars.filter((car) => car.available !== false);
        const html = availableCars.length === 0 ? "" : `<div class="blog-cars">${availableCars
          .map((car) => {
            const specs = [car.ano, car.km, car.cambio]
              .filter(Boolean)
              .map(escapeHtml)
              .join(" &middot; ");
            const img = car.img
              ? `<img src="${escapeHtml(car.img)}" alt="${escapeHtml(car.stockImageAlt || car.modelo)}" loading="lazy" />`
              : "";
            const preco = car.preco
              ? `<strong>${escapeHtml(car.preco)}</strong>`
              : "";
            const selo = car.destaque
              ? `<span class="selo">${escapeHtml(car.destaque)}</span>`
              : "";
            return `<a class="blog-car" href="${escapeHtml(car.url)}">${img}<span class="blog-car__info"><b>${escapeHtml(car.modelo)}</b><small>${specs}</small>${preco}${selo}</span></a>`;
          })
          .join("")}</div>`;
        return liveCars
          ? liveShowcaseMarker({ mode: "ids", ids: editorialVehicleIds(section.cars), limit: section.cars.length }, html)
          : html;
      }
      return "";
    })
    .join("\n");
}

// Estoque real para as vitrines das landings de cidade/marca. Sem isso, as
// páginas que o crawler recebe falam da cidade mas não mostram nenhum carro —
// nem geram link interno para as fichas.
async function fetchStock() {
  const buildSnapshot = readSeoBuildStockSnapshot(rootDir, {
    includeSold: true,
  });
  if (buildSnapshot?.source === "api-complete") {
    validateSeoStockVehicles(buildSnapshot.vehicles, { rootDir });
    return buildSnapshot.vehicles;
  }
  if (process.env.NETCAR_REUSE_SEO_BUILD_STOCK === "1") {
    throw new Error(
      "Estoque SEO: snapshot completo da reconciliação ausente ou expirado; build interrompido",
    );
  }
  const accepted = await fetchCompleteSeoStock({ rootDir, apiUrl: STOCK_API_URL });
  return accepted.vehicles;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  configureSeoStockNetwork();
}
const completeStock = (await fetchStock()).map(sanitizeVehicleImages);
// Todas as vitrines SEO continuam transacionais. O conjunto completo existe
// apenas para o showroom humano de /seminovos e nunca alimenta sitemap,
// landings, Home, comparador ou feeds.
const stock = completeStock.filter((vehicle) => Number(vehicle.valor) > 0);
const showroomStock = [
  ...stock,
  ...completeStock.filter((vehicle) => Number(vehicle.valor) <= 0),
];

function normalizedFilterValue(value) {
  return String(value || "")
    .trim()
    .toLocaleUpperCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function resolvedVehicleCategory(vehicle) {
  const brand = normalizedFilterValue(vehicle.marca);
  const model = normalizedFilterValue(vehicle.modelo || vehicle.name);
  if (/\b(RENEGADE|KICKS)\b/.test(model)) return "SUV";
  if (brand === "HONDA" && /^CITY\b/.test(model) && !/\bHATCH\b/.test(model)) {
    return "SEDAN";
  }
  return normalizedFilterValue(vehicle.categoria);
}

/** Mantém exatamente o mesmo contrato de filtros da landing React. */
function matchesLandingFilters(vehicle, filters = {}) {
  const price = Number(vehicle.valor || vehicle.price || 0);
  if (
    filters.marca &&
    normalizedFilterValue(vehicle.marca) !==
      normalizedFilterValue(filters.marca)
  )
    return false;
  if (
    filters.modelo &&
    !matchesLandingModel(vehicle.modelo || vehicle.name, filters.modelo, vehicle.marca)
  )
    return false;
  if (
    filters.categoria &&
    resolvedVehicleCategory(vehicle) !==
      normalizedFilterValue(filters.categoria)
  )
    return false;
  if (
    filters.cambio &&
    (isAutomaticFamilyFilter(filters.cambio) ? !isAutomaticTransmission(vehicle.cambio) :
      normalizedFilterValue(vehicle.cambio) !== normalizedFilterValue(filters.cambio))
  )
    return false;
  if (
    filters.combustivel &&
    normalizedFilterValue(vehicle.combustivel) !==
      normalizedFilterValue(filters.combustivel)
  )
    return false;
  if (filters.precoMin !== undefined && price < filters.precoMin) return false;
  if (filters.precoMax !== undefined && price > filters.precoMax) return false;
  return price > 0;
}

function normalizeBootstrapImage(raw) {
  if (!raw) return "";
  const value = String(raw)
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\.\/+/, "");
  if (/^https?:\/\//i.test(value)) return value.replace(/^http:/i, "https:");
  return `${SITE}/${value.replace(/^\/+/, "")}`;
}

// O endpoint completo do estoque passa perto de 1 MB. Entregar no HTML apenas os
// campos usados no primeiro paint elimina a espera pela API sem expor chassi,
// Renavam ou observações administrativas. O React atualiza os detalhes depois,
// fora da janela crítica do LCP.
function toBootstrapVehicle(vehicle) {
  const thumb = Array.isArray(vehicle?.imagens?.thumb)
    ? vehicle.imagens.thumb.slice(0, 1).map(normalizeBootstrapImage)
    : [];
  const siteImages = vehicle?.imagens_site || {};
  const merchandising = resolveVehicleMerchandising(vehicle);

  return {
    id: String(vehicle.id),
    name: [vehicle.marca, vehicle.modelo].filter(Boolean).join(" "),
    slug: String(vehicle.link || vehicle.id),
    price: Number(vehicle.valor || 0),
    preco_com_troca: Number(vehicle.preco_com_troca || 0),
    year: Number(vehicle.ano || 0),
    anoFabricacao: vehicle.ano_fabricacao
      ? Number(vehicle.ano_fabricacao)
      : undefined,
    km: Number(vehicle.km || 0),
    factoryWarrantyVehicle: factoryWarrantyCatalogFromApi(vehicle),
    images: thumb,
    imagens_site: {
      capa: siteImages.capa ? normalizeBootstrapImage(siteImages.capa) : null,
      capa_thumb: siteImages.capa_thumb
        ? normalizeBootstrapImage(siteImages.capa_thumb)
        : null,
      capa_opengraph: siteImages.capa_opengraph
        ? normalizeBootstrapImage(siteImages.capa_opengraph)
        : null,
      galeria: [],
      tem_fotos: siteImages.tem_fotos,
    },
    marca: String(vehicle.marca || ""),
    modelo: String(vehicle.modelo || ""),
    cor: String(vehicle.cor || ""),
    motor: String(vehicle.motor || ""),
    combustivel: String(vehicle.combustivel || ""),
    cambio: String(vehicle.cambio || ""),
    potencia: String(vehicle.potencia || ""),
    placa: String(vehicle.placa || ""),
    portas: Number(vehicle.portas || 0),
    lugares: Number(vehicle.lugares || 0),
    valor_formatado: String(vehicle.valor_formatado || ""),
    preco_com_troca_formatado: String(vehicle.preco_com_troca_formatado || ""),
    categoria: String(vehicle.categoria || ""),
    opcionais: [],
    diferenciais: (Array.isArray(vehicle.diferenciais)
      ? vehicle.diferenciais
      : []
    )
      .filter((differential) =>
        ["garantia_fabrica", "unico_dono", "revisados_concessionaria"].includes(
          String(differential?.tag || ""),
        ),
      )
      .map((differential) => ({
        tag: String(differential.tag || ""),
        descricao: String(differential.descricao || ""),
      })),
    pdf: vehicle.pdf ? String(vehicle.pdf) : undefined,
    pdf_url: vehicle.pdf_url
      ? normalizeBootstrapImage(vehicle.pdf_url)
      : undefined,
    destaque: Number(vehicle.destaque || 0),
    promocao: Number(vehicle.promocao || 0),
    ...(merchandising.priority > 0
      ? {
          merchandising_priority: merchandising.priority,
          merchandising_card_label: merchandising.cardLabel,
          merchandising_hero_label: merchandising.heroLabel,
        }
      : {}),
  };
}

const stockBootstrap = stock.map(toBootstrapVehicle);
const showroomStockBootstrap = showroomStock.map(toBootstrapVehicle);

writeTextFile(
  join(publicDir, "seo", "stock-bootstrap.json"),
  `${JSON.stringify({
    generatedAt: new Date().toISOString(),
    vehicles: stockBootstrap,
    showroomVehicles: showroomStockBootstrap,
  })}\n`,
);

function hasHomePhoto(vehicle) {
  const temFotos = vehicle?.imagens_site?.tem_fotos;
  return (
    Number(vehicle?.valor) > 0 &&
    temFotos !== 0 &&
    temFotos !== undefined &&
    temFotos !== null
  );
}

function normalizeHomeImage(raw) {
  if (!raw) return "";
  const normalized = String(raw)
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\.\/+/, "");
  if (/^https?:\/\//i.test(normalized))
    return normalized.replace(/^http:/i, "https:");
  return `/${normalized.replace(/^\/+/, "")}`;
}

// Mesmo corte e rodízio do React/PHP; o manifesto só serve de contingência.
const homeRotationDay = homeHeroRotationDay();
const selectedHomeHero = selectHomeHeroVehicles(stockBootstrap, {
  day: homeRotationDay,
})[0];
const homeHeroVehicle = stock.find(
  (vehicle) => String(vehicle.id) === selectedHomeHero?.id,
);
const homeLcp = homeHeroVehicle
  ? {
      id: String(homeHeroVehicle.id),
      image: normalizeHomeImage(homeHeroVehicle.imagens_site.capa),
      brand: String(homeHeroVehicle.marca || "").trim(),
      model: String(
        homeHeroVehicle.modelo || homeHeroVehicle.name || "",
      ).trim(),
      year: Number(homeHeroVehicle.ano || homeHeroVehicle.year || 0),
      price: Number(homeHeroVehicle.valor || homeHeroVehicle.price || 0),
      km: Number(homeHeroVehicle.km),
      tem_fotos: Number(homeHeroVehicle.imagens_site.tem_fotos),
      day: homeRotationDay,
      valor_formatado: String(homeHeroVehicle.valor_formatado || "").trim(),
      preco_com_troca: Number(homeHeroVehicle.preco_com_troca || 0),
      preco_com_troca_formatado: String(
        homeHeroVehicle.preco_com_troca_formatado || "",
      ).trim(),
      tag:
        resolveVehicleMerchandising(homeHeroVehicle).heroLabel ||
        [homeHeroVehicle.combustivel, homeHeroVehicle.motor]
          .filter(Boolean)
          .join(" "),
      proofLabel:
        homeHeroVehicle.pdf || homeHeroVehicle.pdf_url
          ? "i-CHECK disponível"
          : "Critérios Netcar",
      marca: String(homeHeroVehicle.marca || "").trim(),
      modelo: String(homeHeroVehicle.modelo || "").trim(),
      placa: String(homeHeroVehicle.placa || "").trim(),
      combustivel: String(homeHeroVehicle.combustivel || "").trim(),
      cambio: String(homeHeroVehicle.cambio || "").trim(),
    }
  : null;
writeTextFile(
  join(publicDir, "seo", "home-lcp.json"),
  `${JSON.stringify(homeLcp, null, 2)}\n`,
);

function titleCase(text) {
  return String(text || "")
    .toLowerCase()
    .replace(
      /(^|[\s-])(\p{L})/gu,
      (_, sep, letter) => sep + letter.toUpperCase(),
    );
}

// Carro sem foto cadastrada recebe um banner genérico do CMS no lugar da capa.
const isBannerPlaceholder = (path) =>
  /\/imagens\/banner\//i.test(String(path || ""));

function vehicleCardImage(vehicle) {
  const raw = [
    vehicle?.imagens_site?.capa_opengraph,
    vehicle?.imagens_site?.capa,
    vehicle?.imagens?.thumb?.[0],
  ].find((candidate) => candidate && !isBannerPlaceholder(candidate));
  if (!raw) return "";
  const img = String(raw)
    .trim()
    .replace(/^\.\/+/, "")
    .replace(/ /g, "%20")
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29");
  if (/^https?:\/\//i.test(img)) return img.replace(/^http:/i, "https:");
  return `${SITE}/${img.replace(/^\/+/, "")}`;
}

function vehicleDisplayName(vehicle) {
  let modelo = String(vehicle.modelo || "").trim();
  const marca = String(vehicle.marca || "").trim();
  if (modelo && marca && modelo.toUpperCase().startsWith(marca.toUpperCase())) {
    modelo = modelo.slice(marca.length).trim();
  }
  return [titleCase(marca), titleCase(modelo), vehicle.ano]
    .filter(Boolean)
    .join(" ");
}

function showcaseVehicleOrder(vehicles) {
  return [
    ...vehicles.filter((vehicle) => vehicleCardImage(vehicle)),
    ...vehicles.filter((vehicle) => !vehicleCardImage(vehicle)),
  ];
}

/** Vitrine de estoque em HTML, reaproveitando os cards de carro do blog. */
function stockShowcase({
  heading,
  vehicles,
  limit = 8,
  ctaLabel,
  ctaHref,
  preserveOrder = false,
  showPriceCount = false,
  galleryFirst = false,
  liveSelection = null,
}) {
  if (!vehicles.length && !liveSelection) return "";
  const groupId = liveSelection?.groupId;
  // Carro com foto real na frente: vitrine sem imagem converte muito pior.
  const ordered = preserveOrder ? vehicles : showcaseVehicleOrder(vehicles);
  const cars = ordered.slice(0, limit).map((vehicle) => {
    const modelo = vehicleDisplayName(vehicle);
    const photo = vehicleCardImage(vehicle);
    const cover = groupId && !photo
      ? normalizeBootstrapImage(vehicle.imagens_site?.capa_thumb || vehicle.imagens_site?.capa || vehicle.imagens?.thumb?.[0]) || "/images/semcapa.webp"
      : photo;
    return {
      modelo,
      url: `${SITE}/veiculo/${generateVehicleSlug(vehicle)}`,
      ano: vehicle.ano ? String(vehicle.ano) : "",
      km: Number(vehicle.km) > 0 ? `${Number(vehicle.km).toLocaleString("pt-BR")} km` : "",
      cambio: vehicle.cambio ? titleCase(vehicle.cambio) : "",
      preco: `R$ ${Number(vehicle.valor).toLocaleString("pt-BR")}`,
      img: cover,
      stockImageAlt: groupId && (!photo || Number(vehicle.imagens_site?.tem_fotos) === 0)
        ? `Fotos em preparação — ${modelo}` : undefined,
    };
  });
  const accessibleLabel = groupId ? ` aria-label="${escapeHtml(`Ver todos: ${heading}`)}"` : "";
  const cta = ctaHref
    ? `<p><a href="${escapeHtml(ctaHref)}"${accessibleLabel}>${escapeHtml(ctaLabel || "Ver estoque completo")}</a></p>`
    : "";
  const summary = galleryFirst
    ? `<p>${vehicles.length > limit ? `Mostrando ${limit} de ${vehicles.length} veículos. ` : ""}Carros com fotos primeiro, em ordem de preço.</p>`
    : showPriceCount && vehicles.length > limit
    ? `<p>Mostrando ${limit} de ${vehicles.length} veículos, do menor para o maior preço.</p>` : "";
  const headingHtml = groupId
    ? `<h3 id="estoque-${escapeHtml(groupId)}">${escapeHtml(heading)}</h3>`
    : `<h2>${escapeHtml(heading)}</h2>`;
  const stockHtml = groupId && !cars.length
    ? "<p>Nenhum veículo anunciado nesta seleção no momento. Consulte o estoque atual ou fale com a equipe.</p>"
    : renderSections([{ type: "cars", cars }]);
  const html = `${headingHtml}${summary}
      ${stockHtml}
      ${cta}`;
  return liveSelection ? liveShowcaseMarker({
    mode: "selection", heading, limit, ctaLabel, ctaHref,
    ...liveSelection,
  }, html) : html;
}

function portoAlegreStockHtml() {
  const groups = selectPortoAlegreStock(stock, matchesLandingFilters);
  const shortcuts = groups.map((group) =>
    `<a href="#estoque-${escapeHtml(group.id)}">${escapeHtml(group.shortLabel)}</a>`
  ).join(" · ");
  const sections = groups.map((group) =>
    stockShowcase({
      heading: group.title,
      vehicles: group.vehicles,
      limit: 3,
      preserveOrder: true,
      ctaLabel: "Ver todos",
      ctaHref: SITE + priceSelectionPath(group.filters),
      liveSelection: { mode: "price-group", groupId: group.id, filters: group.filters },
    }),
  ).join("\n");
  return `<h2>Seminovos para quem vem de Porto Alegre</h2>
    <nav aria-label="Ir para uma seleção de veículos">${shortcuts}</nav>
    ${sections}`;
}

function landingCollectionSchema(landing, canonical, vehicles) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${canonical}#webpage`,
    url: canonical,
    name: landing.h1,
    description: landing.description,
    inLanguage: "pt-BR",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: vehicles.length,
      itemListElement: vehicles.slice(0, 12).map((vehicle, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${SITE}/veiculo/${generateVehicleSlug(vehicle)}`,
        name: vehicleDisplayName(vehicle),
      })),
    },
  };
}

function pageShell({
  title,
  description,
  canonical,
  body,
  schemas = [],
  ogImage,
  ogType = "website",
  articlePublishedTime,
  articleModifiedTime,
  robots = "index, follow, max-image-preview:large",
}) {
  const resolvedImage = ogImage || `${SITE}/images/loja1.jpg`;
  const articleMetaTags = [
    articlePublishedTime
      ? `\n  <meta property="article:published_time" content="${escapeHtml(articlePublishedTime)}" />`
      : "",
    articleModifiedTime
      ? `\n  <meta property="article:modified_time" content="${escapeHtml(articleModifiedTime)}" />`
      : "",
  ].join("");
  const schemaTags = schemas.length
    ? "\n" +
      schemas
        .map(
          (schema) =>
            `  <script type="application/ld+json"${canonical.includes("/comprar-") && schema["@type"] === "CollectionPage" ? " data-netcar-landing-collection" : canonical.includes("/comprar-") && schema["@type"] === "FAQPage" ? " data-netcar-landing-faq" : schema["@type"] === "BlogPosting" ? " data-netcar-blog-post" : ""}>${JSON.stringify(schema)}</script>`,
        )
        .join("\n")
    : "";
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="${escapeHtml(robots)}" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <link rel="canonical" href="${canonical}" />
  <meta property="og:type" content="${escapeHtml(ogType)}" />
  <meta property="og:site_name" content="Netcar Multimarcas" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:image" content="${escapeHtml(resolvedImage)}" />${articleMetaTags}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(resolvedImage)}" />${schemaTags}
  <style>
    .blog-cars{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px;margin:32px 0}
    .blog-car{display:flex;flex-direction:column;border:1px solid #e5e7eb;border-radius:16px;overflow:hidden;text-decoration:none;color:inherit;background:#fff;transition:box-shadow .2s}
    .blog-car:hover{box-shadow:0 10px 30px rgba(0,0,0,.08)}
    .blog-car img{display:block;width:100%;height:180px;object-fit:cover;background:#f3f4f6}
    .blog-car__info{display:flex;flex-direction:column;padding:18px;flex:1}
    .blog-car__info b{font-size:16px;line-height:1.3}
    .blog-car__info small{color:#6b7280;margin:6px 0}
    .blog-car__info strong{color:#111827;font-size:20px;margin-top:auto}
    .blog-car .selo{display:inline-block;margin-top:8px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.03em;background:#fee2e2;color:#b91c1c;padding:3px 10px;border-radius:999px;align-self:flex-start}
  </style>
</head>
<body>
  <header>
    <p><strong>Netcar Multimarcas</strong> — Seminovos na Grande Porto Alegre (Esteio/RS)</p>
    <nav>
      <a href="${SITE}/">Home</a>
      <a href="${SITE}/seminovos">Seminovos</a>
      <a href="${SITE}/regioes-atendidas">Regiões atendidas</a>
      <a href="${SITE}/blog">Blog</a>
      <a href="${SITE}/contato">Contato</a>
    </nav>
  </header>
  <main>${body}</main>
  <footer>
    <p><a href="${SITE}/vagas/consultor-vendas-seminovos/">Trabalhe conosco</a></p>
    <p><strong>Netcar Multimarcas</strong> — Av. Presidente Vargas, 740, Centro, Esteio/RS</p>
    <p>Filial: Av. Presidente Vargas, 1106, Centro, Esteio/RS · <a href="tel:+555130333900">(51) 3033-3900</a></p>
    <p><a href="tel:+555134737900">Ligar: (51) 3473-7900</a> · <a href="https://wa.me/5551997293118?text=Ol%C3%A1%21%20Vim%20pelo%20site%20da%20Netcar%20e%20quero%20mais%20informa%C3%A7%C3%B5es.">WhatsApp: (51) 99729-3118</a></p>
  </footer>
</body>
</html>`;
}

mkdirSync(seoStaticDir, { recursive: true });

writeTextFile(join(publicDir, "seo", "showcase-priorities.json"), JSON.stringify(Object.fromEntries(
  [...merchandisingProfiles.entries()].map(([id, profile]) => [id, Number(profile.priority) || 0]),
)) + "\n");

// Request-time comparison rendering reuses these exact editorial definitions.
// Availability never comes from the generated HTML snapshot.
writeTextFile(
  join(publicDir, "seo", "comparisons.json"),
  readFileSync(join(rootDir, "src/data/seo/comparisons.json"), "utf8"),
);

// O sitemap preserva lastmod para não fingir atualização em todo deploy. Quando
// o HTML realmente muda (copy, estoque exibido, links ou schema), esta coleção
// permite atualizar somente a URL afetada.
const changedSeoUrls = new Set();

function writeSeoPage(filePath, canonical, content) {
  const changed = writeTextFile(filePath, content);
  if (changed) changedSeoUrls.add(canonical);
  return changed;
}

const regionsHubCanonical = `${SITE}/regioes-atendidas`;
const regionalGroups = cities.reduce((groups, city) => {
  groups[city.regionName] = [...(groups[city.regionName] || []), city];
  return groups;
}, {});
const regionsHubLinks = Object.entries(regionalGroups)
  .map(
    ([region, regionCities]) => `<section>
      <h2>${escapeHtml(region)}</h2>
      <ul>${regionCities
        .map(
          (city) => `<li>
            <strong>${escapeHtml(city.name)}</strong> — cerca de ${city.distanceKm} km, ${escapeHtml(city.travelTime)}:
            <a href="${SITE}/seminovos-${city.slug}">seminovos perto de ${escapeHtml(city.name)}</a>
            ·
            <a href="${SITE}/vender-carro-${city.slug}">vender carro em ${escapeHtml(city.name)}</a>
          </li>`,
        )
        .join("")}</ul>
    </section>`,
  )
  .join("");
const regionsHubBody = `
  <article>
    <h1>Seminovos para Grande Porto Alegre, Vales e Serra Gaúcha</h1>
    <p>Consulte estoque, preços e condições antes de viajar. Simulação de financiamento e pré-avaliação da troca podem começar remotamente.</p>
    <p>A Netcar possui lojas físicas somente na Av. Presidente Vargas, em Esteio. Test drive, vistoria e fechamento são presenciais.</p>
    ${regionalTradeChangeHtml()}
    <h2>Como planejar a visita</h2>
    <ol>
      <li>Pesquise veículos, fotos e preços no estoque online.</li>
      <li>Adiante simulação e envie dados completos do usado.</li>
      <li>Confirme disponibilidade e agenda antes de ir a Esteio.</li>
    </ol>
    <h2>Cidades atendidas</h2>
    ${regionsHubLinks}
    <p><a href="${SITE}/seminovos">Ver estoque atual</a> · <a href="${SITE}/compra">Pré-avaliar meu carro</a></p>
    <p><a href="${SITE}/expointer-esteio">Vai à Expointer? Planeje sua visita à Netcar em Esteio</a></p>
  </article>`;
writeSeoPage(
  join(seoStaticDir, "regions-hub.html"),
  regionsHubCanonical,
  pageShell({
    title: "Seminovos na região de Porto Alegre e Serra | Netcar",
    description:
      "Consulte seminovos e pré-avaliação para cidades da Grande Porto Alegre, Vale dos Sinos, Paranhana e Serra Gaúcha. Lojas Netcar somente em Esteio.",
    canonical: regionsHubCanonical,
    body: regionsHubBody,
    schemas: [
      ORG_SCHEMA,
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "@id": `${regionsHubCanonical}#webpage`,
        url: regionsHubCanonical,
        name: "Regiões atendidas pela Netcar Multimarcas",
        description:
          "Seminovos e pré-avaliação para cidades da Grande Porto Alegre, Vales e Serra Gaúcha, com lojas físicas em Esteio.",
        hasPart: cities.flatMap((city) => [
          {
            "@type": "CollectionPage",
            url: `${SITE}/seminovos-${city.slug}`,
            name: city.h1,
          },
          {
            "@type": "WebPage",
            url: `${SITE}/vender-carro-${city.slug}`,
            name: city.sell.h1,
          },
        ]),
      },
      breadcrumbSchema([
        HOME_CRUMB,
        { name: "Regiões atendidas", url: regionsHubCanonical },
      ]),
    ],
  }),
);

// A capa acompanha as unidades citadas nas seções cars. Artigos sem
// seleção comercial usam a imagem institucional, independente do estoque.
function postCoverImage(post) {
  for (const section of post.sections || []) {
    if (section.type === "cars" && Array.isArray(section.cars)) {
      const withImg = section.cars.find((car) => car.img);
      if (withImg) return withImg.img;
    }
  }
  // An article without vehicle selections has no live inventory image to
  // reconcile. Use the institutional image instead of freezing a random car.
  return `${SITE}/images/loja1.jpg`;
}

for (const post of blogPosts) {
  const canonical = `${SITE}/blog/${post.slug}`;
  const updatedAt = post.updatedAt ?? post.publishedAt;
  const cover = postCoverImage(post);
  const related = relatedReading(post, blogPosts);
  const tradeParagraph = post.ctaHref === "/troca-com-troco" || related.some((r) => r.href === "/troca-com-troco")
    ? -1 : tradeChangeParagraphIndex(post.sections);
  const relatedHtml = related.length
    ? `<nav aria-label="Leia também"><h2>Leia também</h2><ul>${related
        .map(
          (r) =>
            `<li><a href="${escapeHtml(r.href)}">${escapeHtml(r.title)}</a></li>`,
        )
        .join("")}</ul></nav>`
    : "";
  const byline = `
      <p>Por <a href="${SITE}/politica-editorial">${EDITORIAL_AUTHOR.name}</a> · Publicado em ${formatDateBr(post.publishedAt)}${
        updatedAt !== post.publishedAt
          ? ` · Atualizado em ${formatDateBr(updatedAt)}`
          : ""
      } · ${post.readMinutes} min de leitura</p>`;
  const body = `
    <article>
      <h1>${escapeHtml(post.title)}</h1>${byline}
      <!--netcar:blog-cover:start-->${cover ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(post.title)}" loading="lazy" style="width:100%;border-radius:16px;margin:16px 0" />` : ""}<!--netcar:blog-cover:end-->
      <p>${escapeHtml(post.description)}</p>
      ${renderSections(post.sections, true, tradeParagraph)}
      <p><a href="${SITE}${post.ctaHref}">${escapeHtml(post.ctaLabel)}</a></p>
      ${relatedHtml}
    </article>`;
  const blogPostingSchema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    datePublished: post.publishedAt,
    dateModified: updatedAt,
    mainEntityOfPage: canonical,
    url: canonical,
    image: cover ? [cover] : undefined,
    author: EDITORIAL_AUTHOR,
    publisher: {
      "@type": "Organization",
      name: "Netcar Multimarcas",
      url: SITE,
      logo: {
        "@type": "ImageObject",
        url: `${SITE}/images/Logotipo7_1768863597989.png`,
      },
    },
  };
  writeSeoPage(
    join(seoStaticDir, `blog-${post.slug}.html`),
    canonical,
    pageShell({
      title: post.title,
      description: post.description,
      canonical,
      body,
      schemas: [
        ORG_SCHEMA,
        blogPostingSchema,
        breadcrumbSchema([
          HOME_CRUMB,
          { name: "Blog", url: `${SITE}/blog` },
          { name: post.title, url: canonical },
        ]),
      ],
      ogImage: cover,
      ogType: "article",
      articlePublishedTime: post.publishedAt,
      articleModifiedTime: updatedAt,
    }),
  );
}

function relatedCitiesHtml(currentSlug) {
  const current = cities.find((city) => city.slug === currentSlug);
  const citiesBySlug = new Map(cities.map((city) => [city.slug, city]));
  const links = (current?.relatedSlugs || [])
    .map((slug) => citiesBySlug.get(slug))
    .filter(Boolean)
    .map(
      (c) =>
        `<li><a href="${SITE}/seminovos-${c.slug}">Seminovos perto de ${escapeHtml(c.name)}</a></li>`,
    )
    .join("");
  return `<nav aria-label="Seminovos em outras regiões atendidas"><h2>Seminovos em outras regiões atendidas</h2><p><a href="${SITE}/vender-carro-${current.slug}">Vender carro em ${escapeHtml(current.name)}</a> · <a href="${SITE}/regioes-atendidas">Ver todas as regiões atendidas</a></p><ul>${links}</ul></nav>`;
}

function relatedSellCitiesHtml(currentSlug) {
  const current = cities.find((city) => city.slug === currentSlug);
  const citiesBySlug = new Map(cities.map((city) => [city.slug, city]));
  const links = (current?.relatedSlugs || [])
    .map((slug) => citiesBySlug.get(slug))
    .filter((city) => city?.sell)
    .map(
      (c) =>
        `<li><a href="${SITE}/vender-carro-${c.slug}">Vender carro em ${escapeHtml(c.name)}</a></li>`,
    )
    .join("");
  return `<nav aria-label="Vender carro em outras regiões atendidas"><h2>Vender carro em outras regiões atendidas</h2><p><a href="${SITE}/seminovos-${current.slug}">Ver seminovos perto de ${escapeHtml(current.name)}</a> · <a href="${SITE}/regioes-atendidas">Ver todas as regiões atendidas</a></p><ul>${links}</ul></nav>`;
}

const regionalInventorySlugs = regionalFocus.inventorySlugs;

function regionalInventoryHtml(cityName, position = "after-stock") {
  const introSlugs = new Set(regionalInventorySlugs.slice(0, 4));
  const links = regionalInventorySlugs
    .filter((slug) => introSlugs.has(slug) === (position === "intro"))
    .map((slug) => landings.find((landing) => landing.slug === slug))
    .filter((landing) => landing?.indexable && landing.count > 0)
    .map(
      (landing) =>
        `<li><a href="${SITE}/comprar-${landing.slug}">${escapeHtml(landing.name)}</a></li>`,
    )
    .join("");
  if (!links) return "";
  if (position === "intro") {
    return `<nav aria-label="Atalhos por preço e categoria para ${escapeHtml(cityName)}"><ul>${links}</ul></nav>`;
  }
  return `<nav aria-label="Seleções de seminovos para ${escapeHtml(cityName)}"><h2>Escolha o tipo de carro antes de sair de ${escapeHtml(cityName)}</h2><p>Compare categoria, faixa de preço ou modelo no estoque real e confirme a disponibilidade antes da visita às lojas de Esteio.</p><ul>${links}</ul></nav>`;
}

const ROUTE_STORES = [
  {
    name: "Netcar Multimarcas",
    address: "Av. Presidente Vargas, 740, Centro, Esteio, RS",
  },
  {
    name: "Filial",
    address: "Av. Presidente Vargas, 1106, Centro, Esteio, RS",
  },
];

function directionsUrl(origin, destination) {
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&travelmode=driving`;
}

function routePlannerHtml(city, intent = "buy") {
  const routeOrigins = city.routeOrigins?.length
    ? city.routeOrigins
    : [{ id: "city", label: city.name, query: `${city.name}, RS` }];
  const origins = routeOrigins
    .map((origin) => {
      const storeLinks = ROUTE_STORES.map(
        (store) =>
          `<a href="${escapeHtml(directionsUrl(origin.query, store.address))}">Rota até a ${escapeHtml(store.name)}</a>`,
      ).join(" · ");
      return `<li><strong>${escapeHtml(origin.label)}:</strong> ${storeLinks}</li>`;
    })
    .join("");

  const isSell = intent === "sell";
  const heading = isSell
    ? `Rotas de ${escapeHtml(city.name)} até as lojas em Esteio`
    : `Rotas de ${escapeHtml(city.name)} até as duas lojas`;
  const intro = isSell
    ? "Abra o trajeto até cada loja e ajuste o endereço de saída no Google Maps. Antes de sair, envie os dados do carro pelo WhatsApp e combine a vistoria."
    : "Escolha uma origem de referência e abra o trajeto até cada loja. No Google Maps, ajuste o endereço de saída para consultar o caminho e a estimativa de viagem.";
  const note = isSell
    ? "A vistoria é feita nas lojas de Esteio. As duas unidades ficam a cerca de 400 m uma da outra e trabalham com a mesma equipe e estrutura. O valor final depende da avaliação presencial."
    : "As duas lojas ficam somente em Esteio, a cerca de 400 m uma da outra, e trabalham com estoque, vendedores e atendimento integrados. Confirme a disponibilidade e onde estão os carros escolhidos antes de sair.";

  return `<section aria-labelledby="planejador-visita-titulo">
    <h2 id="planejador-visita-titulo">${heading}</h2>
    <p>${intro}</p>
    <ul>${origins}</ul>
    <p>${note}</p>
  </section>`;
}

function nearbyMarketsHtml(landingName) {
  const links = regionalFocusSlugs
    .map((slug) => cities.find((city) => city.slug === slug))
    .filter(Boolean)
    .map(
      (city) =>
        `<li><a href="${SITE}/seminovos-${city.slug}">Rota e atendimento para ${escapeHtml(city.name)}</a></li>`,
    )
    .join("");
  if (!links) return "";
  return `<nav aria-label="Atendimento regional para ${escapeHtml(landingName)}"><h2>${escapeHtml(landingName)} para quem busca na Região Metropolitana</h2><p>As duas lojas ficam em Esteio. Escolha sua cidade para consultar o caminho até a Netcar e fale com a equipe sobre o carro que quer conhecer.</p><ul>${links}</ul></nav>`;
}

function regionalDeliveriesHtml({ album, history }) {
  if (!album) return "";
  return `<div role="region" aria-labelledby="regional-deliveries-title">
    <p>Entregas Netcar</p>
    <h2 id="regional-deliveries-title">${escapeHtml(album.title)}</h2>
    ${history ? `<p>${escapeHtml(history)}</p>` : ""}
    <p><a href="${escapeHtml(album.href)}">Ver álbum de entregas</a></p>
    <div style="display:flex;gap:12px;overflow-x:auto">
      ${album.photos.map(({ href, src, date, label, style }) => `<a href="${escapeHtml(href)}" style="flex:0 0 min(58%,240px)">
        <span style="display:block;position:relative;overflow:hidden;aspect-ratio:1;border-radius:12px">
          <img src="${escapeHtml(src)}" alt="Entrega na Netcar" loading="lazy" decoding="async"
            style="position:absolute;max-width:none;object-fit:fill;left:${style.left};top:${style.top};width:${style.width};height:${style.height}">
        </span>
        <time datetime="${escapeHtml(date)}">${escapeHtml(label)}</time>
      </a>`).join("")}
    </div>
  </div>`;
}

function regionalCustomerProofHtml(city) {
  const stories = regionalCustomerProof.stories
    .filter((story) => story.citySlug === city.slug)
    .slice(0, 3);
  if (!stories.length) return "";
  const hasGoogle = stories.some((story) => story.sourceType !== "delivery_testimonial");
  const hasAlbum = stories.some((story) => story.sourceType === "delivery_testimonial");
  const hasAlbumText = stories.some((story) => story.sourceType === "delivery_testimonial" && story.text?.trim());
  const title = hasGoogle
    ? hasAlbum && !hasAlbumText
      ? `Clientes de ${city.name} na Netcar`
      : `Clientes de ${city.name} contam como foi`
    : hasAlbumText
      ? `Clientes de ${city.name} contam como foi`
      : `Clientes de ${city.name} no álbum da Netcar`;
  const sourceDescription = hasGoogle && hasAlbum
    ? hasAlbumText
      ? "Avaliações publicadas no Google e depoimentos do álbum de clientes da Netcar."
      : "Avaliações publicadas no Google e fotos do álbum de entregas da Netcar."
    : hasAlbum
      ? hasAlbumText
        ? "Depoimentos do álbum de clientes da Netcar, com a data original de cada registro."
        : "Fotos do nosso álbum de entregas."
      : "Comentários que nossos clientes publicaram no Google sobre a experiência com a Netcar.";
  return `<section aria-labelledby="regional-customer-proof-title">
    <h2 id="regional-customer-proof-title">${escapeHtml(title)}</h2>
    <p>${sourceDescription}</p>
    ${stories.map((story) => `<article>
      ${story.photoUrl ? `<img src="${escapeHtml(story.photoUrl)}" alt="Foto publicada no ${story.sourceType === "delivery_testimonial" ? "depoimento" : "comentário"} de ${escapeHtml(story.displayName)}" width="480" height="360" loading="lazy">` : ""}
      ${story.sourceType === "delivery_testimonial" ? "<p>Álbum da Netcar</p>" : ""}
      ${story.text?.trim() ? `<blockquote>${escapeHtml(story.text)}</blockquote>` : ""}
      <p>${escapeHtml(story.displayName)}${story.sourceType !== "delivery_testimonial" && Number.isFinite(story.rating) ? ` · ${escapeHtml(String(story.rating))}/5` : ""} · <time datetime="${escapeHtml(story.publishedAt)}">${escapeHtml(/^\d{4}-\d{2}-\d{2}$/.test(story.publishedAt) ? formatDateBr(story.publishedAt) : new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(new Date(story.publishedAt)))}</time></p>
      <p><a href="${escapeHtml(story.sourceUrl)}">${escapeHtml(story.sourceLabel)}</a></p>
    </article>`).join("")}
  </section>`;
}

for (const city of cities) {
  const canonical = `${SITE}/seminovos-${city.slug}`;
  const offer = regionalOffer(city, landings, regionalInventorySlugs);
  const highlightStock = city.slug === "sapucaia-do-sul" || city.slug === "porto-alegre";
  const shortcuts = regionalInventoryHtml(city.name, "intro");
  const viewStock = '<a href="#estoque-regional" data-regional-action="view_stock">Ver carros e preços</a>';
  const contact = `<a href="${cityWhatsAppLink(city.name)}" data-wa-source="landing" data-wa-intent="regional_help" data-regional-action="whatsapp">Falar no WhatsApp</a>`;
  const modelLinks = offer.links.map(({ slug, name }) => `<a href="${SITE}/comprar-${escapeHtml(slug)}">${escapeHtml(name)}</a>`).join(" · ");
  const tradeUrl = `https://wa.me/${WHATSAPP_IAN}?text=${encodeURIComponent(siteWhatsAppMessage(offer.tradeText))}`;
  const faqHtml = city.faq
    .map((item) => `<h3>${escapeHtml(item.q)}</h3><p>${escapeHtml(item.a)}</p>`)
    .join("");
  const paragraphs = city.paragraphs
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join("");
  const body = `
    <nav aria-label="Navegação estrutural"><ol><li><a href="${SITE}/">Home</a></li><li><a href="${SITE}/regioes-atendidas">Regiões atendidas</a></li><li>Seminovos perto de ${escapeHtml(city.name)}</li></ol></nav>
    <article>
      <h1>${escapeHtml(city.h1)}</h1>
      <p>${escapeHtml(city.intro)}</p>
      ${highlightStock ? "" : shortcuts}
      <p data-regional-ctas>
        ${highlightStock ? viewStock : contact}
        ·
        ${highlightStock ? contact : viewStock}
      </p>
      ${highlightStock ? shortcuts : ""}
      ${regionalTradeChangeHtml()}
      <section id="estoque-regional">
        ${city.slug === "porto-alegre" ? portoAlegreStockHtml() : stockShowcase({
          heading: `Seminovos para quem vem de ${city.name}`,
          vehicles: regionalStock(recommendedStockOrder(stock.filter(hasHomePhoto)), offer.models),
          preserveOrder: true,
          liveSelection: { order: "recommended", photosOnly: true, regionalModels: offer.models, regionalNames: offer.names },
          limit: 8,
          ctaLabel: "Ver todo o estoque de seminovos",
          ctaHref: `${SITE}/seminovos`,
        })}
      </section>
      <section data-regional-trade>
        ${regionalDeliveriesHtml(offer)}
        <h2>Quanto falta para trocar de carro?</h2>
        <p>${escapeHtml(offer.tradeDescription)}</p>
        ${!offer.album && offer.history ? `<p>${escapeHtml(offer.history)}</p>` : ""}
        ${!offer.album ? modelLinks : ""}
        <p><a href="${tradeUrl}" data-wa-source="regional_trade" data-wa-intent="trade_in" data-regional-action="trade_whatsapp">Avaliar meu usado</a></p>
        ${offer.album ? modelLinks : ""}
      </section>
      <section aria-labelledby="selecao-regional-titulo">
        <h2 id="selecao-regional-titulo">${escapeHtml(regionalSelection.heading)}</h2>
        <p>${escapeHtml(regionalSelection.text)}</p>
        <p><a href="${SITE}${escapeHtml(regionalSelection.href)}">${escapeHtml(regionalSelection.linkLabel)}</a> · <a href="${SITE}${escapeHtml(regionalSelection.guideHref)}">${escapeHtml(regionalSelection.guideLabel)}</a></p>
      </section>
      ${regionalCustomerProofHtml(city)}
      <h2>${escapeHtml(city.contentHeading || `Como comparar seminovos saindo de ${city.name}`)}</h2>
      ${paragraphs}
      ${
        city.contentHeading
          ? `<nav aria-label="Atalhos para pesquisar seminovos em ${escapeHtml(city.name)}">
        <h3>Compare antes de organizar a visita</h3>
        <ul>
          <li><a href="${SITE}/seminovos">Estoque atual</a></li>
          <li><a href="${SITE}/comparar">Comparar carros</a></li>
          <li><a href="${SITE}/financiamento">Entender o financiamento</a></li>
          <li><a href="${SITE}/compra">Avaliar meu usado</a></li>
        </ul>
      </nav>`
          : ""
      }
      ${city.routeNote ? `<p><strong>Referência de trajeto:</strong> ${escapeHtml(city.routeNote)}</p>` : ""}
      ${regionalInventoryHtml(city.name)}
      ${routePlannerHtml(city)}
      <h2>Da pesquisa à visita em Esteio</h2>
      <ol>
        <li>Consulte fotos, preços e versões no estoque online.</li>
        <li>Adiante simulação e pré-avaliação da troca.</li>
        <li>${escapeHtml(city.visitPlanning || "Confirme disponibilidade e visite as lojas da Av. Presidente Vargas, em Esteio.")}</li>
      </ol>
      <p>A Netcar possui lojas físicas somente em Esteio.</p>
      ${faqHtml}
      <p>
        <a href="${SITE}/seminovos">Ver estoque</a>
        ·
        <a href="${cityWhatsAppLink(city.name)}" data-wa-source="landing" data-wa-intent="regional_help">Falar com a Netcar</a>
      </p>
      ${relatedCitiesHtml(city.slug)}
    </article>`;
  writeSeoPage(
    join(seoStaticDir, `city-${city.slug}.html`),
    canonical,
    pageShell({
      title: city.title,
      description: city.description,
      canonical,
      body,
      schemas: [
        ORG_SCHEMA,
        regionalPageSchema(city, "buy", canonical),
        regionalServiceSchema(city, "buy", canonical),
        faqSchema(city.faq),
        breadcrumbSchema(
          [
            HOME_CRUMB,
            { name: "Regiões atendidas", url: `${SITE}/regioes-atendidas` },
            { name: `Seminovos perto de ${city.name}`, url: canonical },
          ],
          `${canonical}#breadcrumb`,
        ),
      ],
    }),
  );

  if (city.sell) {
    const sellCanonical = `${SITE}/vender-carro-${city.slug}`;
    const sellFaqHtml = city.sell.faq
      .map(
        (item) => `<h3>${escapeHtml(item.q)}</h3><p>${escapeHtml(item.a)}</p>`,
      )
      .join("");
    const sellParagraphs = city.sell.paragraphs
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join("");
    const sellBody = `
    <nav aria-label="Navegação estrutural"><ol><li><a href="${SITE}/">Home</a></li><li><a href="${SITE}/regioes-atendidas">Regiões atendidas</a></li><li>Vender carro em ${escapeHtml(city.name)}</li></ol></nav>
    <article>
      <h1>${escapeHtml(city.sell.h1)}</h1>
      <p>${escapeHtml(city.sell.intro)}</p>
      <p data-regional-ctas>
        <a href="#pre-avaliacao" data-regional-action="sell_evaluation">Pedir avaliação do meu carro</a>
        ·
        <a href="${cityWhatsAppLink(city.name, "sell")}" data-wa-source="landing" data-wa-intent="regional_help" data-regional-action="whatsapp">Falar com a Netcar</a>
        ·
        <a href="${SITE}/seminovos" data-regional-action="view_stock">Ver estoque para troca</a>
      </p>
      <section id="pre-avaliacao" aria-labelledby="pre-avaliacao-titulo">
        <h2 id="pre-avaliacao-titulo">Envie os dados do seu carro</h2>
        <p>Modelo, ano e quilometragem já deixam a conversa pronta no WhatsApp. Fotos e documentos podem ser enviados na sequência.</p>
        <h3>Critérios para a Netcar comprar o seu carro</h3>
        <ul>
          <li>No máximo 6 anos de uso.</li>
          <li>Até 80.000 km rodados.</li>
          <li>Primeiro emplacamento no Rio Grande do Sul.</li>
          <li>Sem origem de locadora.</li>
          <li>Sem passagem por leilão, sinistro, furto ou roubo.</li>
        </ul>
        <p>Carro financiado pode ser avaliado; o saldo para quitação entra na negociação. Atender aos critérios permite iniciar a análise, mas não garante a compra.</p>
        <p><strong>Vai usar o carro na troca?</strong> Os limites de ano e quilometragem não se aplicam. Avaliamos seu usado por qualquer carro do estoque, inclusive com possibilidade de troco. O recebimento depende do modelo, do estado, da documentação e do interesse da loja.</p>
        ${regionalTradeChangeHtml(true)}
        <p><a href="${cityWhatsAppLink(city.name, "sell")}" data-wa-source="form" data-wa-intent="sell_evaluation">Enviar dados no WhatsApp</a></p>
        <p>A proposta final depende da vistoria, dos documentos e do interesse da loja no veículo.</p>
      </section>
      ${sellParagraphs}
      <p><strong>Referência para a vistoria:</strong> ${escapeHtml(city.routeNote)}</p>
      <h2>Pré-avaliação remota, vistoria em Esteio</h2>
      <ol>
        <li>Envie modelo, versão, ano, quilometragem, fotos e histórico.</li>
        <li>Receba uma orientação inicial, que não representa proposta final.</li>
        <li>Agende vistoria e conferência documental na Av. Presidente Vargas, em Esteio.</li>
      </ol>
      <p>A Netcar não possui unidade ou ponto de coleta em ${escapeHtml(city.name)}.</p>
      <section id="estoque-regional">
        ${stockShowcase({
          heading: `Seminovos disponíveis para usar seu carro na troca`,
          vehicles: recommendedStockOrder(stock.filter(hasHomePhoto)),
          preserveOrder: true,
          liveSelection: { order: "recommended", photosOnly: true },
          limit: 8,
          ctaLabel: "Ver todo o estoque para troca",
          ctaHref: `${SITE}/seminovos`,
        })}
      </section>
      ${routePlannerHtml(city, "sell")}
      ${sellFaqHtml}
      <p><a href="#pre-avaliacao" data-regional-action="sell_evaluation">Pedir avaliação do meu carro</a> · <a href="${SITE}/seminovos">Ver estoque para troca</a></p>
      ${relatedSellCitiesHtml(city.slug)}
    </article>`;
    writeSeoPage(
      join(seoStaticDir, `sell-city-${city.slug}.html`),
      sellCanonical,
      pageShell({
        title: city.sell.title,
        description: city.sell.description,
        canonical: sellCanonical,
        body: sellBody,
        schemas: [
          ORG_SCHEMA,
          regionalPageSchema(city, "sell", sellCanonical),
          regionalServiceSchema(city, "sell", sellCanonical),
          faqSchema(city.sell.faq),
          breadcrumbSchema(
            [
              HOME_CRUMB,
              { name: "Regiões atendidas", url: `${SITE}/regioes-atendidas` },
              { name: `Vender carro em ${city.name}`, url: sellCanonical },
            ],
            `${sellCanonical}#breadcrumb`,
          ),
        ],
      }),
    );
  }
}

// Landings de marca/categoria (HTML estático p/ crawler) — geradas do estoque real.
function relatedLandingsHtml(currentSlug) {
  const current = landings.find((landing) => landing.slug === currentSlug);
  const bySlug = new Map(landings.map((landing) => [landing.slug, landing]));
  const links = (current?.relatedSlugs || [])
    .map((slug) => bySlug.get(slug))
    .filter((landing) => landing?.indexable)
    .map(
      (l) =>
        `<li><a href="${SITE}/comprar-${l.slug}">${escapeHtml(l.h1)}</a></li>`,
    )
    .join("");
  if (!links) return "";
  return `<nav aria-label="Outros seminovos"><h2>Veja também</h2><ul>${links}</ul></nav>`;
}

// Mesmo critério A–Z da vitrine React; a ordem não depende da presença de foto.
function landingStockOrder(vehicles) {
  return [...vehicles].sort((left, right) => {
    const model = (vehicle) => {
      const brand = String(vehicle.marca || "").trim();
      const explicitModel = String(vehicle.modelo || "").trim();
      const name = String(vehicle.name || "").trim();
      const value = explicitModel || (brand && name
        .toLocaleLowerCase("pt-BR")
        .startsWith(brand.toLocaleLowerCase("pt-BR"))
        ? name.slice(brand.length).trim()
        : name);
      return value.toLocaleLowerCase("pt-BR");
    };
    return (
      model(left).localeCompare(model(right), "pt-BR", { numeric: true }) ||
      String(left.marca || "").localeCompare(String(right.marca || ""), "pt-BR")
    );
  });
}

// Mesmo critério "recomendados" de sortShowroomVehicles na vitrine React.
function recommendedStockOrder(vehicles) {
  const score = (vehicle) => {
    const configured = Number(
      merchandisingProfiles.get(String(vehicle?.id || ""))?.priority || 0,
    );
    const km = Number(vehicle?.km);
    const merchandising =
      configured > 0
        ? configured
        : Number.isFinite(km) && km > 0 && km < 25_000
          ? automaticLowMileagePriority(km)
          : 0;
    return (
      Number(vehicle?.destaque === 1) * 20_000 +
      Number(vehicle?.promocao === 1) * 10_000 +
      merchandising
    );
  };
  const idDesc = (left, right) => {
    const leftId = Number(left.id);
    const rightId = Number(right.id);
    if (!Number.isFinite(leftId) || !Number.isFinite(rightId)) return 0;
    return rightId - leftId;
  };
  const az = landingStockOrder(vehicles);
  return [...vehicles].sort(
    (left, right) =>
      score(right) - score(left) ||
      idDesc(left, right) ||
      az.indexOf(left) - az.indexOf(right),
  );
}

for (const landing of landings) {
  const canonical = `${SITE}/comprar-${landing.slug}`;
  const selectionCta = landing.selectionCta;
  const contactHref = selectionCta
    ? `https://wa.me/${WHATSAPP_IAN}?text=${encodeURIComponent(siteWhatsAppMessage(selectionCta.messageBody))}`
    : landingWhatsAppLink(landing.name);
  const modelSearch = resolveModelSearchContact(landing);
  const modelSearchHtml = modelSearch
    ? `<aside><h3>${escapeHtml(modelSearch.heading)}</h3><p>${escapeHtml(modelSearch.description)}</p><p><a href="https://wa.me/${WHATSAPP_IAN}?text=${encodeURIComponent(siteWhatsAppMessage(modelSearch.messageBody))}" data-wa-source="landing_model_search" data-wa-intent="stock_help" data-regional-action="whatsapp_model_search">${escapeHtml(modelSearch.label)}</a></p></aside>`
    : "";
  const filteredStock = stock.filter((vehicle) => matchesLandingFilters(vehicle, landing.filters));
  const byPrice = isPriceSelection(landing.type);
  const galleryFirst = isGalleryFirstLanding(landing.slug);
  const landingStock = byPrice
    ? filteredStock.sort(galleryFirst ? compareGalleryThenPrice : compareStockPrice)
    : landingStockOrder(filteredStock);
  const stockHref = byPrice ? SITE + priceSelectionPath(landing.filters) : SITE + "/seminovos";
  const stockLabel = byPrice ? "Ver todos desta seleção" : "Ver todo o estoque";
  const currentFaq = resolveLandingFaq(landing, landingStock);
  const faqHtml = currentFaq
    .map((item) => `<h3>${escapeHtml(item.q)}</h3><p>${tradeChangeMentionHtml(item.a)}</p>`)
    .join("");
  const paragraphs = resolveLandingParagraphs(landing, landingStock)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join("");
  const availability = landingStock.length
    ? stockShowcase({
        heading: "Veículos desta seleção",
        vehicles: landingStock,
        limit: 12,
        ctaLabel: stockLabel,
        ctaHref: stockHref,
        showPriceCount: byPrice,
        galleryFirst,
        preserveOrder: true,
      })
    : `<h2>Veículos desta seleção</h2><p>Nenhum veículo anunciado nesta seleção no momento.</p><p>Veja outras opções do estoque ou fale com a equipe sobre o carro e a faixa de preço que procura.</p><p><a href="${SITE}/seminovos">Ver estoque completo</a></p>`;
  const body = `
    <article>
      <h1>${escapeHtml(landing.h1)}</h1>
      <p>${escapeHtml(landing.intro)}</p>
      <p><a href="${selectionCta ? "#estoque-selecao" : escapeHtml(stockHref)}">${escapeHtml(selectionCta?.label ?? stockLabel)}</a> · <a href="${contactHref}">${selectionCta ? "Falar no WhatsApp" : "Falar com a Netcar"}</a></p>
      ${(landing.modelSlugs || []).length ? `<nav aria-label="${escapeHtml(`Modelos da ${landing.name}`)}"><h2>Escolha seu ${escapeHtml(landing.name)}</h2><ul>${landing.modelSlugs.map((slug) => landings.find((model) => model.slug === slug)).filter(Boolean).map((model) => `<li><a href="${SITE}/comprar-${escapeHtml(model.slug)}">${escapeHtml(model.name)}</a></li>`).join("")}</ul></nav>` : ""}
      ${landing.type === "faixa" ? "<p>O filtro considera o preço total anunciado do carro.</p>" : ""}
      ${selectionCta ? '<section id="estoque-selecao">' : `<p><a href="${escapeHtml(stockHref)}">${stockLabel}</a></p>`}
      <!--netcar:landing-stock:start-->${availability}<!--netcar:landing-stock:end-->
      ${selectionCta ? "</section>" : ""}
      ${modelSearchHtml}
      ${relatedLandingsHtml(landing.slug)}
      <h2>${escapeHtml(landing.guideTitle || "Compare antes de escolher")}</h2>
      <!--netcar:landing-paragraphs:start-->${paragraphs}<!--netcar:landing-paragraphs:end-->
      ${(landing.guideLinks || []).length ? `<nav aria-label="${escapeHtml(`Guias para escolher ${landing.name}`)}">${landing.guideLinks.map((link) => `<p><a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a></p>`).join("")}</nav>` : ""}
      <!--netcar:landing-faq:start-->${faqHtml}<!--netcar:landing-faq:end-->
      <p>
        <a href="${escapeHtml(stockHref)}">${byPrice ? stockLabel : "Ver estoque completo"}</a>
        ·
        <a href="${contactHref}">Falar com a Netcar</a>
      </p>
      ${nearbyMarketsHtml(landing.name)}
    </article>`;
  writeSeoPage(
    join(seoStaticDir, `landing-${landing.slug}.html`),
    canonical,
    pageShell({
      title: landing.title,
      description: landing.description,
      canonical,
      body,
      schemas: [
        ORG_SCHEMA,
        landingCollectionSchema(landing, canonical, landingStock),
        faqSchema(currentFaq),
        breadcrumbSchema([
          HOME_CRUMB,
          { name: "Seminovos", url: `${SITE}/seminovos` },
          { name: landing.name, url: canonical },
        ]),
      ],
      robots: landing.indexable
        ? "index, follow, max-image-preview:large"
        : "noindex, follow, max-image-preview:large",
    }),
  );
}

const comparatorPage = JSON.parse(
  readFileSync(join(rootDir, "src/data/seo/comparison.json"), "utf8"),
);
const comparisonPages = JSON.parse(
  readFileSync(join(rootDir, "src/data/seo/comparisons.json"), "utf8"),
);
const comparatorCanonical = `${SITE}/comparar`;
const comparatorTitle = comparatorPage.title;
const comparatorDescription = comparatorPage.description;

function closestPricePair(left, right) {
  let best = null;
  for (const a of left) {
    for (const b of right) {
      const difference = Math.abs(Number(a.valor || 0) - Number(b.valor || 0));
      if (!best || difference < best.difference) best = { a, b, difference };
    }
  }
  return best;
}

function comparisonStockSelection(page) {
  const forModel = (model) =>
    stock.filter((vehicle) =>
      matchesLandingFilters(vehicle, {
        marca: model.brand,
        modelo: model.model,
      }),
    );
  const left = forModel(page.left);
  const right = forModel(page.right);
  return { left, right, pair: closestPricePair(left, right) };
}

function comparisonLinks(currentSlug) {
  return comparisonPages
    .filter((page) => page.slug !== currentSlug)
    .map(
      (page) =>
        `<li><a href="${SITE}/comparar/${escapeHtml(page.slug)}">${escapeHtml(page.label)}</a></li>`,
    )
    .join("");
}

const comparisonExamples = comparisonPages
  .map((page) => {
    const { pair } = comparisonStockSelection(page);
    return pair
      ? { leftName: page.left.label, rightName: page.right.label, ...pair }
      : null;
  })
  .filter(Boolean);

const comparisonExamplesHtml = comparisonExamples.length
  ? `<ul>${comparisonExamples
      .map(
        ({ leftName, rightName, a, b }) =>
          `<li><strong>${escapeHtml(leftName)} x ${escapeHtml(rightName)}</strong>: <a href="${SITE}/veiculo/${generateVehicleSlug(a)}">${escapeHtml(vehicleDisplayName(a))}</a> e <a href="${SITE}/veiculo/${generateVehicleSlug(b)}">${escapeHtml(vehicleDisplayName(b))}</a></li>`,
      )
      .join("")}</ul>`
  : "<p>Escolha dois veículos do estoque atual para começar a comparação.</p>";
const comparatorBody = `
  <nav aria-label="Navegação estrutural"><ol><li><a href="${SITE}/">Home</a></li><li><a href="${SITE}/seminovos">Seminovos</a></li><li>Comparar carros</li></ol></nav>
  <article>
    <h1>${escapeHtml(comparatorPage.h1)}</h1>
    <p>${escapeHtml(comparatorPage.intro)}</p>
    <nav aria-label="Guias de comparação entre modelos">
      <h2>Compare os modelos que você está pesquisando</h2>
      <ul>${comparisonLinks()}</ul>
    </nav>
    <h2>Comparações com carros do estoque atual</h2>
    <!--netcar:comparison-examples:start-->${comparisonExamplesHtml}<!--netcar:comparison-examples:end-->
    <h2>Como usar o comparador</h2>
    <ol>
      <li>Busque uma marca ou um modelo e selecione o primeiro carro.</li>
      <li>Adicione outros veículos que resolvam o mesmo tipo de uso.</li>
      <li>Compare ficha e preço; depois abra os detalhes ou envie a comparação pronta para a equipe da Netcar.</li>
    </ol>
    <!--netcar:comparison-stock:start-->${stockShowcase({
      heading: "Carros disponíveis para comparar agora",
      vehicles: stock,
      limit: 10,
      ctaLabel: "Abrir o comparador interativo",
      ctaHref: comparatorCanonical,
    })}<!--netcar:comparison-stock:end-->
    <p><a href="${SITE}/seminovos">Ver estoque completo</a> · <a href="${comparatorWhatsAppLink()}">Pedir ajuda para comparar</a></p>
    <section aria-labelledby="comparison-guide-title">
      <h2 id="comparison-guide-title">${escapeHtml(comparatorPage.guideTitle)}</h2>
      <p>${escapeHtml(comparatorPage.guideIntro)}</p>
      ${comparatorPage.criteria
        .map(
          (criterion) =>
            `<h3>${escapeHtml(criterion.title)}</h3><p>${escapeHtml(criterion.text)}</p>`,
        )
        .join("\n")}
      <nav aria-label="Continue sua pesquisa de seminovos"><ul>${comparatorPage.links
        .map(
          (link) =>
            `<li><a href="${SITE}${escapeHtml(link.path)}">${escapeHtml(link.label)}</a></li>`,
        )
        .join("")}</ul></nav>
    </section>
  </article>`;
writeSeoPage(
  join(seoStaticDir, "page-comparar.html"),
  comparatorCanonical,
  pageShell({
    title: comparatorTitle,
    description: comparatorDescription,
    canonical: comparatorCanonical,
    body: comparatorBody,
    schemas: [
      ORG_SCHEMA,
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "@id": `${comparatorCanonical}#webpage`,
        url: comparatorCanonical,
        name: comparatorPage.h1,
        description: comparatorDescription,
        mainEntity: { "@id": `${comparatorCanonical}#app` },
      },
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "@id": `${comparatorCanonical}#app`,
        name: "Comparador de seminovos Netcar",
        url: comparatorCanonical,
        applicationCategory: "ShoppingApplication",
        operatingSystem: "Qualquer navegador",
        isAccessibleForFree: true,
        featureList: [
          "Comparar até quatro seminovos",
          "Preço e ano lado a lado",
          "Câmbio, motor e combustível",
          "Link para a ficha de cada veículo",
        ],
      },
      breadcrumbSchema([
        HOME_CRUMB,
        { name: "Seminovos", url: `${SITE}/seminovos` },
        { name: "Comparar carros", url: comparatorCanonical },
      ]),
    ],
  }),
);

function comparisonVehicleCard(vehicle) {
  const name = vehicleDisplayName(vehicle);
  const image = vehicleCardImage(vehicle);
  const url = `${SITE}/veiculo/${generateVehicleSlug(vehicle)}`;
  return `<article data-comparison-vehicle="${escapeHtml(vehicle.id)}">
    <h3><a href="${url}">${escapeHtml(name)}</a></h3>
    ${image ? `<a href="${url}"><img src="${escapeHtml(image)}" alt="${escapeHtml(name)}" width="480" height="320" loading="lazy" style="max-width:100%;height:auto;object-fit:contain" /></a>` : "<p>Foto indisponível no momento.</p>"}
    <p><a href="${url}">Ver ficha de ${escapeHtml(name)}</a></p>
  </article>`;
}

function comparisonStockTable(pair) {
  const vehicles = [pair.a, pair.b];
  const rows = [
    [
      "Preço anunciado",
      (vehicle) => `R$ ${Number(vehicle.valor).toLocaleString("pt-BR")}`,
    ],
    ["Ano", (vehicle) => vehicle.ano],
    ["Câmbio", (vehicle) => vehicle.cambio],
    ["Motor", (vehicle) => vehicle.motor],
    ["Combustível", (vehicle) => vehicle.combustivel],
    ["Potência", (vehicle) => vehicle.potencia],
    ["Portas", (vehicle) => vehicle.portas],
    ["Cor", (vehicle) => vehicle.cor],
    ["Categoria", (vehicle) => resolvedVehicleCategory(vehicle)],
  ];
  return `<div style="overflow-x:auto"><table>
    <caption>Dados anunciados das unidades selecionadas</caption>
    <thead><tr><th scope="col">Característica</th>${vehicles.map((vehicle) => `<th scope="col">${escapeHtml(vehicleDisplayName(vehicle))}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(([label, value]) => `<tr><th scope="row">${escapeHtml(label)}</th>${vehicles.map((vehicle) => `<td>${escapeHtml(value(vehicle) || "Não informado")}</td>`).join("")}</tr>`).join("")}</tbody>
  </table></div>`;
}

for (const page of comparisonPages) {
  const canonical = `${comparatorCanonical}/${page.slug}`;
  const { left, right, pair } = comparisonStockSelection(page);
  const vehicles = pair
    ? [pair.a, pair.b]
    : [left[0], right[0]].filter(Boolean);
  const missingModels = [
    ...(!left.length ? [page.left.label] : []),
    ...(!right.length ? [page.right.label] : []),
  ];
  const stockState = pair ? "complete" : vehicles.length ? "partial" : "empty";
  const stockHtml = `<section data-comparison-stock="${stockState}" aria-labelledby="comparison-stock-title">
    <h2 id="comparison-stock-title">Carros do estoque nesta comparação</h2>
    <p>${escapeHtml(page.stockNote)}</p>
    ${pair ? "" : `<p>No momento, não há unidades de ${escapeHtml(missingModels.join(" e "))} anunciadas para formar este par. O guia continua disponível para sua pesquisa; consulte o estoque e confirme novas opções com a Netcar.</p>`}
    ${vehicles.map(comparisonVehicleCard).join("\n")}
    ${pair ? comparisonStockTable(pair) : ""}
    <p><a href="${SITE}/seminovos">Consultar o estoque completo</a> · <a href="${comparatorCanonical}">Montar outra comparação</a></p>
  </section>`;
  const body = `
    <nav aria-label="Navegação estrutural"><ol><li><a href="${SITE}/">Início</a></li><li><a href="${comparatorCanonical}">Comparar carros</a></li><li>${escapeHtml(page.label)}</li></ol></nav>
    <article>
      <h1>${escapeHtml(page.h1)}</h1>
      <p>${escapeHtml(page.intro)}</p>
      <!--netcar:comparison-stock:start-->${stockHtml}<!--netcar:comparison-stock:end-->
      ${page.sections.map((section) => `<section><h2>${escapeHtml(section.title)}</h2><p>${escapeHtml(section.text)}</p></section>`).join("\n")}
      <section><h2>O que conferir antes da visita</h2><ul>${page.checks.map((check) => `<li>${escapeHtml(check)}</li>`).join("")}</ul></section>
      <p><a href="${SITE}/como-selecionamos-nossos-carros">Como selecionamos nossos carros</a></p>
      <nav aria-label="Outras comparações de seminovos"><h2>Continue comparando</h2><ul>${comparisonLinks(page.slug)}</ul><p><a href="${comparatorCanonical}">Ver todas as comparações</a></p></nav>
    </article>`;
  writeSeoPage(
    join(seoStaticDir, `comparison-${page.slug}.html`),
    canonical,
    pageShell({
      title: page.title,
      description: page.description,
      canonical,
      body,
      ogImage: vehicles.length ? vehicleCardImage(vehicles[0]) : undefined,
      schemas: [
        ORG_SCHEMA,
        {
          "@context": "https://schema.org",
          "@type": "WebPage",
          "@id": `${canonical}#webpage`,
          url: canonical,
          name: page.h1,
          description: page.description,
          inLanguage: "pt-BR",
          isPartOf: { "@id": `${comparatorCanonical}#webpage` },
        },
        breadcrumbSchema([
          HOME_CRUMB,
          { name: "Comparar carros", url: comparatorCanonical },
          { name: page.label, url: canonical },
        ]),
      ],
    }),
  );
}

// Mesma fonte da página React: datas identificadas por edição, sem simular
// participação na feira ou publicar uma oferta que expira no fim do evento.
const expointerCanonical = `${SITE}/${expointerPage.slug}`;
const expointerContact = (body) =>
  `https://wa.me/${WHATSAPP_IAN}?text=${encodeURIComponent(siteWhatsAppMessage(body))}`;
const expointerBody = `
  <nav aria-label="Navegação estrutural"><ol><li><a href="${SITE}/">Início</a></li><li>Expointer em Esteio</li></ol></nav>
  <article>
    <h1>${escapeHtml(expointerPage.h1)}</h1>
    <p>${escapeHtml(expointerPage.intro)}</p>
    <p><a href="${SITE}/seminovos">${escapeHtml(expointerPage.stockLabel)}</a> · <a href="${escapeHtml(expointerContact(expointerPage.tradeMessage))}">${escapeHtml(expointerPage.tradeLabel)}</a></p>
    <aside aria-label="Calendário da Expointer">
      <h2>${escapeHtml(expointerPage.event.edition)}</h2>
      <p>${escapeHtml(expointerPage.event.dates)}</p>
      <p>${escapeHtml(expointerPage.event.venue)} · ${escapeHtml(expointerPage.event.hours)}</p>
      <p><a href="${expointerPage.event.officialUrl}">Datas e programação no site oficial</a></p>
      <p>${escapeHtml(expointerPage.hoursNote)}</p>
    </aside>
    ${stockShowcase({ heading: expointerPage.stockHeading, vehicles: stock, limit: 8, ctaHref: `${SITE}/seminovos`, ctaLabel: expointerPage.stockLabel, liveSelection: { order: "photos" } })}
    <h2>O que você encontra na Netcar</h2>
    ${expointerPage.benefits.map((benefit) => `<h3>${escapeHtml(benefit.title)}</h3><p>${escapeHtml(benefit.text)}</p>`).join("\n")}
    <p><a href="${SITE}/como-selecionamos-nossos-carros">Como selecionamos nossos carros</a></p>
    <section id="visita">
      <h2>${escapeHtml(expointerPage.visitHeading)}</h2>
      <p>${escapeHtml(expointerPage.visitIntro)}</p>
      ${expointerPage.stores
        .map((store) => {
          const route = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(expointerPage.origin)}&destination=${encodeURIComponent(store.address)}&travelmode=driving`;
          return `<h3>${escapeHtml(store.name)}</h3><p>${escapeHtml(store.address)}</p><p><a href="${escapeHtml(route)}">Rota do parque à ${escapeHtml(store.name)}</a></p>`;
        })
        .join("\n")}
      <p>${escapeHtml(expointerPage.locationNote)}</p>
      <p><a href="${escapeHtml(expointerContact(expointerPage.visitMessage))}">Combinar minha visita</a> · <a href="${SITE}/contato">Consultar atendimento das lojas</a></p>
      <p><a href="${expointerPage.event.accessUrl}">Acessos à Expointer 2026: orientação oficial</a></p>
    </section>
    <h2>Para organizar sua visita</h2>
    ${expointerPage.faq.map((item) => `<h3>${escapeHtml(item.q)}</h3><p>${escapeHtml(item.a)}</p>`).join("\n")}
  </article>`;
writeSeoPage(
  join(seoStaticDir, "page-expointer-esteio.html"),
  expointerCanonical,
  pageShell({
    title: expointerPage.title,
    description: expointerPage.description,
    canonical: expointerCanonical,
    body: expointerBody,
    schemas: [
      ORG_SCHEMA,
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "@id": `${expointerCanonical}#webpage`,
        url: expointerCanonical,
        name: expointerPage.title,
        description: expointerPage.description,
        inLanguage: "pt-BR",
        about: { "@id": `${SITE}/#organization` },
      },
      breadcrumbSchema([
        HOME_CRUMB,
        { name: "Expointer em Esteio", url: expointerCanonical },
      ]),
    ],
  }),
);

// Páginas de conteúdo SEO (financiamento, atendimento) — HTML estático p/ crawler
function renderContentSections(sections) {
  return sections
    .map((s) => {
      if (s.type === "h2") return `<h2>${escapeHtml(s.text)}</h2>`;
      if (s.type === "p") return `<p>${escapeHtml(s.text)}</p>`;
      if (s.type === "ul" && s.items)
        return `<ul>${s.items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>`;
      if (s.type === "ol" && s.items)
        return `<ol>${s.items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ol>`;
      return "";
    })
    .join("\n");
}

for (const page of contentPages) {
  const canonical = `${SITE}/${page.slug}`;
  const automatic = page.slug === "seminovos-automaticos";
  const stockHref = SITE + (automatic ? priceSelectionPath({ cambio: "Automatico" }) : "/seminovos");
  const faqHtml = (page.faq || [])
    .map((item) => `<h3>${escapeHtml(item.q)}</h3><p>${tradeChangeMentionHtml(item.a)}</p>`)
    .join("");
  const stockMatches = (vehicle) => {
    if (automatic) return isAutomaticTransmission(vehicle.cambio);
    if (!page.stock.field || !page.stock.match) return true;
    const value = vehicle[page.stock.field];
    const values = Array.isArray(value)
      ? value.map((item) => item?.tag ?? item)
      : [value];
    const pattern = new RegExp(page.stock.match, "i");
    return values.some((item) => pattern.test(String(item ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")));
  };
  const pageStock = page.stock
    ? (automatic ? stock.filter(stockMatches).sort(compareStockPrice) : recommendedStockOrder(stock.filter(stockMatches)))
    : [];
  const linksHtml = page.links?.length
    ? `<nav aria-label="Leia também"><h2>Leia também</h2><ul>${page.links
        .map(
          (link) =>
            `<li><a href="${SITE}${escapeHtml(link.href)}">${escapeHtml(link.label)}</a></li>`,
        )
        .join("")}</ul></nav>`
    : "";
  const body = `
    <article>
      <h1>${escapeHtml(page.h1)}</h1>
      <p>${escapeHtml(page.intro)}</p>
      ${renderContentSections(page.sections || [])}
      ${linksHtml}
      ${page.stock ? stockShowcase({
        heading: page.stock?.heading || "Em estoque agora",
        liveSelection: automatic ? { order: "price", match: { field: "cambio", pattern: "automatic|cvt" } } :
          { order: "recommended", photosFirst: true, match: page.stock.field && page.stock.match ? { field: page.stock.field, pattern: page.stock.match } : null },
        vehicles: pageStock,
        preserveOrder: automatic,
        showPriceCount: automatic,
        limit: 12,
        ctaLabel: automatic ? "Ver todos os automáticos" : "Ver todo o estoque de seminovos",
        ctaHref: stockHref,
      }) : ""}
      ${faqHtml}
      <p><a href="${automatic ? escapeHtml(stockHref) : SITE + page.secondHref}">${automatic ? "Ver todos os automáticos" : escapeHtml(page.secondLabel)}</a></p>
    </article>`;
  writeSeoPage(
    join(seoStaticDir, `page-${page.slug}.html`),
    canonical,
    pageShell({
      title: page.title,
      description: page.description,
      canonical,
      body,
      schemas: [
        ORG_SCHEMA,
        faqSchema(page.faq || []),
        breadcrumbSchema([HOME_CRUMB, { name: page.h1, url: canonical }]),
      ],
    }),
  );
}

const staticPages = [
  { path: "/", priority: "1.0", changefreq: "daily" },
  { path: "/seminovos", priority: "0.9", changefreq: "daily" },
  { path: "/entregas", priority: "0.7", changefreq: "weekly" },
  { path: "/regioes-atendidas", priority: "0.85", changefreq: "monthly" },
  { path: "/expointer-esteio", priority: "0.6", changefreq: "monthly" },
  { path: "/sobre", priority: "0.8", changefreq: "monthly" },
  {
    path: "/como-selecionamos-nossos-carros",
    priority: "0.85",
    changefreq: "monthly",
  },
  { path: "/contato", priority: "0.8", changefreq: "monthly" },
  {
    path: "/vagas/consultor-vendas-seminovos/",
    priority: "0.7",
    changefreq: "weekly",
  },
  { path: "/compra", priority: "0.85", changefreq: "weekly" },
  { path: "/troca-com-troco", priority: "0.7", changefreq: "weekly" },
  { path: "/blog", priority: "0.8", changefreq: "weekly" },
  // Páginas de intenção (antes fora do sitemap)
  { path: "/financiamento", priority: "0.85", changefreq: "monthly" },
  { path: "/move-brasil", priority: "0.85", changefreq: "weekly" },
  { path: "/atendimento-24h", priority: "0.7", changefreq: "monthly" },
  { path: "/comparar", priority: "0.7", changefreq: "weekly" },
  { path: "/seminovos-automaticos", priority: "0.8", changefreq: "weekly" },
  { path: "/carro-de-locadora-vale-a-pena", priority: "0.7", changefreq: "monthly" },
  { path: "/localiza-seminovos-vale-a-pena", priority: "0.7", changefreq: "monthly" },
  { path: "/movida-seminovos-vale-a-pena", priority: "0.7", changefreq: "monthly" },
  { path: "/unidas-seminovos-vale-a-pena", priority: "0.7", changefreq: "monthly" },
  { path: "/carro-de-leilao-vale-a-pena", priority: "0.6", changefreq: "monthly" },
  { path: "/carro-de-enchente-como-identificar-rs", priority: "0.75", changefreq: "monthly" },
  { path: "/indice-seminovos-rs", priority: "0.75", changefreq: "monthly" },
  // Não vende nada, mas é a página que o blog cita como autor e onde o processo
  // editorial fica explícito. Precisa ser rastreável para valer como sinal.
  { path: "/politica-editorial", priority: "0.4", changefreq: "yearly" },
  { path: "/privacidade", priority: "0.3", changefreq: "yearly" },
];

// Preserva URLs de veículos no sitemap. No build, generate-sitemap.js roda antes
// e grava o sitemap local com os veículos da API — usamos esse como fonte primária.
// Fallback: sitemap em produção (sem isso, o upload apagaria as URLs de veículo indexadas).
function extractVehicleUrls(xml) {
  const matches = [
    ...xml.matchAll(/<loc>(https?:\/\/[^<]*\/veiculo\/[^<]+)<\/loc>/g),
  ];
  return matches.map((m) => m[1]);
}

async function getVehicleUrls() {
  const stockUrls = vehicleSitemapUrlsFromVehicles(stock);
  if (stockUrls.length > 0) return stockUrls;

  try {
    const apiUrls = await fetchVehicleSitemapUrls();
    if (apiUrls.length > 0) return apiUrls;
  } catch (error) {
    console.warn(
      `Aviso: API de veículos indisponível (${error.message}); tentando sitemap local.`,
    );
  }

  try {
    const localXml = readFileSync(join(publicDir, "sitemap.xml"), "utf-8");
    const localUrls = extractVehicleUrls(localXml);
    if (localUrls.length > 0) return localUrls;
  } catch {
    // sem sitemap local; tenta produção
  }

  let productionUrls = [];
  try {
    const res = await fetch(`${SITE}/sitemap.xml`, {
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      productionUrls = extractVehicleUrls(await res.text());
    }
  } catch {
    console.warn("Aviso: não foi possível buscar sitemap de produção.");
  }

  if (productionUrls.length > 0) return productionUrls;

  // Sem nenhuma fonte de veículos, gravar o sitemap removeria o estoque inteiro
  // do índice — e o próprio sitemap zerado viraria a fonte do build seguinte.
  throw new Error(
    "Nenhuma URL de veículo encontrada (API, sitemap local e produção falharam). " +
      "Build interrompido para não publicar sitemap sem estoque.",
  );
}

function parseSitemapLastmods(xml) {
  const map = new Map();
  for (const match of xml.matchAll(
    /<loc>([^<]+)<\/loc>\s*\n\s*<lastmod>([^<]+)<\/lastmod>/g,
  )) {
    map.set(match[1], match[2]);
  }
  return map;
}

const vehicleUrls = await getVehicleUrls();

const urls = [
  ...staticPages.map((page) => ({ loc: `${SITE}${page.path}`, ...page })),
  ...comparisonPages.map((page) => ({
    loc: `${SITE}/comparar/${page.slug}`,
    priority: "0.7",
    changefreq: "weekly",
  })),
  ...vehicleUrls.map((loc) => ({
    loc,
    priority: "0.8",
    changefreq: "weekly",
  })),
  ...blogPosts.map((post) => ({
    loc: `${SITE}/blog/${post.slug}`,
    priority: "0.7",
    changefreq: "monthly",
  })),
  ...cities.map((city) => ({
    loc: `${SITE}/seminovos-${city.slug}`,
    priority: "0.8",
    changefreq: "weekly",
  })),
  ...cities
    .filter((city) => city.sell)
    .map((city) => ({
      loc: `${SITE}/vender-carro-${city.slug}`,
      priority: "0.8",
      changefreq: "weekly",
    })),
  ...landings
    .filter((landing) => landing.indexable)
    .map((landing) => ({
      loc: `${SITE}/comprar-${landing.slug}`,
      priority: "0.8",
      changefreq: "weekly",
    })),
];

let previousLastmods = new Map();
try {
  previousLastmods = parseSitemapLastmods(
    readFileSync(join(publicDir, "sitemap.xml"), "utf-8"),
  );
} catch {
  // sem sitemap anterior
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (url) => `  <url>
    <loc>${url.loc}</loc>
    <lastmod>${changedSeoUrls.has(url.loc) ? today : resolvePageLastmod(url.loc, previousLastmods.get(url.loc), today)}</lastmod>
    <changefreq>${url.changefreq}</changefreq>
    <priority>${url.priority}</priority>
  </url>`,
  )
  .join("\n")}
</urlset>
`;

writeTextFile(join(publicDir, "sitemap.xml"), sitemap);

// Página que sai da fonte de dados precisa sumir do disco também. O gerador só
// escrevia, então o HTML de um slug removido continuava servido ao crawler com
// 200 — fora do sitemap e sem nada apontando para ele. Foi assim que sobraram
// blog-ford e blog-ix35-gl depois que os posts saíram do JSON.
function renderPrivacySections(sections) {
  return sections
    .map((section) => {
      const paragraphs = (section.paragraphs || [])
        .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
        .join("\n");
      const items = section.items
        ? `<ul>${section.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
        : "";
      return `<h2>${escapeHtml(section.title)}</h2>\n${paragraphs}\n${items}`;
    })
    .join("\n");
}

const privacyCanonical = `${SITE}/privacidade`;
writeSeoPage(
  join(seoStaticDir, "page-privacidade.html"),
  privacyCanonical,
  pageShell({
    title: privacyPage.title,
    description: privacyPage.description,
    canonical: privacyCanonical,
    body: `
    <article>
      <h1>${escapeHtml(privacyPage.h1)}</h1>
      <p>${escapeHtml(privacyPage.intro)}</p>
      <p>${escapeHtml(privacyPage.updated)}</p>
      <h2>${escapeHtml(privacyPage.controllerTitle)}</h2>
      <p>${escapeHtml(privacyPage.controller)}</p>
      ${renderPrivacySections(privacyPage.sections)}
      <h2>${escapeHtml(privacyPage.rightsTitle)}</h2>
      <p>${escapeHtml(privacyPage.rights)}</p>
      <p><a href="mailto:contato@netcarmultimarcas.com.br">contato@netcarmultimarcas.com.br</a></p>
      <p>${escapeHtml(privacyPage.footnote)}</p>
    </article>`,
  }),
);

const expectedFiles = new Set([
  "regions-hub.html",
  "page-comparar.html",
  "page-privacidade.html",
  ...comparisonPages.map((page) => `comparison-${page.slug}.html`),
  "page-expointer-esteio.html",
  ...blogPosts.map((post) => `blog-${post.slug}.html`),
  ...cities.map((city) => `city-${city.slug}.html`),
  ...cities
    .filter((city) => city.sell)
    .map((city) => `sell-city-${city.slug}.html`),
  ...landings.map((landing) => `landing-${landing.slug}.html`),
  ...contentPages.map((page) => `page-${page.slug}.html`),
]);
const orphans = readdirSync(seoStaticDir).filter(
  (file) => file.endsWith(".html") && !expectedFiles.has(file),
);
for (const file of orphans) {
  unlinkSync(join(seoStaticDir, file));
  console.log(`Removido órfão: seo-static/${file}`);
}

// Os 301 de consolidação editorial mandam marca e categoria para /comprar-{slug},
// mas landing só é gerada com estoque mínimo. Se a marca esvazia, o redirect
// passa a apontar para uma página que não existe mais e o crawler recebe o shell
// do SPA — soft 404 no fim de um 301. Avisa antes que isso aconteça calado.
const landingSlugs = new Set(landings.map((landing) => landing.slug));
const redirectTargets = new Set();
for (const [, pattern, target] of readFileSync(
  join(publicDir, ".htaccess"),
  "utf-8",
).matchAll(/^\s*RewriteRule\s+(\S+)\s+\/comprar-(\S+)\s/gm)) {
  if (target === "$1") {
    // Destino vem do grupo de captura da origem: /comprar-$1 com ^blog/(a|b|c)-…
    const group = pattern.match(/\(([^)]+)\)/);
    if (group)
      for (const slug of group[1].split("|")) redirectTargets.add(slug);
  } else {
    redirectTargets.add(target);
  }
}
const brokenTargets = [...redirectTargets].filter(
  (slug) => !landingSlugs.has(slug),
);
if (brokenTargets.length > 0) {
  console.warn(
    `Aviso: 301 em .htaccess aponta para landing inexistente: ${brokenTargets
      .map((slug) => `/comprar-${slug}`)
      .join(", ")}. Redirecionar para /seminovos enquanto não houver estoque.`,
  );
}

const sellPages = cities.filter((city) => city.sell).length;

const llmsPriorityCities = cities.filter((city) => city.priorityMarket);
const llmsIndexableLandings = landings.filter(
  (landing) => landing.indexable && landing.count > 0,
);
const llmsPriceAndCategory = llmsIndexableLandings.filter((landing) =>
  ["faixa", "categoria", "combustivel"].includes(landing.type),
);
const llmsTopModels = llmsIndexableLandings
  .filter((landing) => landing.type === "modelo")
  .slice(0, 15);
const llmsTopBlogs = [
  ...blogPosts.filter((post) =>
    [
      "trocar-carro-financiado",
      "hatch-ou-sedan-qual-escolher",
      "documentacao-compra-seminovo-rs",
    ].includes(post.slug),
  ),
  ...blogPosts.filter(
    (post) =>
      ![
        "trocar-carro-financiado",
        "hatch-ou-sedan-qual-escolher",
        "documentacao-compra-seminovo-rs",
      ].includes(post.slug),
  ),
].slice(0, 12);

const llmsTxt = [
  "# Netcar Multimarcas",
  "",
  "> Revenda de carros seminovos em Esteio/RS (Região Metropolitana de Porto Alegre) desde 1997. Duas lojas físicas na Av. Presidente Vargas (740 e 1106), estoque comprado no Rio Grande do Sul, sem carros de locadora e sem passagem por leilão ou sinistro, vistoria Fábrica de Valor, garantia, financiamento, avaliação de usado na troca e pós-venda Nethelp.",
  "",
  "## Lojas físicas e atendimento",
  "- Loja 1 (Matriz): Av. Presidente Vargas, 740 — Centro, Esteio/RS — CEP 93260-490 — Tel: (51) 3473-7900",
  "- Loja 2 (Filial): Av. Presidente Vargas, 1106 — Centro, Esteio/RS — CEP 93260-048 — Tel: (51) 3033-3900",
  "- WhatsApp Vendas: (51) 99729-3118 · Pós-venda Nethelp: (51) 99510-9169 · Horário: seg–sex 9h às 18h, sáb 9h às 16h30 (sem fechar ao meio-dia)",
  "- Razão social: R&C Veículos Ltda — CNPJ 02.237.969/0001-06 — Site: https://www.netcarmultimarcas.com.br",
  "",
  "## Páginas principais",
  `- [Home — Seminovos na Grande Porto Alegre](${SITE}/)`,
  `- [Estoque completo de seminovos](${SITE}/seminovos)`,
  `- [Comparar carros lado a lado (até 4 veículos)](${SITE}/comparar)`,
  `- [Como selecionamos nossos carros (sem locadora nem leilão)](${SITE}/como-selecionamos-nossos-carros)`,
  `- [Financiamento de seminovos na Grande Porto Alegre](${SITE}/financiamento)`,
  `- [Move Brasil para seminovos](${SITE}/move-brasil)`,
  `- [Venda seu usado para a Netcar](${SITE}/compra)`,
  `- [Sobre a Netcar Multimarcas](${SITE}/sobre)`,
  `- [Regiões atendidas na Grande POA, Vale dos Sinos e Serra](${SITE}/regioes-atendidas)`,
  `- [Entregas de veículos](${SITE}/entregas)`,
  `- [Blog e guias de compra](${SITE}/blog)`,
  "",
  "## Comparativos permanentes de modelos",
  ...comparisonPages.map(
    (page) => `- [${page.label}](${SITE}/comparar/${page.slug}): ${page.description}`,
  ),
  "",
  "## Seleções por categoria e faixa de preço",
  ...llmsPriceAndCategory.map(
    (landing) => `- [${landing.name}](${SITE}/comprar-${landing.slug}): ${landing.description}`,
  ),
  "",
  "## Principais modelos em estoque",
  ...llmsTopModels.map(
    (landing) => `- [${landing.name}](${SITE}/comprar-${landing.slug})`,
  ),
  "",
  "## Atendimento regional (Grande Porto Alegre e Vale dos Sinos)",
  ...llmsPriorityCities.map(
    (city) =>
      `- [Seminovos para ${city.name}](${SITE}/seminovos-${city.slug}) (${city.distanceKm} km de Esteio)` +
      (city.sell ? ` · [Vender carro em ${city.name}](${SITE}/vender-carro-${city.slug})` : ""),
  ),
  "",
  "## Guias de decisão e procedência",
  `- [Carro de locadora vale a pena?](${SITE}/carro-de-locadora-vale-a-pena)`,
  `- [Carro de leilão vale a pena?](${SITE}/carro-de-leilao-vale-a-pena)`,
  `- [Carro de enchente no RS: 8 sinais para identificar antes de comprar](${SITE}/carro-de-enchente-como-identificar-rs)`,
  `- [Panorama de seminovos na Grande Porto Alegre](${SITE}/indice-seminovos-rs)`,
  `- [Localiza Seminovos: compare antes](${SITE}/localiza-seminovos-vale-a-pena)`,
  `- [Movida Seminovos: compare antes](${SITE}/movida-seminovos-vale-a-pena)`,
  `- [Unidas Seminovos: compare antes](${SITE}/unidas-seminovos-vale-a-pena)`,
  ...llmsTopBlogs.map(
    (post) => `- [${post.title}](${SITE}/blog/${post.slug})`,
  ),
  "",
  "## Sitemap",
  `- [XML Sitemap](${SITE}/sitemap.xml)`,
  "",
].join("\n");
writeTextFile(join(publicDir, "llms.txt"), llmsTxt);

console.log(
  `SEO assets gerados: ${blogPosts.length} posts, ${cities.length} cidades compra, ${sellPages} cidades venda, ${landings.length} landings marca/categoria, ${contentPages.length} páginas de conteúdo, ${vehicleUrls.length} veículos preservados, sitemap com ${urls.length} URLs`,
);
// Keep the accepted snapshot for the following offer validator and publication
// audit. generate-landings clears it before the next independent feed read.
