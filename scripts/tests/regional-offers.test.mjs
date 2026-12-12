import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import cities from "../../src/data/seo/cities.json" with { type: "json" };
import sales from "../../src/data/seo/regional-sales.json" with { type: "json" };
import { regionalOffer, regionalStock } from "../../src/lib/regionalOffers.mjs";

const page = (slug, modelo, extra = {}) => ({
  slug, type: "modelo", filters: { modelo }, indexable: true, count: 2, ...extra,
});

test("public history contains only aggregated values for eligible regional pages", () => {
  assert.deepEqual(Object.keys(sales).sort(), ["cities", "from", "to"]);
  const from = new Date(sales.from);
  const end = new Date(sales.to);
  assert.equal(from.getUTCDate(), 1);
  assert.equal(+end + 86400000, Date.UTC(from.getUTCFullYear() + 1, from.getUTCMonth(), 1));
  for (const [slug, record] of Object.entries(sales.cities)) {
    assert.ok(cities.some((city) => city.slug === slug), slug);
    assert.deepEqual(Object.keys(record).sort(), ["models", "sales", "tradeIns"]);
    assert.ok(Number.isInteger(record.sales) && record.sales >= 10);
    assert.ok(Number.isInteger(record.tradeIns) && record.tradeIns >= 0 && record.tradeIns <= record.sales);
    assert.ok(Array.isArray(record.models) && record.models.length <= 4);
    assert.equal(new Set(record.models).size, record.models.length);
    for (const model of record.models) {
      assert.match(model, /^[A-Z0-9][A-Z0-9 -]*$/);
      assert.doesNotMatch(model, /\d{5}|\b[A-Z]{3}\d[A-Z0-9]\d{2}\b|^[A-Z0-9]{17}$/);
    }
  }
});

test("local links are live, indexable, normalized and absent from the general navigation", (t) => {
  // Synthetic in-memory record avoids coupling the scenario to this month's top models.
  const city = { slug: "fixture-local", name: "Cidade Teste" };
  sales.cities[city.slug] = { sales: 10, tradeIns: 7, models: ["T-CROSS", "HR-V", "TIGGO 5X"] };
  t.after(() => { delete sales.cities[city.slug]; });
  const pages = [
    page("t-cross", "T CROSS"), page("hr-v", "HRV"), page("tiggo", "Tiggo5X"),
    page("sem-carros", "HR-V", { count: 0 }), page("oculto", "T-CROSS", { indexable: false }),
    page("categoria", "HRV", { type: "categoria" }), page("outro", "TIGGO 7"),
  ];
  const offer = regionalOffer(city, pages, ["hr-v"]);
  assert.deepEqual(offer.models, ["TCROSS", "HRV", "TIGGO5X"]);
  assert.deepEqual(offer.links.map((link) => link.slug), ["t-cross", "tiggo"]);
  assert.match(offer.history, /10 carros.*Cidade Teste.*7 dessas vendas/);
  for (const date of [sales.from, sales.to]) {
    const label = new Date(date).toLocaleDateString("pt-BR", { month: "short", timeZone: "UTC" });
    assert.ok(offer.history.includes(label.replace(".", "") + "/" + date.slice(0, 4)));
  }
  assert.match(offer.tradeText, /avaliar meu usado.*troca.*Cidade Teste/i);
  assert.doesNotMatch(offer.tradeText, /\d|R\$|@|fixture-local/);
});

test("no historical claim for missing or small samples, BYD only in Porto Alegre with stock", (t) => {
  const city = { slug: "fixture-small", name: "Outra Cidade" };
  const byd = page("byd", null, { type: "marca" });
  const local = regionalOffer(city, [byd]);
  assert.deepEqual([local.history, local.models, local.links], ["", [], []]);
  sales.cities[city.slug] = { sales: 9, tradeIns: 5, models: [] };
  t.after(() => { delete sales.cities[city.slug]; });
  assert.equal(regionalOffer(city, [byd]).history, "");
  const porto = { slug: "porto-alegre", name: "Porto Alegre" };
  assert.deepEqual(regionalOffer(porto, [byd]).links, [byd]);
  assert.deepEqual(regionalOffer(porto, [byd], ["byd"]).links, []);
  assert.deepEqual(regionalOffer(porto, [{ ...byd, count: 0 }]).links, []);
  assert.deepEqual(regionalOffer(porto, [{ ...byd, indexable: false }]).links, []);
});

const stock = [
  ["Premium", 120001, "SUV", "CVT"],
  ["Manual", 95000, "SUV", "Manual"],
  ["Tracker", 80001, "SUV", "AUTOMÁTICO"],
  ["T-Cross Highline", 120000, "SUV", "CVT"],
  ["T Cross Comfortline", 99900, "SUV", "Automático"],
  ["Onix LT", 70000, "HATCH", "Manual"],
  ["Entrada", 80000, "SUV", "CVT"],
  ["Outra opção", 75000, "HATCH", "Automático"],
].map(([modelo, valor, categoria, cambio], i) => ({
  id: String(999999 - i), modelo, valor, categoria, cambio,
  imagens_site: { tem_fotos: 1, capa_thumb: "/images/fixture.jpg" },
}));
const localModels = ["ONIX", "TCROSS"];
const ids = (vehicles) => vehicles.map((v) => v.id);

