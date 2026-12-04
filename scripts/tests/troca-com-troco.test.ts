import assert from "node:assert/strict";
import { test } from "node:test";
import type { Vehicle } from "../../src/catalog/endpoints/vehicles";
import {
  getTradeCategories,
  netEquityCents,
  parseBRLMoney,
  selectTradeVehicles,
  TRADE_PRICE_BANDS,
  vehicleTradePriceCents,
} from "../../src/modules/compra/lib/trocaComTroco";

function vehicle(
  id: string,
  price: number,
  details: Partial<Vehicle> = {},
): Vehicle {
  return {
    id,
    price,
    slug: id,
    name: "Veículo",
    year: 2023,
    km: 25000,
    images: [],
    ...details,
  };
}

test("interpreta reais brasileiros com agrupamento opcional e centavos exatos", () => {
  for (const [text, cents] of [
    ["70.050", 7_005_000],
    ["70050", 7_005_000],
    ["R$ 70.050,09", 7_005_009],
    ["0,01", 1],
    ["0,9", 90],
    ["R$ 0", 0],
    ["99.999.999,99", 9_999_999_999],
  ] as const) {
    assert.equal(parseBRLMoney(text), cents, text);
  }
  for (const text of [
    "",
    " ",
    "R$",
    "-100",
    "100,999",
    "12.00",
    "60.00.0",
    "60,000.00",
    "1e4",
    "1 000",
    "10,",
    "75 mil",
    "100.000.000",
    "9".repeat(400),
  ]) {
    assert.equal(parseBRLMoney(text), null, text);
  }
});

test("o saldo para troca preserva quitação integral, igualdade e dívida superior à avaliação", () => {
  assert.equal(netEquityCents(5_000_001, 625_009), 4_374_992);
  assert.equal(netEquityCents(120), 120);
  assert.equal(netEquityCents(120, 120), 0);
  assert.equal(netEquityCents(1, 120), -119);
  for (const invalid of [-1, 0.5, NaN, Infinity, 10_000_000_000]) {
    assert.throws(() => netEquityCents(200, invalid), RangeError);
  }
});

test("respeita preço específico de troca, centavos e ausência de preço da unidade", () => {
  assert.equal(
    vehicleTradePriceCents({ price: 70000.01, preco_com_troca: 72000.09 }),
    7_200_009,
  );
  assert.equal(
    vehicleTradePriceCents({ price: 70000.01, preco_com_troca: 69999.99 }),
    6_999_999,
  );
  assert.equal(vehicleTradePriceCents({ price: 10.29 }), 1029);
  assert.equal(
    vehicleTradePriceCents({ price: 1.01, preco_com_troca: 0 }),
    101,
  );
  assert.equal(
    vehicleTradePriceCents({ price: 0, preco_com_troca: 10000 }),
    null,
  );
  assert.equal(vehicleTradePriceCents({ price: 1.005 }), null);
  assert.equal(vehicleTradePriceCents({ price: Infinity }), null);
  assert.equal(
    vehicleTradePriceCents({ price: 50000, preco_com_troca: -5 }),
    null,
  );
});

test("cada limite pertence a uma única faixa, pelo preço aplicável na troca", () => {
  const stock = [
    vehicle("1", 60_000),
    vehicle("2", 59_999, { preco_com_troca: 60_000.01 }),
    vehicle("3", 80_000),
    vehicle("4", 80_000.01),
    vehicle("5", 100_000),
    vehicle("6", 100_000.01),
    vehicle("7", 150_000),
    vehicle("8", 150_000.01),
    vehicle("sold", 0),
  ];
  const ids = TRADE_PRICE_BANDS.map(({ id }) =>
    selectTradeVehicles(stock, { equityCents: null, band: id }).map(
      ({ vehicle }) => vehicle.id,
    ),
  );
  assert.deepEqual(ids, [["1"], ["2", "3"], ["4", "5"], ["6", "7"], ["8"]]);
});

test("combina categoria do catálogo e troco positivo sem alterar o estoque", () => {
  const stock = [
    vehicle("3", 70_000, { modelo: "Renegade", categoria: "HATCH" }),
    vehicle("9", 80_000.01, { categoria: "SUV" }),
    vehicle("2", 80_000, { categoria: "SUV" }),
    vehicle("1", 79_999.99, { categoria: "SUV" }),
    vehicle("4", 88_000, { categoria: "SEDAN" }),
    vehicle("0", 0, { categoria: "PICAPE" }),
  ];
  assert.deepEqual(getTradeCategories(stock), ["SEDAN", "SUV"]);
  const browse = selectTradeVehicles(stock, {
    equityCents: null,
    category: "SUV",
  });
  assert.deepEqual(
    browse.map(({ vehicle, changeCents }) => [vehicle.id, changeCents]),
    [
      ["3", null],
      ["1", null],
      ["2", null],
      ["9", null],
    ],
  );
  const matches = selectTradeVehicles(stock, {
    equityCents: 8_000_000,
    category: "SUV",
  });
  assert.deepEqual(
    matches.map(({ vehicle, changeCents }) => [vehicle.id, changeCents]),
    [
      ["3", 1_000_000],
      ["1", 1],
    ],
  );
  assert.deepEqual(
    stock.map(({ id }) => id),
    ["3", "9", "2", "1", "4", "0"],
  );
  for (const equityCents of [0, -1, NaN]) {
    assert.deepEqual(selectTradeVehicles(stock, { equityCents }), []);
  }
});
