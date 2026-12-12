import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import type { Vehicle } from "../../src/catalog/endpoints/vehicles";
import { isAvailableHomeStockVehicle } from "../../src/lib/homeStock";
import { sortShowroomVehicles } from "../../src/lib/showroomStock";
import { emptySeminovosSearch } from "../../src/lib/seminovos-search";

import { loadLandingFilters } from "./helpers/landing-filters.mjs";
import { regionalStock } from "../../src/lib/regionalOffers.mjs";
import { selectPortoAlegreStock } from "../../src/lib/portoAlegreStock.mjs";
import { priceSelectionSearch, verifiedStock } from "../../src/lib/stockPriceSelection.mjs";

const matchesLandingFilters = await loadLandingFilters();

type QueryState = {
  dataUpdatedAt?: number;
  isPlaceholderData?: boolean;
  data?: Vehicle[];
  isLoading?: boolean;
  isError?: boolean;
  isFetching?: boolean;
};

function vehicle(id: string, modelo: string, price = 79_900): Vehicle {
  return {
    id,
    modelo,
    name: modelo,
    marca: "TEST",
    price,
    year: 2024,
    km: 10_000,
    imagens_site: { tem_fotos: 1 },
  } as Vehicle;
}

// Execute the real component with an isolated query response and UI leaves.
// No network request, analytics call or browser navigation happens here.
function renderPreview(
  state: QueryState,
  props: Record<string, unknown> = {},
  component: "RegionalStockPreview" | "PortoAlegreStockPreview" = "RegionalStockPreview",
) {
  const calls: unknown[][] = [];
  let retryCount = 0;
  const dependencies: Record<string, unknown> = {
    react: { ...React, useMemo: (calculate: () => unknown) => calculate() },
    "react/jsx-runtime": jsxRuntime,
    "lucide-react": { ArrowRight: "svg" },
    "@tanstack/react-router": {
      Link: ({ children, to, search, ...rest }: any) => (
        <a href={to} data-test-search={JSON.stringify(search)} {...rest}>
          {children}
        </a>
      ),
    },
    "@/catalog/queries/useVehiclesQuery": {
      useVehiclesQuery: (...args: unknown[]) => {
        calls.push(args);
        return {
          isLoading: false,
          isError: false,
          isFetching: false,
          dataUpdatedAt: 1,
          isPlaceholderData: false,
          ...state,
          refetch: () => {
            retryCount += 1;
          },
        };
      },
    },
    "@/design-system/components/patterns/VehicleCard": {
      VehicleCard: ({ id, price, year, km, whatsAppSource, showWhatsAppInterest }: any) => (
        <article
          data-vehicle-id={id}
          data-price={price}
          data-year={year}
          data-km={km}
          data-wa-source={whatsAppSource}
          data-interest={showWhatsAppInterest}
        />
      ),
    },
    "@/lib/seminovos-search": { emptySeminovosSearch },
    "@/lib/homeStock": { isAvailableHomeStockVehicle },
    "@/data/seo": { matchesLandingFilters },
    "@/lib/regionalOffers.mjs": { regionalStock },
    "@/lib/portoAlegreStock.mjs": { selectPortoAlegreStock },
    "@/lib/stockPriceSelection.mjs": { priceSelectionSearch, verifiedStock },
    "@/lib/showroomStock": { sortShowroomVehicles },
  };
  const source = readFileSync(
    new URL(
      `../../src/modules/seo/components/${component}.tsx`,
      import.meta.url,
    ),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  const exports: Record<string, any> = {};
  runInNewContext(outputText, {
    exports,
    require: (name: string) => {
      assert.ok(name in dependencies, `Unexpected dependency: ${name}`);
      return dependencies[name];
    },
  });
  const element = exports[component](props);
  return {
    html: renderToStaticMarkup(element),
    element,
    calls,
    get retryCount() {
      return retryCount;
    },
  };
}

function findElement(node: React.ReactNode, type: string): any {
  if (!React.isValidElement<Record<string, any>>(node)) return undefined;
  if (node.type === type) return node;
  for (const child of React.Children.toArray(node.props.children)) {
    const result = findElement(child, type);
    if (result) return result;
  }
  return undefined;
}

test("regional preview requests fresh full stock and sorts before applying the limit", () => {
  const result = renderPreview(
    {
      data: [
        vehicle("3", "POLO"),
        vehicle("1", "ARGO"),
        vehicle("2", "KICKS"),
        vehicle("4", "A3", 0),
      ],
    },
    { limit: 2 },
  );
  assert.equal(
    JSON.stringify(result.calls),
    JSON.stringify([[{ fetchAll: true }, { refreshImmediately: true }]]),
  );
  assert.deepEqual(
    [...result.html.matchAll(/data-vehicle-id="([^"]+)"/g)].map(
      (match) => match[1],
    ),
    ["3", "2"],
  );
  assert.match(result.html, /data-wa-source="regional_stock"/);
  assert.match(result.html, /data-interest="true"/);
  assert.match(result.html, /data-regional-action="view_stock_more"/);
});

