import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import TestRenderer, { act } from "react-test-renderer";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createServer, type ViteDevServer } from "vite";
import type { FipeOfferVehicle, FipeReferenceRegistry, resolveVehicleFipeOffer as Resolver, VehicleFipeOffer } from "../../src/lib/vehicleFipeOffer";
import type { useVehicleFipeOffer as Hook } from "../../src/lib/useVehicleFipeOffer";
import type { CardsHero as Cards } from "../../src/design-system/components/patterns/CardsHero";
import type { BelowFipeStamp as Stamp } from "../../src/design-system/components/patterns/BelowFipeStamp";
import type { VehicleFipeReference as Reference } from "../../src/design-system/components/patterns/VehicleFipeOfferNote";
import type { VehicleCardStatic as Card } from "../../src/design-system/components/patterns/VehicleCard";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const cacheDir = mkdtempSync(resolve(tmpdir(), "vehicle-fipe-vite-"));
const published: FipeReferenceRegistry = JSON.parse(readFileSync(resolve(root, "src/data/fipeReference.json"), "utf8"));
const warrantyRegistry = JSON.parse(readFileSync(resolve(root, "src/data/factoryWarrantyMatrix.json"), "utf8"));
// 18/12/2026 12:00 em São Paulo.
const now = Date.parse("2026-12-18T15:00:00Z");
let server: ViteDevServer;
let resolveOffer: typeof Resolver;
let useOffer: typeof Hook;
let CardsHero: typeof Cards;
let BelowFipeStamp: typeof Stamp;
let VehicleFipeReference: typeof Reference;
let VehicleCardStatic: typeof Card;

before(async () => {
  server = await createServer({
    root, cacheDir, configFile: false, envFile: false, appType: "custom",
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    logLevel: "error", resolve: { alias: { "@": resolve(root, "src"), "@tanstack/react-router": "\0vehicle-fipe-router" } },
    plugins: [{ name: "fipe-test-router", resolveId: (id) => id === "\0vehicle-fipe-router" ? id : undefined,
      load: (id) => id === "\0vehicle-fipe-router" ? "export const useNavigate = () => () => { throw new Error('Unexpected navigation'); };" : undefined }],
    define: { "import.meta.env.DEV": "false", "import.meta.env.VITE_WARRANTY_PREVIEW": JSON.stringify("0") },
  });
  ({ resolveVehicleFipeOffer: resolveOffer } = await server.ssrLoadModule("/src/lib/vehicleFipeOffer.ts"));
  ({ useVehicleFipeOffer: useOffer } = await server.ssrLoadModule("/src/lib/useVehicleFipeOffer.ts"));
  ({ CardsHero } = await server.ssrLoadModule("/src/design-system/components/patterns/CardsHero.tsx"));
  ({ BelowFipeStamp } = await server.ssrLoadModule("/src/design-system/components/patterns/BelowFipeStamp.tsx"));
  ({ VehicleFipeReference } = await server.ssrLoadModule("/src/design-system/components/patterns/VehicleFipeOfferNote.tsx"));
  ({ VehicleCardStatic } = await server.ssrLoadModule("/src/design-system/components/patterns/VehicleCard.tsx"));
});
after(async () => { await server?.close(); rmSync(cacheDir, { recursive: true, force: true }); });

const unitKey = published.records.find((r) => r.vehicleId === "20197")!.unitKey!;
function vehicle(price: number, at = now, id = "20197"): FipeOfferVehicle {
  const original = {
    id, marca: "CHEVROLET", modelo: "CRUZE LTZ TURBO", anoFabricacao: 2023, year: 2023,
    motor: "1.4", cambio: "AUTOMATICO", unitKey, price, km: 76000, observedAt: at, diferenciais: [],
  };
  return { ...original, combustivel: "Flex", factoryWarrantyVehicle: { ...original } };
}
function registry(fipeValue: number | undefined, patch: Partial<FipeReferenceRegistry> = {}, id = "20197"): FipeReferenceRegistry {
  return {
    schemaVersion: 1, referenceMonth: "2026-12",
    records: fipeValue === undefined ? [] : [{
      vehicleId: id, unitKey, brand: "CHEVROLET", model: "CRUZE LTZ TURBO", manufactureYear: 2023, modelYear: 2023,
      fuel: "Flex", price: 99900, fipeCode: "004469-5", fipeModel: "CRUZE LTZ 1.4 16V Turbo Flex 4p Aut.", fipeValue,
    }],
    ...patch,
  };
}
const offerFor = (price: number, fipe: number): VehicleFipeOffer => resolveOffer(vehicle(price), registry(fipe), now)!;

