import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { modelLanding, priceLanding, marcaLanding, STOCK_CUTS } from "../generate-landings.js";
import { MODEL_BUYER_GUIDES } from "../lib/model-buyer-guides.mjs";
import { MODEL_HUBS } from "../lib/stock-model-hubs.mjs";

const compass = {
  slug: "jeep-compass",
  marca: "JEEP",
  modelo: "COMPASS",
  name: "Jeep Compass",
};

const budget = {
  slug: "automaticos-ate-100-mil",
  name: "Automáticos até R$ 100 mil",
  title: "Automáticos até R$ 100 mil na Grande POA | Netcar",
  h1: "Carros automáticos até R$ 100 mil",
  filters: { cambio: "AUTOMATICO", precoMax: 100000 },
};

function vehicle(overrides = {}) {
  return {
    marca: "JEEP",
    modelo: "COMPASS LONGITUDE",
    valor: 99000,
    ano: 2021,
    km: 42000,
    cambio: "AUTOMATICO",
    ...overrides,
  };
}

function editorialContent(landing) {
  return {
    description: landing.description,
    intro: landing.intro,
    paragraphs: landing.paragraphs,
    faq: landing.faq,
  };
}

test("one model in stock remains visible without a false sold-out message", () => {
  const landing = modelLanding(compass, [vehicle()]);
  assert.equal(landing.count, 1);
  assert.equal(landing.indexable, true);
  const content = JSON.stringify(editorialContent(landing));
  assert.doesNotMatch(content, /nenhum[a]? unidade|não há uma unidade/i);
  assert.match(content, /Jeep Compass/);
});

test("empty models are noindex and editorial copy survives stock rotation", () => {
  const empty = modelLanding(compass, []);
  const two = modelLanding(compass, [
    vehicle(),
    vehicle({ valor: 140000, ano: 2024, km: 12000 }),
    vehicle({ valor: 0 }),
    vehicle({ marca: "HONDA", modelo: "HRV" }),
  ]);
  assert.equal(empty.count, 0);
  assert.equal(empty.indexable, false);
  assert.equal(two.count, 2);
  assert.equal(two.indexable, true);
  assert.deepEqual(editorialContent(empty), editorialContent(two));
});

test("budget count requires both the price and transmission filters", () => {
  const landing = priceLanding(budget, [
    vehicle({ valor: 100000 }),
    vehicle({ valor: 100001 }),
    vehicle({ valor: 80000, cambio: "MANUAL" }),
    vehicle({ valor: 0 }),
  ]);
  assert.equal(landing.count, 1);
  assert.equal(landing.indexable, false);
  assert.deepEqual(landing.filters, budget.filters);
  assert.match(landing.paragraphs[0], /preço total anunciado/);
  assert.match(landing.paragraphs[0], /sujeita à análise de crédito/);
});

test("a seleção até R$ 60 mil inclui o teto e só indexa quando tem oferta", () => {
  const landing = STOCK_CUTS.find(({ slug }) => slug === "carros-ate-60-mil");
  assert.deepEqual(landing.filters, { precoMax: 60000 });
  assert.ok(landing.faq.some(({ q }) => q.includes("dois usados de até R$ 60 mil")));
  const matches = [35900, 42900, 51900, 60000].map((valor) => vehicle({ valor }));
  const outOfRange = [0, 60000.01, 81000].map((valor) => vehicle({ valor }));
  assert.equal(priceLanding(landing, [...matches, ...outOfRange]).count, 4);
  assert.equal(priceLanding(landing, matches).indexable, true);
  assert.equal(priceLanding(landing, matches.slice(1)).indexable, false);
});

test("budget copy does not retain the count or price range from a build", () => {
  const empty = priceLanding(budget, []);
  const full = priceLanding(budget, [
    vehicle({ valor: 79900 }),
    vehicle({ valor: 89900 }),
    vehicle({ valor: 95900 }),
    vehicle({ valor: 99900 }),
  ]);
  assert.equal(full.count, 4);
  assert.equal(full.indexable, true);
  assert.equal(empty.indexable, false);
  assert.deepEqual(editorialContent(empty), editorialContent(full));
  assert.doesNotMatch(
    JSON.stringify(editorialContent(full)),
    /79\.900|99\.900|4 opções/,
  );
});

