#!/usr/bin/env node
// Gera o registro publicado da Tabela FIPE do estoque atual.
// Fontes: XML público do Automacar (codigofipe + ano-modelo + combustível) e a
// Tabela FIPE do mês corrente via Parallelum v2 (espelho da tabela oficial).
// Somente leitura nas fontes; grava apenas src/data/fipeReference.json e
// public/seo/fipe-reference.json. Não altera XML/ERP nem publica o site.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const XML_URL = process.env.FIPE_XML_URL || "https://www.netcarmultimarcas.com.br/automacar/xml.xml";
const STOCK_URL = process.env.FIPE_STOCK_URL || "https://www.netcarmultimarcas.com.br/api/v1/veiculos?limit=200";
const FIPE_BASE = "https://parallelum.com.br/fipe/api/v2";
const dataOut = new URL("../src/data/fipeReference.json", import.meta.url);
const publicOut = new URL("../public/seo/fipe-reference.json", import.meta.url);

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const args = process.argv.slice(2);
const publish = args.includes("--publish");
const xmlFile = args.find((a) => a.startsWith("--xml="))?.slice(6);
const stockFile = args.find((a) => a.startsWith("--stock="))?.slice(8);

const saoPauloMonth = (date = new Date()) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).formatToParts(date).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}`;
};
const normalize = (v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getText(url) {
  const res = await fetch(url, { headers: { "User-Agent": "NetcarSiteFipe/1.0", Accept: "*/*" }, signal: AbortSignal.timeout(40000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.text();
}
async function getJson(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try { return JSON.parse(await getText(url)); } catch (error) {
      if (attempt === 2) throw error;
      await sleep(1500 * (attempt + 1));
    }
  }
}
const decode = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').trim();
function parseXml(xml) {
  const out = new Map();
  for (const [, block] of xml.matchAll(/<veiculo>([\s\S]*?)<\/veiculo>/g)) {
    const g = (tag) => { const m = block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "i")); return m ? decode(m[1]) : ""; };
    out.set(g("codigo_anuncio_revenda"), { fipeCode: g("codigofipe"), modelYear: Number(g("ano_modelo")), fuel: g("combustivel"), plate: g("placa").toUpperCase() });
  }
  return out;
}
const money = (s) => {
  const n = Number(String(s ?? "").replace(/[^\d,]/g, "").replace(",", "."));
  return Number.isFinite(n) ? Math.round(n) : 0;
};
const unitKeyForPlate = (plate) => /^(?:[A-Z]{3}-?\d{4}|[A-Z]{3}\d[A-Z]\d{2})$/.test(plate)
  ? `plate-sha256:${createHash("sha256").update(plate.replace("-", "")).digest("hex")}` : undefined;

// Correções revisadas quando o código FIPE do ERP aponta outra versão.
let overrides = {};
try { overrides = JSON.parse(readFileSync(new URL("../src/data/fipe-code-overrides.json", import.meta.url), "utf8")).overrides ?? {}; } catch { overrides = {}; }

const [xmlText, stockText, references] = await Promise.all([
  xmlFile ? readFileSync(xmlFile, "utf8") : getText(XML_URL),
  stockFile ? readFileSync(stockFile, "utf8") : getText(STOCK_URL),
  getJson(`${FIPE_BASE}/references`),
]);
const xml = parseXml(xmlText);
const stockJson = JSON.parse(stockText);
const stock = Array.isArray(stockJson) ? stockJson : stockJson.data;
if (!Array.isArray(stock) || !stock.length) throw new Error("Estoque vazio ou ilegível");
const current = references?.[0];
const refMonthName = normalize(current?.month).split("/")[0];
const refMonth = `${String(current?.month ?? "").split("/")[1]}-${String(MONTHS.findIndex((m) => normalize(m) === refMonthName) + 1).padStart(2, "0")}`;
const month = saoPauloMonth();
if (refMonth !== month) throw new Error(`Tabela FIPE mais recente (${current?.month}) não é do mês atual (${month})`);

const records = [];
const skipped = [];
const yearsCache = new Map();
for (const v of stock) {
  const id = String(v.id);
  const price = Number(v.valor) || 0;
  if (price <= 0) { skipped.push({ vehicleId: id, reason: "vendido" }); continue; }
  const x = xml.get(id);
  if (!x) { skipped.push({ vehicleId: id, reason: "fora do XML" }); continue; }
  const override = overrides[id];
  const plate = String(v.placa ?? x.plate).trim().toUpperCase();
  if (override && override.plate && override.plate !== plate) { skipped.push({ vehicleId: id, reason: "override de outra unidade" }); continue; }
  const code = override?.fipeCode || x.fipeCode;
  const modelYear = Number(v.ano) || x.modelYear;
  if (!/^\d{6}-\d$/.test(code) || !modelYear) { skipped.push({ vehicleId: id, reason: "sem código FIPE/ano" }); continue; }
  try {
    if (!yearsCache.has(code)) { yearsCache.set(code, await getJson(`${FIPE_BASE}/cars/${code}/years`)); await sleep(250); }
    const years = yearsCache.get(code);
    if (!Array.isArray(years)) throw new Error("anos indisponíveis");
    let candidates = years.filter((y) => y.code.split("-")[0] === String(modelYear));
    if (candidates.length > 1) {
      const fuel = normalize(v.combustivel || x.fuel);
      const byFuel = candidates.filter((y) => normalize(y.name).includes(fuel));
      if (byFuel.length === 1) candidates = byFuel;
    }
    if (candidates.length !== 1) { skipped.push({ vehicleId: id, reason: `ano-modelo ${modelYear} ambíguo/ausente na FIPE ${code}` }); continue; }
    const detail = await getJson(`${FIPE_BASE}/cars/${code}/years/${candidates[0].code}`);
    await sleep(250);
    const value = money(detail?.price);
    const detailMonth = normalize(detail?.referenceMonth);
    if (!value || detail?.codeFipe !== code || Number(detail?.modelYear) !== modelYear || !detailMonth.startsWith(refMonthName) || !detailMonth.endsWith(month.slice(0, 4))) {
      skipped.push({ vehicleId: id, reason: "valor FIPE ausente ou de outro mês/ano" });
      continue;
    }
    records.push({
      vehicleId: id,
      unitKey: unitKeyForPlate(plate),
      brand: String(v.marca ?? "").trim(),
      model: String(v.modelo ?? "").trim().replace(/\s+/g, " "),
      manufactureYear: Number(v.ano_fabricacao) || undefined,
      modelYear,
      fuel: String(v.combustivel ?? x.fuel).trim(),
      price,
      fipeCode: code,
      fipeModel: String(detail.model ?? "").trim().replace(/\s+/g, " "),
      fipeYearCode: candidates[0].code,
      fipeValue: value,
      ...(override ? { fipeCodeSource: "revisado", fipeCodeNote: override.note } : { fipeCodeSource: "xml" }),
    });
  } catch (error) {
    skipped.push({ vehicleId: id, reason: `consulta FIPE falhou: ${error.message}` });
  }
}
records.sort((a, b) => Number(a.vehicleId) - Number(b.vehicleId));
const registry = {
  schemaVersion: 1,
  referenceMonth: month,
  referenceLabel: current.month,
  generatedAt: new Date().toISOString(),
  sources: { stock: XML_URL, fipe: `${FIPE_BASE}/cars/{codigo}/years/{ano}` },
  records,
};
const text = `${JSON.stringify(registry, null, 2)}\n`;
writeFileSync(dataOut, text);
if (publish) { mkdirSync(new URL("../public/seo/", import.meta.url), { recursive: true }); writeFileSync(publicOut, text); }
const below = records.filter((r) => r.price < r.fipeValue);
console.log(`FIPE ${current.month}: ${records.length} carros à venda com valor FIPE; ${below.length} abaixo da FIPE.`);
for (const r of below) console.log(`  abaixo: ${r.vehicleId} ${r.model} ${r.price} < ${r.fipeValue}`);
for (const s of skipped.filter((s) => s.reason !== "vendido")) console.log(`  sem FIPE: ${s.vehicleId} ${s.reason}`);