test("published December/2026 registry covers the current stock and the five cars below FIPE", () => {
  assert.equal(published.schemaVersion, 1);
  assert.equal(published.referenceMonth, "2026-12");
  assert.equal(published.records.length, 71);
  const below = published.records.filter((r) => typeof r.price === "number" && r.price > 0 && r.price < r.fipeValue).map((r) => r.vehicleId).sort();
  assert.deepEqual(below, ["19587", "20197", "20201", "20203", "20204"]);
  for (const r of published.records) {
    assert.ok(r.fipeValue > 0, r.vehicleId);
    assert.match(r.unitKey ?? "", /^plate-sha256:[a-f0-9]{64}$/);
  }
  const publicCopy = JSON.parse(readFileSync(resolve(root, "public/seo/fipe-reference.json"), "utf8"));
  assert.deepEqual(publicCopy, published, "public registry is the same canonical data");
});

test("any price below FIPE shows the stamp, including R$ 1 and R$ 5.000 below", () => {
  for (const diff of [1, 5000]) {
    const result = resolveOffer(vehicle(100000 - diff), registry(100000), now);
    assert.ok(result, String(diff));
    assert.equal(result.label, "Abaixo da FIPE");
    assert.equal(result.vehicleId, "20197");
  }
  const cruze = published.records.find((r) => r.vehicleId === "20197")!;
  assert.ok(resolveOffer(vehicle(cruze.price!), published, now));
});

test("price equal to or above FIPE never shows the stamp", () => {
  assert.equal(resolveOffer(vehicle(100000), registry(100000), now), undefined);
  assert.equal(resolveOffer(vehicle(100001), registry(100000), now), undefined);
  assert.equal(resolveOffer(vehicle(120000), registry(100000), now), undefined);
});

test("sold cars (price <= 0) never show the stamp", () => {
  for (const price of [0, -1, NaN, Infinity]) {
    assert.equal(resolveOffer(vehicle(price), registry(100000), now), undefined, String(price));
  }
});

test("missing, zero or invalid FIPE never shows the stamp", () => {
  assert.equal(resolveOffer(vehicle(50000), registry(undefined), now), undefined, "vehicle absent from registry");
  for (const fipe of [0, -5, NaN]) assert.equal(resolveOffer(vehicle(50000), registry(fipe), now), undefined, String(fipe));
  assert.equal(resolveOffer(vehicle(50000), { ...registry(100000), records: [] }, now), undefined, "empty registry");
  assert.equal(resolveOffer(vehicle(50000), { ...registry(100000), schemaVersion: 2 }, now), undefined);
  const other = registry(100000, {}, "20198");
  assert.equal(resolveOffer(vehicle(50000), other, now), undefined, "another vehicle's FIPE is not reused");
  const duplicated = registry(100000);
  duplicated.records.push({ ...duplicated.records[0] });
  assert.equal(resolveOffer(vehicle(50000), duplicated, now), undefined, "ambiguous duplicate records fail closed");
});

test("a different unit or model year under the same id does not inherit the FIPE value", () => {
  const otherUnit = vehicle(50000);
  otherUnit.factoryWarrantyVehicle!.unitKey = `plate-sha256:${"d".repeat(64)}`;
  otherUnit.unitKey = otherUnit.factoryWarrantyVehicle!.unitKey;
  assert.equal(resolveOffer(otherUnit, registry(100000), now), undefined);
  const otherYear = vehicle(50000);
  otherYear.year = otherYear.factoryWarrantyVehicle!.year = 2024;
  assert.equal(resolveOffer(otherYear, registry(100000), now), undefined);
  assert.equal(resolveOffer({ ...vehicle(50000), factoryWarrantyVehicle: null }, registry(100000), now), undefined);
});

