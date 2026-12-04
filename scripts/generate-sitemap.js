#!/usr/bin/env node

/**
 * Gera sitemap.xml com páginas estáticas + veículos disponíveis na API.
 * Uso: node scripts/generate-sitemap.js
 * Integrado ao npm run build.
 */

import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { writeTextFile } from "./lib/write-text-file.js";
import {
  fetchVehicleSitemapUrls,
  vehicleSitemapUrlsFromVehicles,
} from "./lib/vehicle-sitemap-urls.js";
import { readSeoBuildStockSnapshot } from "./lib/seo-stock-cache.js";
import { resolvePageLastmod } from "./lib/page-lastmod.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, "..");

const SITE_URL = "https://www.netcarmultimarcas.com.br";
const comparisonPages = JSON.parse(
  readFileSync(join(rootDir, "src/data/seo/comparisons.json"), "utf8"),
);

const STATIC_PAGES = [
  { loc: "/", changefreq: "daily", priority: "1.0" },
  { loc: "/seminovos", changefreq: "daily", priority: "0.9" },
  { loc: "/entregas", changefreq: "weekly", priority: "0.7" },
  { loc: "/regioes-atendidas", changefreq: "monthly", priority: "0.85" },
  { loc: "/expointer-esteio", changefreq: "monthly", priority: "0.6" },
  { loc: "/sobre", changefreq: "monthly", priority: "0.8" },
  {
    loc: "/como-selecionamos-nossos-carros",
    changefreq: "monthly",
    priority: "0.85",
  },
  { loc: "/contato", changefreq: "monthly", priority: "0.8" },
  { loc: "/vagas/consultor-vendas-seminovos/", changefreq: "weekly", priority: "0.7" },
  { loc: "/compra", changefreq: "monthly", priority: "0.7" },
  { loc: "/troca-com-troco", changefreq: "weekly", priority: "0.7" },
  { loc: "/blog", changefreq: "weekly", priority: "0.6" },
  { loc: "/comparar", changefreq: "weekly", priority: "0.8" },
  ...comparisonPages.map((page) => ({
    loc: `/comparar/${page.slug}`,
    changefreq: "weekly",
    priority: "0.7",
  })),
  { loc: "/seminovos-automaticos", changefreq: "weekly", priority: "0.8" },
  { loc: "/financiamento", changefreq: "monthly", priority: "0.8" },
  { loc: "/move-brasil", changefreq: "weekly", priority: "0.8" },
  { loc: "/atendimento-24h", changefreq: "monthly", priority: "0.7" },
  { loc: "/carro-de-locadora-vale-a-pena", changefreq: "monthly", priority: "0.7" },
  { loc: "/localiza-seminovos-vale-a-pena", changefreq: "monthly", priority: "0.7" },
  { loc: "/movida-seminovos-vale-a-pena", changefreq: "monthly", priority: "0.7" },
  { loc: "/unidas-seminovos-vale-a-pena", changefreq: "monthly", priority: "0.7" },
  { loc: "/carro-de-leilao-vale-a-pena", changefreq: "monthly", priority: "0.6" },
  { loc: "/carro-de-enchente-como-identificar-rs", changefreq: "monthly", priority: "0.75" },
  { loc: "/indice-seminovos-rs", changefreq: "monthly", priority: "0.75" },
  { loc: "/politica-editorial", changefreq: "yearly", priority: "0.4" },
  { loc: "/privacidade", changefreq: "yearly", priority: "0.3" },
];

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildUrlEntry(loc, changefreq, priority, lastmod) {
  const lines = ["  <url>", `    <loc>${escapeXml(loc)}</loc>`];
  if (lastmod) lines.push(`    <lastmod>${lastmod}</lastmod>`);
  lines.push(`    <changefreq>${changefreq}</changefreq>`);
  lines.push(`    <priority>${priority}</priority>`);
  lines.push("  </url>");
  return lines.join("\n");
}

async function fetchAvailableVehicles() {
  const snapshot = readSeoBuildStockSnapshot(rootDir);
  const urls = snapshot?.vehicles.length
    ? vehicleSitemapUrlsFromVehicles(snapshot.vehicles)
    : await fetchVehicleSitemapUrls();
  return urls.map((loc) => ({ loc }));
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

async function main() {
  console.log("Gerando sitemap.xml...");
  const cities = JSON.parse(
    readFileSync(join(rootDir, "src", "data", "seo", "cities.json"), "utf-8"),
  );
  let landings = [];
  try {
    landings = JSON.parse(
      readFileSync(
        join(rootDir, "src", "data", "seo", "landings.json"),
        "utf-8",
      ),
    ).filter((landing) => landing.indexable);
  } catch {
    console.warn(
      "  Aviso: landings.json indisponível; sitemap inicial sem landings transacionais.",
    );
  }

  let vehicleUrls = [];
  try {
    vehicleUrls = await fetchAvailableVehicles();
    console.log(`  ${vehicleUrls.length} veículos disponíveis encontrados`);
  } catch (error) {
    console.warn(
      `  Aviso: não foi possível buscar veículos (${error.message}). Sitemap terá só páginas estáticas.`,
    );
  }

  const today = new Date().toISOString().split("T")[0];
  const outputPath = join(rootDir, "public", "sitemap.xml");
  let previousLastmods = new Map();
  try {
    previousLastmods = parseSitemapLastmods(readFileSync(outputPath, "utf-8"));
  } catch {
    // primeiro build
  }

  const entries = [];

  for (const page of STATIC_PAGES) {
    const loc = `${SITE_URL}${page.loc}`;
    const lastmod = resolvePageLastmod(loc, previousLastmods.get(loc), today);
    entries.push(buildUrlEntry(loc, page.changefreq, page.priority, lastmod));
  }

  for (const city of cities) {
    for (const path of [
      `/seminovos-${city.slug}`,
      `/vender-carro-${city.slug}`,
    ]) {
      const loc = `${SITE_URL}${path}`;
      const lastmod = previousLastmods.get(loc) ?? today;
      entries.push(buildUrlEntry(loc, "weekly", "0.8", lastmod));
    }
  }

  for (const landing of landings) {
    const loc = `${SITE_URL}/comprar-${landing.slug}`;
    const lastmod = previousLastmods.get(loc) ?? today;
    entries.push(buildUrlEntry(loc, "weekly", "0.8", lastmod));
  }

  for (const vehicle of vehicleUrls) {
    const loc = vehicle.loc;
    const lastmod = previousLastmods.get(loc) ?? today;
    entries.push(buildUrlEntry(loc, "weekly", "0.8", lastmod));
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries.join("\n"),
    "</urlset>",
    "",
  ].join("\n");

  const wrote = writeTextFile(outputPath, xml);
  console.log(
    `  ${wrote ? "Salvo" : "Sem alterações"} em ${outputPath} (${STATIC_PAGES.length + cities.length * 2 + landings.length + vehicleUrls.length} URLs)`,
  );
}

main().catch((error) => {
  console.error("Erro ao gerar sitemap:", error);
  process.exit(1);
});