test("model guides use existing relevant comparison routes and survive stock rotation", () => {
  const configs = MODEL_HUBS;
  const comparisons = JSON.parse(readFileSync(new URL("../../src/data/seo/comparisons.json", import.meta.url), "utf8"));
  assert.deepEqual(Object.keys(MODEL_BUYER_GUIDES).sort(), configs.map(({ slug }) => slug).sort());
  for (const config of configs) {
    const empty = modelLanding(config, []);
    const stocked = modelLanding(config, [
      vehicle({ marca: config.marca, modelo: config.modelo, categoria: config.categoria, valor: 123456, ano: 2023 }),
      vehicle({ marca: config.marca, modelo: config.modelo, categoria: config.categoria, valor: 167890, ano: 2026 }),
    ]);
    assert.deepEqual(editorialContent(stocked), editorialContent(empty), `${config.slug}: editorial copy must not freeze a build's offers`);
    const editorial = JSON.stringify(MODEL_BUYER_GUIDES[config.slug]);
    assert.doesNotMatch(editorial, /R\$|123[.,]456|167[.,]890|\b\d+\s+(?:unidades|anúncios|carros disponíveis)\b/i);
    assert.ok(stocked.paragraphTemplates.some((paragraph) => paragraph.includes("{{years}}")), "year range must remain a live token");
    for (const link of stocked.guideLinks) {
      assert.match(link.href, /^\/comparar\/[a-z0-9-]+$/);
      const comparison = comparisons.find(({ slug }) => link.href === `/comparar/${slug}`);
      assert.ok(comparison, `Guide target must be a published comparison: ${link.href}`);
      assert.ok([comparison.left, comparison.right].some(({ brand, model }) => brand === config.marca && model === config.modelo), "linked comparison must include this model");
    }
  }
});

test("a brand with one real offer is indexable; an empty brand is not", () => {
  assert.equal(marcaLanding("BYD", 1, {}, 0).indexable, true);
  assert.equal(marcaLanding("BYD", 0, {}, 0).indexable, false);
});

test("a brand without its own guide stays out of the index even with stock", () => {
  for (const name of ["MARCA SEM GUIA", "constructor", "toString"]) {
    for (const count of [0, 1, 5]) {
      const landing = marcaLanding(name, count, {}, 0);
      assert.equal(landing.count, count);
      assert.equal(landing.indexable, false);
      assert.equal(landing.footerPriority, false);
      assert.equal(landing.filters.marca, name);
    }
  }
});

test("Onix hatch and Onix Plus remain separate even when Plus follows the version name", () => {
  const rows = [
    vehicle({ marca: "CHEVROLET", modelo: "ONIX LTZ", categoria: "HATCH" }),
    vehicle({ marca: "CHEVROLET", modelo: "ONIX PREMIER PLUS TURBO", categoria: "SEDAN" }),
  ];
  const onix = modelLanding(MODEL_HUBS.find((model) => model.slug === "chevrolet-onix"), rows);
  const plus = modelLanding(MODEL_HUBS.find((model) => model.slug === "chevrolet-onix-plus"), rows);
  assert.equal(onix.count, 1);
  assert.equal(plus.count, 1);
  assert.equal(onix.filters.categoria, "HATCH");
  assert.equal(plus.filters.categoria, "SEDAN");
});


test("Corolla sedan has its own permanent page and excludes Corolla Cross", () => {
  const config = MODEL_HUBS.find((model) => model.slug === "toyota-corolla");
  const rows = [
    vehicle({ marca: "TOYOTA", modelo: "COROLLA XEI", categoria: "SEDAN" }),
    vehicle({ marca: "TOYOTA", modelo: "TOYOTA COROLLA ALTIS HYBRID", categoria: "SEDAN" }),
    vehicle({ marca: "TOYOTA", modelo: "COROLLA CROSS XRE", categoria: "SUV" }),
    vehicle({ marca: "TOYOTA", modelo: "COROLLA CROSS XRE", categoria: "SEDAN" }),
    vehicle({ marca: "TOYOTA", modelo: "YARIS XLS", categoria: "SEDAN" }),
    vehicle({ marca: "TOYOTA", modelo: "COROLLA SPORT", categoria: "HATCH" }),
    vehicle({ marca: "OTHER", modelo: "COROLLA XEI", categoria: "SEDAN" }),
    vehicle({ marca: "TOYOTA", modelo: "COROLLA XEI", categoria: "SEDAN", valor: 0 }),
  ];
  const stocked = modelLanding(config, rows);
  const empty = modelLanding(config, []);
  assert.equal(stocked.count, 2);
  assert.equal(stocked.indexable, true);
  assert.deepEqual(stocked.filters, { marca: "TOYOTA", modelo: "COROLLA", categoria: "SEDAN" });
  assert.equal(empty.slug, "toyota-corolla");
  assert.equal(empty.indexable, false);
  assert.deepEqual(editorialContent(stocked), editorialContent(empty));
  assert.match(stocked.paragraphs[0], /carroceria sedã/);
});

