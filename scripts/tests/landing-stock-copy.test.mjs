import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { publicVehicle, readSeoBuildStockSnapshot, writeSeoBuildStockSnapshot } from "../lib/seo-stock-cache.js";
import { compareGalleryThenPrice } from "../../src/lib/stockPriceSelection.mjs";
import {
  marcaLanding,
  categoriaLanding,
  hybridLanding,
  modelLanding,
} from "../generate-landings.js";
import {
  resolveLandingFaq,
  resolveLandingParagraphs,
  resolveModelSearchContact,
} from "../../src/lib/landingStockCopy.mjs";

const staleProfile = {
  minPrice: "R$ 137.900",
  maxPrice: "R$ 151.900",
  minYear: 2023,
  maxYear: 2025,
};
const current = [
  { valor: 137900, ano: 2023 },
  { valor: 149900, ano: 2024 },
  { valor: 149900, ano: 2024 },
  { valor: 0, ano: 2025 },
];

test("model search contact preserves the family and never carries unit or offer data", () => {
  for (const [name, marca, label] of [
    ["Hyundai HB20 hatch", "HYUNDAI", "HB20"],
    ["Chevrolet Onix Plus", "CHEVROLET", "Onix Plus"],
    ["Citroën C4 Cactus", "CITROEN", "C4 Cactus"],
    ["CAOA Chery Tiggo 7 Pro", "CHERY", "Tiggo 7 Pro"],
  ]) {
    const contact = resolveModelSearchContact({ type: "modelo", name, filters: { marca }, id: "20052", price: 93900, placa: "AAA0000" });
    assert.equal(contact.label, `Procuro outro ${label}`);
    assert.ok(contact.messageBody.includes(name));
    assert.doesNotMatch(JSON.stringify(contact), /20052|93900|AAA0000|avisa|alerta|reserva/i);
  }
  for (const type of ["marca", "categoria", "faixa", "combustivel"]) {
    assert.equal(resolveModelSearchContact({ type, name: "Volkswagen", filters: { marca: "VOLKSWAGEN" } }), null);
  }
  assert.equal(resolveModelSearchContact(null), null);
});

test("all brand/category variants derive ranges from current offers, never the build profile", () => {
  for (const make of [marcaLanding, categoriaLanding]) {
    for (let variant = 0; variant < 9; variant += 1) {
      const landing = make("TEST", 4, staleProfile, variant);
      assert.doesNotMatch(
        JSON.stringify(landing.paragraphs),
        /151\.900|2025|137\.900/,
      );
      const copy = resolveLandingParagraphs(landing, current).join(" ");
      assert.match(copy, /R\$ 137\.900/);
      assert.match(copy, /R\$ 149\.900/);
      assert.match(copy, /2023/);
      assert.match(copy, /2024/);
      assert.doesNotMatch(copy, /151\.900|2025|\{\{/);
    }
  }
});

test("normalized prices, new vehicles and singleton ranges update without rebuilding", () => {
  const landing = marcaLanding("TEST", 4, staleProfile, 6);
  const copy = resolveLandingParagraphs(landing, [
    { price: 123456, year: 2026 },
  ]).join(" ");
  assert.match(copy, /R\$ 123\.456/);
  assert.match(copy, /de 2026,/);
  assert.doesNotMatch(copy, /123\.456 a R\$ 123\.456|2026 a 2026/);
  assert.doesNotMatch(copy, /151\.900|2025/);
});

test("empty, failed and incomplete current stock use neutral fallback, not stale numeric facts", () => {
  const landing = marcaLanding("TEST", 4, staleProfile, 0);
  for (const stock of [
    [],
    null,
    [{ price: 0, year: 2025 }],
    [{ price: 100000, year: NaN }],
  ]) {
    assert.deepEqual(
      resolveLandingParagraphs(landing, stock),
      landing.paragraphs,
    );
  }
  assert.notEqual(
    resolveLandingFaq(landing, [current[0]])[0].a,
    resolveLandingFaq(landing, [])[0].a,
  );
  assert.equal(
    resolveLandingFaq(landing, null)[0].a,
    resolveLandingFaq(landing, [])[0].a,
  );
  assert.deepEqual(
    resolveLandingFaq(landing, []).slice(1),
    landing.faq.slice(1),
  );
});

test("fixed budget copy and questions stay intact when availability is unknown", () => {
  const landing = {
    type: "faixa",
    paragraphs: ["Filtro até R$ 80 mil"],
    faq: [
      { q: "Todos são automáticos?", a: "O filtro seleciona automáticos." },
    ],
  };
  assert.deepEqual(resolveLandingParagraphs(landing, null), landing.paragraphs);
  assert.deepEqual(resolveLandingFaq(landing, null), landing.faq);
});

test("hybrid metadata, introduction and FAQ no longer freeze commercial facts", () => {
  const landing = hybridLanding(
    current.map((vehicle) => ({ ...vehicle, combustivel: "HIBRIDO" })),
  );
  const copy = resolveLandingParagraphs(landing, current).join(" ");
  assert.match(
    copy,
    /3 híbridos de 2023 a 2024, entre R\$ 137\.900 e R\$ 149\.900/,
  );
  assert.doesNotMatch(
    JSON.stringify([landing.intro, landing.description, landing.faq]),
    /137\.900|149\.900|3 unidades|3 carros/,
  );
});

test("model years follow current units and disappear when the stock cannot be confirmed", () => {
  const landing = modelLanding({
    slug: "nissan-kicks", marca: "NISSAN", modelo: "KICKS", name: "Nissan Kicks",
  }, [{ marca: "NISSAN", modelo: "KICKS", valor: 90000, ano: 2022 }]);
  const range = resolveLandingParagraphs(landing, [
    { price: 100000, year: 2023 }, { price: 140000, year: 2026 },
    { price: 0, year: 2021 },
  ])[0];
  assert.match(range, /2023 a 2026/);
  assert.doesNotMatch(range, /2021|2022|\{\{/);
  const single = resolveLandingParagraphs(landing, [{ price: 140000, year: 2026 }])[0];
  assert.match(single, /de 2026 nesta seleção/);
  assert.doesNotMatch(single, /2026 a 2026/);
  for (const unavailable of [null, [], [{ price: 140000 }]]) {
    assert.deepEqual(resolveLandingParagraphs(landing, unavailable), landing.paragraphs);
  }
});

test("the private build snapshot keeps gallery priority without copying photo lists", (t) => {
  const root = mkdtempSync(join(tmpdir(), "netcar-gallery-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const placeholder = "/imagens/banner/preparacao.jpg";
  const rows = [
    { id: 1, valor: 50000, imagens_site: { tem_fotos: 1, galeria: [placeholder] } },
    { id: 2, valor: 70000, imagens_site: { tem_fotos: 1, galeria: [placeholder, "/carro.jpg"] } },
    { id: 3, valor: 60000, imagens_site: { tem_fotos: 0, galeria: ["/capa.jpg"] } },
  ];
  // A coleta já reduz cada veículo antes de gravar o snapshot.
  writeSeoBuildStockSnapshot(root, rows.map(publicVehicle));
  const { vehicles } = readSeoBuildStockSnapshot(root);
  assert.ok(vehicles.every((row) => !("galeria" in row.imagens_site)));
  for (const group of [rows, vehicles]) {
    assert.deepEqual([...group].sort(compareGalleryThenPrice).map((row) => row.id), [2, 1, 3]);
  }
});