test("empty bootstrap refreshing shows loading, not a claim of no inventory", () => {
  const { html } = renderPreview({ data: [], isFetching: true });
  assert.match(html, /Carregando estoque/);
  assert.doesNotMatch(html, /Não há veículos|Nenhum veículo/);
});

test("a failed first load is distinguishable from a successful empty result and can retry", () => {
  const failed = renderPreview({ isError: true });
  assert.match(failed.html, /Não foi possível atualizar o estoque/);
  assert.doesNotMatch(failed.html, /Não há veículos|Nenhum veículo/);
  findElement(failed.element, "button").props.onClick();
  assert.equal(failed.retryCount, 1);
  const empty = renderPreview({ data: [] });
  assert.match(empty.html, /Não há veículos para exibir nesta seleção/);
  assert.doesNotMatch(empty.html, /Não foi possível/);
});

test("refresh failure hides prior offers and disables a pending retry", () => {
  const result = renderPreview({
    data: [vehicle("1", "ARGO")],
    isError: true,
    isFetching: true,
  });
  assert.doesNotMatch(result.html, /data-vehicle-id="1"/);
  assert.match(result.html, /Não foi possível atualizar o estoque/);
  assert.match(result.html, /confirme a disponibilidade com a equipe/);
  assert.doesNotMatch(result.html, /Não há veículos|Nenhum veículo/);
  assert.equal(findElement(result.element, "button").props.disabled, true);
});

test("regional preview follows inventory entry, removal and changed presentation data", () => {
  const first = renderPreview({ data: [vehicle("20018", "NIVUS", 156900)] });
  assert.match(first.html, /data-vehicle-id="20018"[^>]*data-price="156900"/);
  const entered = vehicle("20019", "POLO", 89900);
  const changed = renderPreview({ data: [{ ...entered, price: 87900, km: 23000, year: 2025 }] });
  assert.doesNotMatch(changed.html, /20018|156900|vendid/i);
  assert.match(changed.html, /data-vehicle-id="20019"[^>]*data-price="87900"[^>]*data-year="2025"[^>]*data-km="23000"/);
});