test("Kwid selection contains only its Renault hatch family and survives no stock", () => {
  const config = MODEL_HUBS.find((model) => model.slug === "renault-kwid");
  const rows = [
    vehicle({ marca: "RENAULT", modelo: "KWID OUTSIDER", categoria: "HATCH" }),
    vehicle({ marca: "RENAULT", modelo: "KWID INTENSE", categoria: "HATCH" }),
    vehicle({ marca: "RENAULT", modelo: "KWID E-TECH", categoria: "HATCH" }),
    vehicle({ marca: "RENAULT", modelo: "SANDERO STEPWAY", categoria: "HATCH" }),
    vehicle({ marca: "OTHER", modelo: "KWID", categoria: "HATCH" }),
    vehicle({ marca: "RENAULT", modelo: "KWID", categoria: "SEDAN" }),
  ];
  const stocked = modelLanding(config, rows);
  assert.equal(stocked.count, 2);
  assert.equal(stocked.indexable, true);
  assert.deepEqual(stocked.filters, { marca: "RENAULT", modelo: "KWID", categoria: "HATCH" });
  const empty = modelLanding(config, []);
  assert.equal(empty.slug, stocked.slug);
  assert.equal(empty.indexable, false);
  assert.deepEqual(editorialContent(stocked), editorialContent(empty));
});

test("Aircross keeps its own Citroën selection without guessing C3 or C4 aliases", () => {
  const config = MODEL_HUBS.find((model) => model.slug === "citroen-aircross");
  const rows = [
    vehicle({ marca: "CITROEN", modelo: "AIRCROSS SHINE", categoria: "MINIVAN" }),
    vehicle({ marca: "CITROEN", modelo: "AIRCROSS LIVE", categoria: "SUV" }),
    vehicle({ marca: "CITROEN", modelo: "C3 AIRCROSS SHINE", categoria: "SUV" }),
    vehicle({ marca: "CITROEN", modelo: "C4 AIRCROSS", categoria: "SUV" }),
    vehicle({ marca: "CITROEN", modelo: "C4 CACTUS SHINE", categoria: "SUV" }),
    vehicle({ marca: "CITROEN", modelo: "C3 TENDANCE", categoria: "HATCH" }),
    vehicle({ marca: "OTHER", modelo: "AIRCROSS SHINE", categoria: "SUV" }),
  ];
  const stocked = modelLanding(config, rows);
  assert.equal(stocked.count, 2);
  assert.equal(stocked.indexable, true);
  assert.deepEqual(stocked.filters, { marca: "CITROEN", modelo: "AIRCROSS" });
  // The source still labels the active unit MINIVAN; a SUV link would exclude it.
  assert.equal(stocked.category, undefined);
  const empty = modelLanding(config, []);
  assert.equal(empty.slug, stocked.slug);
  assert.equal(empty.indexable, false);
  assert.deepEqual(editorialContent(stocked), editorialContent(empty));
});


test("Model hubs preserve the exact family, brand and body style", () => {
  const cases = [
    { slug: "chevrolet-corsa-sedan", marca: "CHEVROLET", modelo: "CORSA SEDAN", categoria: "SEDAN", accepted: ["CORSA SEDAN PREMIUM", "CHEVROLET CORSA SEDAN MAXX"], rejected: ["CORSA HATCH PREMIUM", "CORSA CLASSIC", "CORSA SEDAN CLASSIC LIFE", "CLASSIC LS", "PRISMA LT"] },
    { slug: "honda-fit", marca: "HONDA", modelo: "FIT", categoria: "HATCH", accepted: ["FIT LX", "HONDA FIT EX"], rejected: ["CITY HATCHBACK", "WRV EX", "HRV EX", "FITPLUS"] },
    { slug: "kia-sportage", marca: "KIA", modelo: "SPORTAGE", categoria: "SUV", accepted: ["SPORTAGE EX2", "KIA SPORTAGE LX"], rejected: ["SORENTO", "STONIC", "CERATO", "SPORTAGEPLUS"] },
    { slug: "mercedes-benz-glb", marca: "MERCEDES BENZ", modelo: "GLB", categoria: "SUV", accepted: ["GLB 200 PROGRESSIVE TURBO", "MERCEDES BENZ GLB 250"], rejected: ["GLA 200", "GLC 300", "GLE 350", "EQB 250", "GLB2000"] },
    { slug: "peugeot-208", marca: "PEUGEOT", modelo: "208", categoria: "HATCH", accepted: ["208 STYLE", "PEUGEOT 208 ALLURE"], rejected: ["2008 ALLURE", "2080"] },
    { slug: "peugeot-3008", marca: "PEUGEOT", modelo: "3008", categoria: "SUV", accepted: ["3008 GRIFFE PACK TURBO", "PEUGEOT 3008 ALLURE"], rejected: ["2008 ALLURE", "208 STYLE", "5008 GRIFFE", "30080"] },
    { slug: "hyundai-ix35", marca: "HYUNDAI", modelo: "IX35", categoria: "SUV", accepted: ["IX35 GL", "HYUNDAI IX35 GLS"], rejected: ["TUCSON GLS", "CRETA PLATINUM", "IX350"] },
  ];
  for (const { slug, marca, modelo, categoria, accepted, rejected } of cases) {
    const config = MODEL_HUBS.find((model) => model.slug === slug);
    const rows = [
      ...accepted.map((name) => vehicle({ marca, modelo: name, categoria })),
      ...rejected.map((name) => vehicle({ marca, modelo: name, categoria })),
      vehicle({ marca: "OTHER", modelo, categoria }),
      vehicle({ marca, modelo, categoria: categoria === "SEDAN" ? "HATCH" : "SEDAN" }),
    ];
    const stocked = modelLanding(config, rows);
    assert.equal(stocked.count, accepted.length, slug);
    assert.equal(stocked.indexable, true, slug);
    assert.deepEqual(stocked.filters, { marca, modelo, categoria });
    const empty = modelLanding(config, []);
    assert.equal(empty.slug, stocked.slug);
    assert.equal(empty.indexable, false);
    assert.deepEqual(editorialContent(stocked), editorialContent(empty));
  }
});