test("FIPE reference from a previous month is expired, including the Sao Paulo month boundary", () => {
  assert.equal(resolveOffer(vehicle(50000), registry(100000, { referenceMonth: "2026-11" }), now), undefined);
  assert.equal(resolveOffer(vehicle(50000), registry(100000, { referenceMonth: "2027-01" }), now), undefined);
  const lastDecember = Date.parse("2027-01-01T02:59:59Z");
  const firstJanuary = Date.parse("2027-01-01T03:00:00Z");
  assert.ok(resolveOffer(vehicle(50000, lastDecember), registry(100000), lastDecember));
  assert.equal(resolveOffer(vehicle(50000, firstJanuary), registry(100000), firstJanuary), undefined);
});

const cardProps = { vehicleId: "20197", image: "/images/vehicle-placeholder.webp", brand: "CHEVROLET", model: "CRUZE LTZ TURBO", year: "2023", fuel: "FLEX", transmission: "AUTOMATICO", mileage: "76.000 km", price: "R$ 99.900" };
const warrantyStamp = { estimatedEndYear: 2028, design: "round" as const, mode: "verified" as const };

test("card renders the round 'Abaixo da FIPE' stamp over the photo, without amounts, and never when sold", () => {
  const offer = offerFor(99900, 104987);
  for (const compact of [true, false]) {
    const card = renderToStaticMarkup(<CardsHero {...cardProps} compact={compact} fipeOffer={offer} />);
    assert.match(card, /data-fipe-stamp-id="20197"/);
    assert.match(card, /aria-label="Abaixo da FIPE"/);
    assert.match(card, />ABAIXO<\/text>/);
    assert.match(card, />FIPE<\/text>/);
    assert.match(card, /absolute z-20 flex items-start gap-1/);
    assert.doesNotMatch(card, /data-fipe-offer-id|Aproximadamente|R\$ 5\.087|104\.987/);
    assert.doesNotMatch(renderToStaticMarkup(<CardsHero {...cardProps} compact={compact} fipeOffer={offer} isSold />), /data-fipe-stamp-id/);
  }
  assert.doesNotMatch(renderToStaticMarkup(<CardsHero {...cardProps} />), /data-fipe-stamp-id/);
  assert.equal(renderToStaticMarkup(<BelowFipeStamp />), "");
});

