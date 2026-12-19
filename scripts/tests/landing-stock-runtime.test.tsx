import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import TestRenderer, { act } from "react-test-renderer";
import ts from "typescript";
import type { Vehicle } from "../../src/catalog/endpoints/vehicles";
import { sortShowroomVehicles } from "../../src/lib/showroomStock";
import { emptySeminovosSearch } from "../../src/lib/seminovos-search";
import * as stockPriceSelection from "../../src/lib/stockPriceSelection.mjs";
import {
  resolveLandingFaq,
  resolveLandingParagraphs,
  resolveModelSearchContact,
} from "../../src/lib/landingStockCopy.mjs";
import { buildWhatsAppUrl, DEFAULT_SALES_WHATSAPP, siteWhatsAppMessage } from "../../src/lib/whatsappMessages";
import { marcaLanding, priceLanding, STOCK_CUTS } from "../generate-landings.js";

type State = {
  data?: Vehicle[];
  dataUpdatedAt?: number;
  isPlaceholderData?: boolean;
  isLoading?: boolean;
  isError?: boolean;
  isFetching?: boolean;
};
const landing = marcaLanding(
  "CHERY",
  4,
  {
    minPrice: "R$ 137.900",
    maxPrice: "R$ 151.900",
    minYear: 2023,
    maxYear: 2025,
  },
  6,
);

const stock = [
  {
    id: "101",
    price: 137900,
    year: 2023,
    name: "Tiggo A",
    modelo: "Tiggo A",
    marca: "CHERY",
  },
  {
    id: "102",
    price: 151900,
    year: 2025,
    name: "Tiggo B",
    modelo: "Tiggo B",
    marca: "CHERY",
  },
  {
    id: "103",
    price: 149900,
    year: 2024,
    name: "Tiggo C",
    modelo: "Tiggo C",
    marca: "CHERY",
  },
  {
    id: "104",
    price: 149900,
    year: 2024,
    name: "Tiggo D",
    modelo: "Tiggo D",
    marca: "CHERY",
  },
] as Vehicle[];

const source = ts.transpileModule(
  readFileSync(
    new URL(
      "../../src/modules/seo/pages/EstoqueLandingPage.tsx",
      import.meta.url,
    ),
    "utf8",
  ),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
    },
  },
).outputText;