test("HB20X keeps its own hatch family separate from HB20 and HB20S", () => {
  const config = MODEL_HUBS.find((model) => model.slug === "hyundai-hb20x");
  const rows = [
    vehicle({ marca: "HYUNDAI", modelo: "HB20X EVOLUTION", categoria: "HATCH" }),
    vehicle({ marca: "HYUNDAI", modelo: "HYUNDAI HB20X STYLE", categoria: "HATCH" }),
    vehicle({ marca: "HYUNDAI", modelo: "HB20 LIMITED", categoria: "HATCH" }),
    vehicle({ marca: "HYUNDAI", modelo: "HB20S EVOLUTION", categoria: "SEDAN" }),
    vehicle({ marca: "HYUNDAI", modelo: "HB20X0", categoria: "HATCH" }),
    vehicle({ marca: "OTHER", modelo: "HB20X EVOLUTION", categoria: "HATCH" }),
    vehicle({ marca: "HYUNDAI", modelo: "HB20X EVOLUTION", categoria: "SEDAN" }),
    vehicle({ marca: "HYUNDAI", modelo: "HB20X EVOLUTION", categoria: "HATCH", valor: 0 }),
  ];
  const stocked = modelLanding(config, rows);
  assert.equal(stocked.count, 2);
  assert.equal(stocked.indexable, true);
  assert.deepEqual(stocked.filters, { marca: "HYUNDAI", modelo: "HB20X", categoria: "HATCH" });
  const hb20 = modelLanding(MODEL_HUBS.find((model) => model.slug === "hyundai-hb20"), rows);
  assert.equal(hb20.count, 1);
  const empty = modelLanding(config, []);
  assert.equal(empty.slug, stocked.slug);
  assert.equal(empty.indexable, false);
  assert.deepEqual(editorialContent(stocked), editorialContent(empty));
});

test("Taos selection excludes nearby Volkswagen families and preserves its URL without stock", () => {
  const config = MODEL_HUBS.find((model) => model.slug === "volkswagen-taos");
  const rows = [
    vehicle({ marca: "VOLKSWAGEN", modelo: "TAOS HIGHLINE TURBO", categoria: "SUV" }),
    vehicle({ marca: "VOLKSWAGEN", modelo: "VOLKSWAGEN TAOS COMFORTLINE", categoria: "SUV" }),
    ...["T CROSS HIGHLINE", "TIGUAN ALLSPACE", "NIVUS HIGHLINE", "TERA HIGH", "TAOSX"].map((modelo) =>
      vehicle({ marca: "VOLKSWAGEN", modelo, categoria: "SUV" })),
    vehicle({ marca: "OTHER", modelo: "TAOS HIGHLINE", categoria: "SUV" }),
    vehicle({ marca: "VOLKSWAGEN", modelo: "TAOS HIGHLINE", categoria: "SEDAN" }),
    vehicle({ marca: "VOLKSWAGEN", modelo: "TAOS HIGHLINE", categoria: "SUV", valor: 0 }),
  ];
  const stocked = modelLanding(config, rows);
  assert.equal(stocked.count, 2);
  assert.equal(stocked.indexable, true);
  assert.deepEqual(stocked.filters, { marca: "VOLKSWAGEN", modelo: "TAOS", categoria: "SUV" });
  const empty = modelLanding(config, []);
  assert.equal(empty.slug, "volkswagen-taos");
  assert.equal(empty.indexable, false);
  assert.deepEqual(editorialContent(stocked), editorialContent(empty));
});