test("Porto Alegre shows purchasable stock in three price-ordered groups and links to matching full selections", () => {
  const cvt = (id: string, price: number) => ({ ...vehicle(id, "SEDAN", price), cambio: "CVT" });
  const suv = (id: string, price: number) => ({ ...vehicle(id, "SUV", price), categoria: "SUV" });
  const result = renderPreview({
    data: [
      suv("30", 110000), suv("20", 90000), { ...cvt("10", 85000), modelo: "KICKS", categoria: "OUTROS" },
      cvt("7", 75000), cvt("5", 65000), { ...cvt("1", 50000), cambio: "Automático" },
      vehicle("11", "HATCH", 60000), vehicle("2", "HATCH", 60000), vehicle("0", "SOLD", 0),
      vehicle("2", "DUPLICATE", 60000), cvt("9", 74000),
    ],
  }, {}, "PortoAlegreStockPreview");
  assert.equal(JSON.stringify(result.calls), JSON.stringify([[{ fetchAll: true }, { refreshImmediately: true }]]));
  assert.deepEqual(
    [...result.html.matchAll(/data-vehicle-id="([^"]+)"/g)].map((m) => m[1]),
    ["1", "2", "11", "5", "9", "7", "10", "20", "30"],
  );
  assert.match(result.html, />Até R\$ 60 mil<\/a>/);
  assert.match(result.html, />Automáticos<\/a>/);
  const anchors = [...result.html.matchAll(/href="#(estoque-[^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(anchors, ["estoque-ate-60-mil", "estoque-automaticos", "estoque-suv"]);
  for (const id of anchors) assert.ok(result.html.includes(`<h3 id="${id}"`));
  const searches = [...result.html.matchAll(/data-test-search="([^"]+)"/g)]
    .map((match) => JSON.parse(match[1].replaceAll("&quot;", '"')));
  const allAvailable = { ordem: "preco-asc", disponiveis: "1" };
  assert.deepEqual(searches, [
    { precoMax: "60000", ...allAvailable },
    { cambio: "Automatico", ...allAvailable },
    { categoria: "SUV", ...allAvailable },
  ]);
});

test("Porto Alegre prefers real galleries before the cap and keeps pending cars available", () => {
  const data = [33000, 38000, 42000, 59000].map((price, i) => ({
    ...vehicle(String(i + 1), "HATCH", price),
    imagens_site: {
      tem_fotos: 1, capa: "/cover.jpg", capa_thumb: null, capa_opengraph: null,
      galeria: i < 2 ? [] : ["/imagens/photo.jpg"],
    },
  }));
  const { html } = renderPreview({ data }, {}, "PortoAlegreStockPreview");
  assert.deepEqual([...html.matchAll(/data-vehicle-id="([^"]+)"/g)].map((m) => m[1]), ["3", "4", "1"]);
});

test("Porto Alegre separates fresh, unavailable and partial inventory from unverified prices", () => {
  const entry = { ...vehicle("3", "T-CROSS", 50000), categoria: "SUV" };
  const render = (state: QueryState) => renderPreview(state, {}, "PortoAlegreStockPreview");
  const limited = render({ data: [entry] });
  assert.equal((limited.html.match(/data-vehicle-id="3"/g) ?? []).length, 2);
  assert.equal((limited.html.match(/Nenhum veículo disponível/g) ?? []).length, 1);
  for (const state of [{ dataUpdatedAt: 0 }, { isPlaceholderData: true }]) {
    const { html } = render({ data: [entry], ...state });
    assert.match(html, /Carregando estoque/);
    assert.doesNotMatch(html, /data-vehicle-id|Nenhum veículo disponível/);
  }
  const failed = render({ data: [entry], isError: true });
  assert.doesNotMatch(failed.html, /data-vehicle-id|Nenhum veículo disponível/);
  findElement(failed.element, "button").props.onClick();
  assert.equal(failed.retryCount, 1);
});

test("regional focus preserves existing markets and resolves every unique city slug", () => {
  const focus = JSON.parse(
    readFileSync(
      new URL("../../src/data/seo/regional-focus.json", import.meta.url),
      "utf8",
    ),
  );
  const cities = JSON.parse(
    readFileSync(
      new URL("../../src/data/seo/cities.json", import.meta.url),
      "utf8",
    ),
  );
  const citySlugs = new Set(cities.map((city: { slug: string }) => city.slug));
  const focusSlugs = new Set(focus.citySlugs);
  assert.equal(focusSlugs.size, focus.citySlugs.length, "Duplicate focus city");
  for (const slug of [
    "canoas",
    "sapucaia-do-sul",
    "nova-santa-rita",
    "sao-leopoldo",
    "gravatai",
  ]) {
    assert.ok(focusSlugs.has(slug), `Existing priority market removed: ${slug}`);
  }
  for (const slug of focusSlugs) {
    assert.ok(citySlugs.has(slug), `Unknown priority city: ${slug}`);
  }
  const generator = readFileSync(
    new URL("../generate-seo-assets.js", import.meta.url),
    "utf8",
  );
  const runtime = readFileSync(
    new URL("../../src/data/seo/index.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    generator,
    /const regionalFocusSlugs = regionalFocus\.citySlugs/,
  );
  assert.match(
    runtime,
    /nearbyPriorityCityPages = regionalFocusJson\.citySlugs/,
  );
});

test("regional filter links do not advertise build-time counts as current inventory", () => {
  const source = readFileSync(
    new URL(
      "../../src/modules/seo/components/RegionalCrossLinks.tsx",
      import.meta.url,
    ),
    "utf8",
  );
  assert.doesNotMatch(source, /landing\.count/);
  assert.match(
    source,
    /data-regional-action=\{`city_inventory_\$\{landing\.slug\}`\}/,
  );
});

test("buy and sell previews filter unavailable cars before applying regional choices", () => {
  const source = readFileSync(
    new URL("../generate-seo-assets.js", import.meta.url),
    "utf8",
  );
  const sections = [
    ...source.matchAll(/<section id="estoque-regional">[\s\S]*?<\/section>/g),
  ];
  assert.equal(
    sections.length,
    2,
    "Both regional buy and sell previews must be covered",
  );
  assert.match(sections[0][0], /regionalModels: offer.models/);
  assert.doesNotMatch(sections[1][0], /regionalModels/);
  for (const [section] of sections) {
    assert.match(
      section,
      /vehicles:\s*(?:regionalStock\()?recommendedStockOrder\(stock\.filter\(hasHomePhoto\)\)/,
    );
    assert.match(section, /preserveOrder:\s*true/);
    assert.match(section, /limit:\s*8/);
  }

  // Run the generator's own pure functions without running its network/build steps.
  const ast = ts.createSourceFile(
    "generate-seo-assets.js",
    source,
    ts.ScriptTarget.ES2020,
    true,
    ts.ScriptKind.JS,
  );
  const variableNames = [
    "merchandisingProfiles",
    "minimumManualMerchandisingPriority",
  ];
  const variables = variableNames.map((name) => {
    const statement = ast.statements.find(
      (node) =>
        ts.isVariableStatement(node) &&
        node.declarationList.declarations.some(
          (declaration) =>
            ts.isIdentifier(declaration.name) && declaration.name.text === name,
        ),
    );
    assert.ok(statement, `Generator variable missing: ${name}`);
    return statement.getText(ast);
  });
  const functionNames = [
    "hasHomePhoto",
    "landingStockOrder",
    "automaticLowMileagePriority",
    "recommendedStockOrder",
    "regionalInventoryHtml",
    "escapeHtml",
  ];
  const functions = functionNames.map((name) => {
    const statement = ast.statements.find(
      (node) => ts.isFunctionDeclaration(node) && node.name?.text === name,
    );
    assert.ok(statement, `Generator function missing: ${name}`);
    return statement.getText(ast);
  });
  const generator = runInNewContext(
    `${[...variables, ...functions].join("\n")}\n({ ${functionNames.join(", ")} })`,
    {
      merchandisingConfig: JSON.parse(
        readFileSync(
          new URL("../../src/data/vehicle-merchandising.json", import.meta.url),
          "utf8",
        ),
      ),
      SITE: "https://www.netcarmultimarcas.com.br",
      regionalInventorySlugs: ["automaticos-ate-80-mil", "suv", "hatch"],
      landings: [
        {
          slug: "automaticos-ate-80-mil",
          name: "Automáticos até R$ 80 mil",
          count: 777,
          indexable: true,
        },
        { slug: "suv", name: "SUVs", count: 0, indexable: true },
        { slug: "hatch", name: "Hatches", count: 3, indexable: false },
      ],
    },
  );
  const fixtures = [
    { ...vehicle("3", "POLO"), km: 40_000 },
    vehicle("1", "ARGO"),
    { ...vehicle("2", "KICKS"), km: 5_000 },
    vehicle("4", "A3", 0),
    { ...vehicle("5", "A1"), imagens_site: { tem_fotos: 0 } },
    { ...vehicle("6", "A2"), imagens_site: undefined },
    { ...vehicle("7", "A4"), modelo: "", marca: "AUDI", name: "AUDI A4" },
    { ...vehicle("19948", "UP"), km: 60_000 },
  ] as Vehicle[];
  const crawlerIds = generator
    .recommendedStockOrder(
      fixtures
        .map((item) => ({ ...item, valor: item.price }))
        .filter(generator.hasHomePhoto),
    )
    .map((item: Vehicle) => item.id);
  const runtimeIds = sortShowroomVehicles(
    fixtures.filter(isAvailableHomeStockVehicle),
    "recomendados",
  ).map((item) => item.id);
  assert.equal(JSON.stringify(crawlerIds), JSON.stringify(runtimeIds));
  assert.deepEqual(runtimeIds, ["19948", "2", "7", "1", "3"]);

  const nav = generator.regionalInventoryHtml("Nova Santa Rita", "intro");
  assert.match(
    nav,
    /href="https:\/\/www.netcarmultimarcas.com.br\/comprar-automaticos-ate-80-mil"/,
  );
  assert.match(nav, /Automáticos até R\$ 80 mil/);
  assert.doesNotMatch(nav, /777|\d+ no estoque|comprar-suv|comprar-hatch/);
});