test("order balances local families, automatic SUVs and a cheaper option without dropping stock", () => {
  const before = structuredClone(stock);
  const expected = [3, 5, 2, 4, 6, 0, 1, 7].map((index) => stock[index].id);
  assert.deepEqual(ids(regionalStock(stock, localModels)), expected);
  const react = stock.map(({ valor, ...v }) => ({ ...v, price: valor }));
  assert.deepEqual(ids(regionalStock(react, localModels)), expected);
  assert.deepEqual(stock, before);
  assert.deepEqual(regionalStock([], localModels), []);
  assert.deepEqual(ids(regionalStock([stock[0], stock[0]], [])), [stock[0].id]);
  assert.deepEqual(ids(regionalStock(stock, []).slice(0, 3)), ids([stock[2], stock[3], stock[4]]));
});

const siblings = ["ONIX PLUS PREMIER", "HB20S COMFORT", "HB20X STYLE", "ONIX LT", "HB20 LIMITED"]
  .map((modelo, i) => ({ ...stock[5], id: String(999950 - i), modelo }));

test("local Onix and HB20 demand does not promote Onix Plus, HB20S or HB20X first", (t) => {
  const city = { slug: "fixture-hatches", name: "Cidade Teste" };
  sales.cities[city.slug] = { sales: 15, tradeIns: 9, models: ["ONIX", "HB20"] };
  t.after(() => { delete sales.cities[city.slug]; });
  const pages = [
    page("onix-plus", "ONIX PLUS"), page("hb20s", "HB20S"), page("hb20x", "HB20X"),
    page("onix", "ONIX"), page("hb20", "HB20"),
  ];
  const offer = regionalOffer(city, pages);
  assert.deepEqual(offer.links.map((p) => p.slug), ["onix", "hb20"]);
  const ordered = regionalStock(siblings, offer.models);
  assert.deepEqual(ids(ordered), [3, 4, 0, 1, 2].map((index) => siblings[index].id));
});

const php = process.env.NETCAR_PHP_BINARY || "php";
const phpAvailable = spawnSync(php, ["-v"]).status === 0;
test("PHP live stock agrees with JS before slicing and excludes sold or unphotographed cars", {
  skip: phpAvailable ? false : "Set NETCAR_PHP_BINARY to run PHP parity",
}, () => {
  const rows = [
    { ...stock[3], id: "1000001", valor: 0 },
    { ...stock[3], id: "1000000", imagens_site: { tem_fotos: 0 } },
    ...stock,
  ];
  const cases = [localModels, [], ["TIGGO5X"]].flatMap((models) =>
    [3, 5, 8].map((limit) => ({ models, limit })),
  );
  const result = spawnSync(php, ["-r", `
    require "public/seo/showcase-stock.php";
    $input = json_decode(stream_get_contents(STDIN), true);
    $out = array();
    foreach ($input["cases"] as $case) {
      $config = array("version" => 1, "mode" => "selection", "order" => "recommended",
        "photosOnly" => true, "limit" => $case["limit"], "regionalModels" => $case["models"]);
      $matches = netcar_showcase_selection($input["rows"], $config, $total);
      $out[] = array($total, array_column($matches, "id"));
    }
    $config["regionalModels"] = array("ONIX", "HB20");
    $config["limit"] = 5;
    $out[] = array_column(netcar_showcase_selection($input["siblings"], $config), "id");
    echo json_encode($out);
  `], {
    cwd: fileURLToPath(new URL("../../", import.meta.url)),
    encoding: "utf8", input: JSON.stringify({ rows, cases, siblings }),
  });
  assert.equal(result.status, 0, result.stderr);
  const received = JSON.parse(result.stdout);
  assert.deepEqual(received.pop(), [3, 4, 0, 1, 2].map((index) => siblings[index].id));
  assert.deepEqual(received, cases.map(({ models, limit }) =>
    [stock.length, ids(regionalStock(stock, models).slice(0, limit))]));
});

test("city albums expose only the approved public photos with the original framing", () => {
  const counts = {
    "sapucaia-do-sul": 3, canoas: 3, gravatai: 2, "porto-alegre": 2,
    "novo-hamburgo": 1, montenegro: 1, viamao: 1,
  };
  const seen = new Set();
  for (const city of cities) {
    const { album, history } = regionalOffer(city, []);
    if (!counts[city.slug]) {
      assert.equal(album, null, city.slug);
      continue;
    }
    assert.equal(album.title, `Clientes de ${city.name} na Netcar`);
    assert.equal(album.href, "https://www.netcarmultimarcas.com.br/entregas");
    assert.equal(album.photos.length, counts[city.slug]);
    assert.equal(Boolean(history), sales.cities[city.slug]?.sales >= 10);
    for (const photo of album.photos) {
      assert.deepEqual(Object.keys(photo).sort(), ["date", "href", "label", "src", "style"]);
      const match = photo.src.match(/^https:\/\/www\.netcarmultimarcas\.com\.br\/entregas-media\/live\/(delivery-[a-f0-9]{24})-[a-f0-9]{16}-640\.webp$/);
      assert.ok(match, city.slug);
      assert.equal(photo.href, album.href + "#foto=" + match[1]);
      assert.ok(!seen.has(photo.href));
      seen.add(photo.href);
      assert.equal(new Date(photo.date).toISOString().slice(0, 10), photo.date);
      for (const [offset, size] of [["left", "width"], ["top", "height"]]) {
        const start = parseFloat(photo.style[offset]);
        const extent = parseFloat(photo.style[size]);
        assert.ok(start <= 0 && start + extent >= 99.999, city.slug);
      }
    }
  }
  assert.equal(seen.size, 13);
});
