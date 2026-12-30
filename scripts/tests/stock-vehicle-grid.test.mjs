import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import TestRenderer, { act } from "react-test-renderer";
import ts from "typescript";

const source = readFileSync(
  new URL(
    "../../src/modules/seminovos/components/StockVehicleGrid.tsx",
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

// Exercise React reconciliation without a router, network or analytics. The
// real VehicleCardStatic also uses React.memo with shallow prop comparison.
function mountGrid(t, compact) {
  const renders = [];
  const dependencies = {
    react: React,
    "react/jsx-runtime": jsxRuntime,
    "@/design-system/components/patterns/VehicleCard": {
      VehicleCardStatic: React.memo((props) => {
        renders.push(props.id);
        return React.createElement("article", props);
      }),
    },
    "./SeminovosWhatsAppHelpPanel": { SeminovosWhatsAppHelpPanel: "aside" },
  };
  const exports = {};
  runInNewContext(outputText, {
    exports,
    require: (name) => dependencies[name],
  });
  let renderer;
  t.after(() => act(() => renderer.unmount()));
  return (vehicles, changes = {}) => {
    renders.length = 0;
    const element = React.createElement(exports.StockVehicleGrid, {
      vehicles,
      compact,
      columns: compact ? 2 : 4,
      whatsAppNumber: "test",
      stockHelpHref: "#help",
      hasFilters: false,
      filterSummary: "",
      ...changes,
    });
    act(() => {
      if (renderer) renderer.update(element);
      else renderer = TestRenderer.create(element);
    });
    const cards = renderer.root
      .findAllByType("article")
      .map((node) => node.props);
    const panels = renderer.root.findAllByType("aside");
    assert.deepEqual(
      cards.map((card) => card.id),
      vehicles.map((v) => v.id),
    );
    for (const [index, card] of cards.entries()) {
      assert.equal(card.delay === 0, index === 0);
      assert.equal(card.delay < (compact ? 4 : 5), index < (compact ? 4 : 5));
      assert.equal(card.warrantyVehicle, vehicles[index]);
      assert.equal(card.preserveShowroomPosition, true);
      assert.equal(card.whatsAppSource, "seminovos_grid");
      assert.equal(card.showWhatsAppInterest, true);
    }
    return { cards, panels, renders: [...renders] };
  };
}

const stock = Array.from({ length: 68 }, (_, i) => ({
  id: String(i),
  name: "Carro " + i,
  year: 2024,
  price: i < 64 ? 70000 + i : 0,
  km: 15000,
  images: [],
}));

for (const compact of [true, false]) {
  test(
    (compact ? "Mobile" : "Desktop") +
      " preserves image priority and reuses offscreen cards after sorting",
    (t) => {
      const render = mountGrid(t, compact);
      const first = render(stock);
      assert.equal(first.renders.length, stock.length);
      assert.equal(first.panels.length, 1);
      const again = render(stock);
      assert.equal(again.renders.length, 0);
      const reversed = render([...stock].reverse());
      assert.equal(reversed.renders.length, compact ? 8 : 10);
      assert.equal(reversed.cards[0].price, 0);
    },
  );
}

test("Reapplying a filter retains cards and updates the help panel and live prices", (t) => {
  const render = mountGrid(t, true);
  render(stock);
  const half = stock.filter((_, i) => i % 2 === 0);
  const filtered = render(half, { hasFilters: true, filterSummary: "SUV" });
  assert.deepEqual(filtered.renders, ["2", "4", "6"]);
  assert.equal(filtered.panels[0].props.filterSummary, "SUV");
  const refreshed = [...half];
  refreshed[12] = { ...refreshed[12], price: 0 };
  const sold = render(refreshed, { hasFilters: true, filterSummary: "SUV" });
  assert.deepEqual(sold.renders, ["24"]);
  assert.equal(sold.cards[12].price, 0);
  assert.equal(render(half.slice(0, 8)).panels.length, 0);
  assert.equal(render(half.slice(0, 9)).panels.length, 1);
  const reset = render(stock, { whatsAppNumber: "updated" });
  assert.ok(reset.cards.every((card) => card.whatsAppNumber === "updated"));
});