// Mount the real page and effects; isolate only query transport and UI leaves.
// The mutable query state models bootstrap -> API refresh in a single mount.
function loadPage(initial: State, currentLanding = landing) {
  let state = initial;
  const scripts = new Map<
    string,
    { textContent: string; key: string; remove(): void }
  >();
  let retries = 0;
  const empty = () => null;
  const deps: Record<string, unknown> = {
    react: React,
    "react/jsx-runtime": jsxRuntime,
    "lucide-react": { ArrowRight: "svg", MessageCircle: "svg" },
    "@tanstack/react-router": {
      useParams: () => ({ landingSlug: currentLanding.slug }),
      Link: ({ children }: any) => <a>{children}</a>,
    },
    "@/data/seo": {
      getLandingPage: () => currentLanding,
      getRelatedLandingPages: () => [],
      matchesLandingFilters: (vehicle: Vehicle) => vehicle.marca === "CHERY",
    },
    "@/hooks/useMetaTags": { useMetaTags: empty },
    "@/catalog/queries/useSiteQuery": { useWhatsAppQuery: () => ({ data: { numero: DEFAULT_SALES_WHATSAPP } }) },
    "@/lib/whatsappMessages": { buildWhatsAppUrl, DEFAULT_SALES_WHATSAPP, siteWhatsAppMessage },
    "@/catalog/queries/useVehiclesQuery": {
      useVehiclesQuery: () => ({
        isError: false,
        isLoading: false,
        isFetching: false,
        ...state,
        refetch: () => {
          retries += 1;
        },
      }),
    },
    "@/design-system/components/patterns/VehicleCard": {
      VehicleCard: ({ id, price }: any) => (
        <article data-vehicle-id={id} data-price={price} />
      ),
    },
    "@/design-system/components/layout/LazyLocalizacao": {
      LazyLocalizacao: empty,
    },
    "@/design-system/components/layout/IanBot": { IanBot: empty },
    "@/components/NotFoundRedirect": { NotFoundRedirect: empty },
    "@/components/TradeChangeMention": { TradeChangeMention: ({ text }: { text: string }) => text },
    "@/lib/seminovos-search": { emptySeminovosSearch },
    "@/lib/stockPriceSelection.mjs": stockPriceSelection,
    "@/modules/seo/components/RegionalActionCtas": {
      RegionalActionCtas: empty,
    },
    "@/modules/seo/components/RegionalTrustSignals": {
      RegionalTrustSignals: empty,
    },
    "@/modules/seo/components/GoogleReviewsHighlight": {
      GoogleReviewsHighlight: empty,
    },
    "@/modules/seo/components/RegionalSeoHero": { RegionalSeoHero: ({ children }: React.PropsWithChildren) => children },
    "@/modules/seo/components/RegionalCrossLinks": { NearbyMarketsNav: empty },
    "@/lib/slug": { generateVehicleSlug: (vehicle: Vehicle) => vehicle.id },
    "@/lib/showroomStock": { sortShowroomVehicles },
    "@/lib/landingStockCopy.mjs": {
      resolveLandingFaq,
      resolveLandingParagraphs,
      resolveModelSearchContact,
    },
  };
  const exports: Record<string, any> = {};
  runInNewContext(source, {
    exports,
    require: (name: string) => {
      assert.ok(name in deps, `Unexpected dependency ${name}`);
      return deps[name];
    },
    document: {
      querySelector: (selector: string) =>
        scripts.get(selector.match(/data-schema="([^"]+)"/)?.[1] || ""),
      createElement: () => {
        const script = {
          key: "",
          textContent: "",
          setAttribute(_name: string, value: string) {
            script.key = value;
          },
          remove() {
            scripts.delete(script.key);
          },
        };
        return script;
      },
      head: { appendChild: (script: any) => scripts.set(script.key, script) },
    },
  });
  return {
    Component: exports.EstoqueLandingPage,
    setState(next: State) {
      state = next;
    },
    schema(key: string) {
      return JSON.parse(scripts.get(key)!.textContent);
    },
    retries: () => retries,
  };
}

function text(renderer: TestRenderer.ReactTestRenderer) {
  return JSON.stringify(renderer.toJSON());
}

test("only the automatic selection up to R$ 80 mil jumps to cards and keeps the filtered catalog", () => {
  const vehicles = stock.map((vehicle) => ({
    ...vehicle, cambio: "CVT", price: 80000, valor: 80000,
  }));
  for (const slug of ["automaticos-ate-80-mil", "carros-ate-80-mil"]) {
    const config = STOCK_CUTS.find((cut) => cut.slug === slug);
    assert.ok(config);
    const selection = priceLanding(config, vehicles);
    const page = loadPage({ data: vehicles, dataUpdatedAt: 100 }, selection);
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => { renderer = TestRenderer.create(<page.Component />); });

    const { root } = renderer;
    const automatic = slug === "automaticos-ate-80-mil";
    const hero = root.find((node) => Boolean(node.props.stockLabel));
    const cards = root.findAllByProps({ whatsAppSource: "estoque_landing" });
    assert.equal(cards.length, vehicles.length);
    assert.ok(cards.every(({ props }) => props.showDetailsLink === automatic && props.showWhatsAppInterest));
    assert.equal(root.findAllByProps({ "data-regional-action": "view_stock_all" }).length, automatic ? 0 : 1);
    const catalog = root.findByProps({ "data-regional-action": "view_stock_more" });
    assert.equal(catalog.props.to, "/seminovos");
    assert.equal(catalog.props.search.precoMax, "80000");
    assert.equal(catalog.props.search.disponiveis, "1");
    if (automatic) {
      assert.equal(hero.props.stockLabel, "Ver carros e preços");
      assert.match(hero.props.waText, /automáticos até R\$ 80 mil/);
      assert.equal(hero.props.stockAnchor, "estoque-selecao");
      const section = root.findByProps({ id: hero.props.stockAnchor });
      assert.equal(section.findAllByType("article").length, vehicles.length);
      assert.equal(catalog.props.search.cambio, "AUTOMATICO");
    } else {
      assert.equal(hero.props.stockAnchor, undefined);
    }
    act(() => { renderer.unmount(); });
  }
});