test("Garantia de Fábrica and Abaixo da FIPE sit side by side in the same stamp row, without overlap", () => {
  const offer = offerFor(121900, 124644);
  for (const compact of [true, false]) {
    const card = renderToStaticMarkup(<CardsHero {...cardProps} compact={compact} fipeOffer={offer} warrantyStamp={warrantyStamp} />);
    const row = card.match(/<div[^>]*data-card-stamps[^>]*>([\s\S]*?)<\/svg>/g)?.[0] ?? "";
    assert.ok(row.includes("data-card-stamps"), "stamp row exists");
    const fipeAt = card.indexOf("data-fipe-stamp-id");
    const warrantyAt = card.indexOf("data-factory-warranty-badge");
    assert.ok(fipeAt > 0 && warrantyAt > 0, "both stamps render");
    assert.ok(fipeAt < warrantyAt, "FIPE stamp comes before (left of) the warranty stamp");
    const container = card.slice(card.indexOf("data-card-stamps") - 200, card.indexOf("data-card-stamps"));
    assert.match(container, /flex items-start gap-1/);
    assert.doesNotMatch(container, /absolute[^"]*"[^>]*data-fipe/);
  }
  const onlyWarranty = renderToStaticMarkup(<CardsHero {...cardProps} warrantyStamp={warrantyStamp} />);
  assert.match(onlyWarranty, /data-factory-warranty-badge/);
  assert.doesNotMatch(onlyWarranty, /data-fipe-stamp-id/);
});

test("detail page places the FIPE stamp in the same hero stamp rows as Garantia de Fábrica", () => {
  const source = readFileSync(resolve(root, "src/modules/detalhes/pages/DetalhesPage.tsx"), "utf8");
  assert.doesNotMatch(source, /VehicleFipeOfferNote/);
  assert.equal((source.match(/<BelowFipeStamp offer=\{belowFipeStamp\} \/>/g) ?? []).length, 2, "mobile and desktop rows");
  assert.match(source, /const belowFipeStamp = !isSold && vehicle\?\.price > 0 \? fipeOffer : undefined;/);
  for (const marker of ['data-vehicle-stamps="mobile-near-floor"', 'data-vehicle-stamps="near-floor"']) {
    const at = source.indexOf(marker);
    const block = source.slice(at, source.indexOf("</svg>", at) > 0 ? at + 2500 : at + 2500);
    assert.ok(block.indexOf("belowFipeStamp &&") > 0 && block.indexOf("belowFipeStamp &&") < block.indexOf("{warrantyStamp &&"), marker);
  }
  const cards = readFileSync(resolve(root, "src/design-system/components/patterns/CardsHero.tsx"), "utf8");
  assert.doesNotMatch(cards, /VehicleFipeOfferNote/);
});

test("footer lists the current-month FIPE references of cars below FIPE and hides expired months", () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const footer = renderToStaticMarkup(<QueryClientProvider client={client}><VehicleFipeReference registry={published} now={now} /></QueryClientProvider>);
  assert.match(footer, /Referência FIPE/);
  assert.match(footer, /dezembro\/2026/);
  for (const id of ["19587", "20197", "20201", "20203", "20204"]) assert.match(footer, new RegExp(`data-fipe-reference-id="${id}"`));
  assert.equal((footer.match(/data-fipe-reference-id=/g) ?? []).length, 5);
  assert.match(footer, /R\$ 104\.987/);
  assert.equal(renderToStaticMarkup(<QueryClientProvider client={client}><VehicleFipeReference registry={published} now={Date.parse("2027-01-01T03:00:00Z")} /></QueryClientProvider>), "");
  const footerSource = readFileSync(resolve(root, "src/design-system/components/layout/Footer.tsx"), "utf8");
  assert.ok(footerSource.indexOf("<VehicleFipeReference />") > footerSource.indexOf("Garantia e política de reserva"));
});

function mockFetch(fipe: FipeReferenceRegistry) {
  return async (input: RequestInfo | URL) => {
    const url = String(input);
    const body = url.includes("fipe-reference") ? fipe : warrantyRegistry;
    return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
  };
}

