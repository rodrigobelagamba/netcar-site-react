import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tsImport } from "tsx/esm/api";

const { VehicleHeroSpecs } = await tsImport(
  "../../src/modules/detalhes/components/VehicleHeroSpecs.tsx",
  import.meta.url,
);

function renderSummary(props) {
  return renderToStaticMarkup(createElement(VehicleHeroSpecs, props));
}

const page = readFileSync(
  new URL("../../src/modules/detalhes/pages/DetalhesPage.tsx", import.meta.url),
  "utf8",
);

test("the vehicle summary displays only the model year", () => {
  assert.match(page, /const yearDisplay = vehicle\.year \? String\(vehicle\.year\) : "";/);
  assert.match(page, /year: yearDisplay/);
});

test("the technical detail list labels manufacturing/model year separately", () => {
  assert.match(page, /const year = vehicle\.year \|\| 0;/);
  assert.match(page, /anoDisplay && \{ label: "Ano\/modelo:", value: anoDisplay \}/);
});

// Exercise the actual display expression without mounting this data-heavy page.
const technicalExpression = page.match(/const anoDisplay =\s*([\s\S]*?);/);
assert.ok(technicalExpression, "technical year display must exist");
const technicalYear = new Function("vehicle", "year", `return (${technicalExpression[1]});`);

for (const [name, vehicle, expected] of [
  ["different years", { anoFabricacao: 2023, year: 2024 }, "2023 / 2024"],
  ["same years", { anoFabricacao: 2024, year: 2024 }, "2024 / 2024"],
  ["model year without manufacturing year", { year: 2024 }, "2024"],
  ["missing model year", { anoFabricacao: 2023 }, ""],
  ["missing both years", {}, ""],
]) {
  test(`technical summary handles ${name} without inventing a year`, () => {
    assert.equal(technicalYear(vehicle, vehicle.year || 0), expected);
  });
}

test("the model year is labeled Modelo rather than Ano", () => {
  const summary = renderSummary({ year: "2023" });
  assert.match(summary, />Modelo<\/dt><dd[^>]*>2023<\/dd>/);
  assert.doesNotMatch(summary, />Ano<\/dt>/);
});

const peugeot = {
  year: "2023",
  mileage: "57 mil km",
  cambio: "AUTOMATICO",
  combustivel: "FLEX",
  motor: "1.6",
  potencia: "120",
};

test("the summary separates engine and power using the technical sheet's unit", () => {
  const summary = renderSummary(peugeot);
  assert.match(summary, /grid-cols-3/);
  assert.deepEqual(
    [...summary.matchAll(/<dd[^>]*>([^<]+)<\/dd>/g)].map((match) => match[1]),
    ["2023", "57 mil km", "Automático", "Flex", "1.6", "120 cv"],
  );
});

test("optional values leave no empty cells in the summary", () => {
  const five = renderSummary({ ...peugeot, mileage: "", motor: "1.0 TURBO" });
  assert.doesNotMatch(five, />Km<\/dt>/);
  assert.match(five, /col-span-2/);
  assert.match(five, />1.0 Turbo<\/dd>/);
  const four = renderSummary({ ...peugeot, mileage: "", potencia: "" });
  assert.doesNotMatch(four, />Potência<\/dt>|col-span-2/);
  assert.match(four, /grid-cols-2/);
  assert.equal(renderSummary({}), "");
});