for (const selection of [
  { type: "faixa", filters: { precoMax: 160000 } },
  { type: "categoria", filters: { categoria: "SUV" } },
]) {
  test(`${selection.type} waits for verified stock before showing cards or an ItemList`, () => {
    const vehicles = stock.map((vehicle) => ({ ...vehicle, categoria: "SUV" }));
    const bootstrap = { data: [vehicles[0]], dataUpdatedAt: 0, isFetching: true };
    const page = loadPage(bootstrap, { ...landing, ...selection });
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => { renderer = TestRenderer.create(<page.Component />); });

    function assertLoadingWithoutStock() {
      assert.match(text(renderer), /Carregando estoque/);
      assert.doesNotMatch(text(renderer), /Nenhum veículo anunciado/);
      assert.equal(renderer.root.findAllByType("article").length, 0);
      assert.equal(page.schema("landing-page").mainEntity, undefined);
    }
    assertLoadingWithoutStock();

    act(() => {
      page.setState({ ...bootstrap, dataUpdatedAt: 100, isPlaceholderData: true });
      renderer.update(<page.Component />);
    });
    assertLoadingWithoutStock();

    act(() => {
      page.setState({ ...bootstrap, isFetching: false, isError: true });
      renderer.update(<page.Component />);
    });
    assert.match(text(renderer), /Não foi possível carregar o estoque/);
    assert.equal(renderer.root.findAllByType("article").length, 0);
    assert.equal(page.schema("landing-page").mainEntity, undefined);

    act(() => {
      page.setState({ data: [vehicles[1], vehicles[2]], dataUpdatedAt: 200 });
      renderer.update(<page.Component />);
    });
    const expectedIds = [vehicles[2].id, vehicles[1].id];
    assert.deepEqual(renderer.root.findAllByType("article").map((card) => card.props["data-vehicle-id"]), expectedIds);
    const list = page.schema("landing-page").mainEntity;
    assert.equal(list.numberOfItems, 2);
    assert.deepEqual(list.itemListElement.map((item: { url: string }) => item.url.split("/").pop()), expectedIds);
    act(() => { renderer.unmount(); });
  });
}

test("only the two 80k landing previews prefer real galleries without removing pending cars", () => {
  const rows = stock.map((vehicle, index) => ({
    ...vehicle, price: [40000, 50000, 80000, 70000][index],
    imagens_site: {
      capa: "/cover.jpg", capa_thumb: null, capa_opengraph: null,
      tem_fotos: index === 0 ? 0 : 1,
      galeria: [index === 1 ? "./imagens/banner/pendente.png" : "/imagens/unidade.jpg"],
    },
  }));
  for (const slug of ["carros-ate-80-mil", "automaticos-ate-80-mil", "carros-ate-100-mil"]) {
    const page = loadPage({ data: rows, dataUpdatedAt: 1 }, { ...landing, type: "faixa", slug });
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => { renderer = TestRenderer.create(<page.Component />); });
    const preferGallery = slug.endsWith("80-mil");
    const expected = preferGallery ? ["104", "103", "101", "102"] : ["101", "102", "104", "103"];
    assert.deepEqual(renderer.root.findAllByType("article").map((el) => el.props["data-vehicle-id"]), expected);
    assert.deepEqual(page.schema("landing-page").mainEntity.itemListElement.map((el: any) => el.url.split("/").pop()), expected);
    assert.equal(text(renderer).includes("Carros com fotos primeiro"), preferGallery);
    act(() => { renderer.unmount(); });
  }
  assert.deepEqual(sortShowroomVehicles(rows, "preco-asc").map((v) => v.id), ["101", "102", "104", "103"]);
  assert.deepEqual(sortShowroomVehicles(rows, "az").map((v) => v.id), ["101", "102", "103", "104"]);
});