test("an open page removes the stamp when the stock observation ages or the month turns, and reads only the published registry", async () => {
  const originalNow = Date.now;
  const originalInterval = globalThis.setInterval;
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const originalFetch = globalThis.fetch;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  let clock = now;
  let safetyTick: (() => void) | undefined;
  let result: VehicleFipeOffer | undefined;
  let renderer: TestRenderer.ReactTestRenderer | undefined;
  const fetched: string[] = [];
  Date.now = () => clock;
  globalThis.fetch = (async (input: RequestInfo | URL) => { fetched.push(String(input)); return mockFetch(registry(104987))(input); }) as typeof fetch;
  Object.defineProperty(globalThis, "window", { configurable: true, value: { addEventListener() {}, removeEventListener() {} } });
  globalThis.setInterval = ((callback: () => void, delay: number) => {
    safetyTick = callback;
    return originalInterval(callback, delay);
  }) as typeof setInterval;
  function Probe({ current }: { current?: FipeOfferVehicle }) {
    result = useOffer(current);
    return <BelowFipeStamp offer={result} />;
  }
  const settle = async () => { for (let i = 0; i < 10; i++) await act(async () => { await new Promise((r) => setTimeout(r, 5)); }); };
  try {
    await act(async () => { renderer = TestRenderer.create(<QueryClientProvider client={client}><Probe current={vehicle(99900)} /></QueryClientProvider>); });
    await settle();
    assert.equal(result?.vehicleId, "20197");
    assert.ok(fetched.some((u) => u.startsWith("/seo/fipe-reference.json")));
    assert.ok(safetyTick);
    clock = now + 285000;
    await act(async () => { safetyTick!(); });
    assert.equal(result, undefined);
    clock = now;
    await act(async () => { renderer!.update(<QueryClientProvider client={client}><Probe current={vehicle(99900)} /></QueryClientProvider>); });
    assert.ok(result);
    await act(async () => { renderer!.update(<QueryClientProvider client={client}><Probe current={vehicle(0)} /></QueryClientProvider>); });
    assert.equal(result, undefined, "sold");
    await act(async () => { renderer!.update(<QueryClientProvider client={client}><Probe /></QueryClientProvider>); });
    assert.equal(result, undefined, "placeholder/404 callers omit the current vehicle");
  } finally {
    await act(async () => { renderer?.unmount(); });
    client.clear();
    Date.now = originalNow;
    globalThis.setInterval = originalInterval;
    globalThis.fetch = originalFetch;
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("the actual stock card shows the stamp only when its own price is below the published FIPE", async () => {
  const originalNow = Date.now;
  const originalFetch = globalThis.fetch;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  let renderer: TestRenderer.ReactTestRenderer | undefined;
  Date.now = () => now;
  globalThis.fetch = mockFetch(published) as typeof fetch;
  const current = vehicle(99900);
  const props = { ...current, warrantyVehicle: current, name: current.modelo!, images: ["/images/vehicle-placeholder.webp"], compact: true };
  const card = (changes: Partial<typeof props> = {}) => <QueryClientProvider client={client}><VehicleCardStatic {...props} {...changes} /></QueryClientProvider>;
  const settle = async () => { for (let i = 0; i < 10; i++) await act(async () => { await new Promise((r) => setTimeout(r, 5)); }); };
  try {
    await act(async () => { renderer = TestRenderer.create(card()); });
    await settle();
    assert.equal(renderer!.root.findByType(CardsHero).props.fipeOffer?.vehicleId, "20197");
    assert.equal(renderer!.root.findAllByProps({ "data-fipe-stamp-id": "20197" }).length, 1);
    assert.equal(renderer!.root.findAllByProps({ "data-fipe-offer-id": "20197" }).length, 0, "old box below the price is gone");
    await act(async () => { renderer!.update(card({ price: 104986, warrantyVehicle: vehicle(104986) })); });
    assert.ok(renderer!.root.findByType(CardsHero).props.fipeOffer, "R$ 1 below");
    await act(async () => { renderer!.update(card({ price: 104987, warrantyVehicle: vehicle(104987) })); });
    assert.equal(renderer!.root.findByType(CardsHero).props.fipeOffer, undefined, "equal to FIPE");
    await act(async () => { renderer!.update(card({ price: 0 })); });
    assert.equal(renderer!.root.findByType(CardsHero).props.fipeOffer, undefined, "sold");
    assert.equal(renderer!.root.findAllByProps({ "data-fipe-stamp-id": "20197" }).length, 0);
  } finally {
    await act(async () => { renderer?.unmount(); });
    client.clear();
    Date.now = originalNow;
    globalThis.fetch = originalFetch;
  }
});

test("stock and trade cards render the supplied preparation artwork or the local covered-car image", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const banner = "https://www.netcarmultimarcas.com.br/imagens/banner/preparacao.png";
  const fallback = "/images/semcapa.webp";
  for (const tradeEvaluation of [undefined, { priceCents: 5000000, changeCents: null, onEvaluate() {} }]) {
    for (const capa of [banner, null]) {
      const markup = renderToStaticMarkup(
        <QueryClientProvider client={client}>
          <VehicleCardStatic
            id="900001" name="Carro de teste" year={2020} km={40000} price={50000}
            images={[]} imagens_site={{ capa, capa_thumb: null, capa_opengraph: null, galeria: [], tem_fotos: 0 }}
            tradeEvaluation={tradeEvaluation}
          />
        </QueryClientProvider>,
      );
      const image = markup.match(/<img\b[^>]*alt="Fotos em preparação[^"]*"[^>]*>/)?.[0];
      assert.ok(image, "the card must render an image for vehicles awaiting their gallery");
      if (capa) {
        assert.ok(image.includes(encodeURIComponent(new URL(capa).pathname)), "the supplied banner takes priority");
        assert.match(image, /srcSet=/i);
      } else {
        assert.ok(image.includes('src="' + fallback + '"'), "the local artwork loads directly");
        assert.doesNotMatch(image, /srcSet=/i);
      }
    }
  }
  client.clear();
});