test("model page offers a contextual WhatsApp contact even when the model has no units", () => {
  const model = { ...landing, type: "modelo", name: "Hyundai HB20 hatch", filters: { marca: "HYUNDAI", modelo: "HB20" } };
  const page = loadPage({ data: [] }, model);
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => { renderer = TestRenderer.create(<page.Component />); });
  const contact = renderer.root.findByProps({ "data-wa-source": "landing_model_search" });
  assert.equal(contact.props["data-wa-intent"], "stock_help");
  const url = new URL(contact.props.href);
  assert.equal(url.hostname, "wa.me");
  assert.equal(url.pathname, `/${DEFAULT_SALES_WHATSAPP}`);
  assert.equal(url.searchParams.get("text"), siteWhatsAppMessage("estou procurando um Hyundai HB20 hatch de outro ano ou versão e quero conversar com a equipe."));
  assert.match(text(renderer), /Procuro outro HB20/);
  act(() => { renderer.unmount(); });

  const brandPage = loadPage({ data: stock });
  act(() => { renderer = TestRenderer.create(<brandPage.Component />); });
  assert.equal(renderer.root.findAllByProps({ "data-wa-source": "landing_model_search" }).length, 0);
  act(() => { renderer.unmount(); });
});

test("mounted landing replaces sold bootstrap card and price/year range together, then tracks a price change", () => {
  const page = loadPage({ data: stock, isFetching: true });
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(<page.Component />);
  });
  assert.match(text(renderer), /R\$ 151\.900/);
  assert.equal(renderer.root.findAllByType("article").length, 4);

  const fresh = stock.map((vehicle) =>
    vehicle.id === "102" ? { ...vehicle, price: 0 } : vehicle,
  );
  act(() => {
    page.setState({ data: fresh });
    renderer.update(<page.Component />);
  });
  assert.equal(renderer.root.findAllByType("article").length, 3);
  assert.doesNotMatch(text(renderer), /151\.900|2025/);
  assert.match(text(renderer), /R\$ 137\.900 a R\$ 149\.900/);
  assert.match(text(renderer), /2023 a 2024/);
  const schema = page.schema("landing-page");
  assert.equal(schema.mainEntity.numberOfItems, 3);
  assert.deepEqual(
    schema.mainEntity.itemListElement.map((item: any) =>
      item.url.split("/").pop(),
    ),
    ["101", "103", "104"],
  );

  act(() => {
    page.setState({
      data: fresh.map((vehicle) =>
        vehicle.id === "104"
          ? { ...vehicle, price: 146900 }
          : vehicle.id === "103"
            ? { ...vehicle, price: 145900 }
            : vehicle,
      ),
    });
    renderer.update(<page.Component />);
  });
  assert.match(text(renderer), /R\$ 137\.900 a R\$ 146\.900/);
  assert.doesNotMatch(text(renderer), /149\.900|151\.900/);
  act(() => renderer.unmount());
});

test("failed refresh and confirmed empty selection remain distinct without stale ranges or FAQ claims", () => {
  const page = loadPage({ data: stock });
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(<page.Component />);
  });
  act(() => {
    page.setState({ data: stock, isError: true });
    renderer.update(<page.Component />);
  });
  assert.equal(renderer.root.findAllByType("article").length, 4);
  assert.match(text(renderer), /Não foi possível atualizar o estoque/);
  assert.doesNotMatch(text(renderer), /151\.900|Nenhum veículo anunciado/);
  assert.equal(page.schema("landing-page").mainEntity, undefined);
  assert.match(
    page.schema("landing-faq").mainEntity[0].acceptedAnswer.text,
    /Consulte o estoque atualizado/,
  );
  act(() => renderer.root.findByType("button").props.onClick());
  assert.equal(page.retries(), 1);

  act(() => {
    page.setState({ data: [] });
    renderer.update(<page.Component />);
  });
  assert.equal(renderer.root.findAllByType("article").length, 0);
  assert.match(text(renderer), /Nenhum veículo anunciado nesta seleção/);
  assert.doesNotMatch(text(renderer), /151\.900|Não foi possível atualizar/);
  assert.equal(page.schema("landing-page").mainEntity.numberOfItems, 0);

  act(() => {
    page.setState({ isLoading: true, isFetching: true });
    renderer.update(<page.Component />);
  });
  assert.match(text(renderer), /Carregando estoque/);
  assert.doesNotMatch(text(renderer), /151\.900|Nenhum veículo anunciado/);
  act(() => renderer.unmount());
});
