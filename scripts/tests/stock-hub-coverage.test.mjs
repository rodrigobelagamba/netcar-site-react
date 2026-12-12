import assert from 'node:assert/strict';
import test from 'node:test';
import { auditStockHubCoverage } from '../audit-stock-hub-coverage.mjs';

const at = '2026-10-29T14:00:00.000Z';
const row = (overrides = {}) => ({ id: 1, marca: 'HONDA', modelo: 'CITY EX', price: 99000, categoria: 'HATCH', ...overrides });
const hub = { slug: 'honda-city', marca: 'HONDA', modelo: 'CITY', name: 'Honda City', category: 'SEDAN' };
const options = { hubs: [hub], brandGuides: { HONDA: { intro: 'Honda' } }, modelGuides: { 'honda-city': { intro: 'City' } } };
const snapshot = (vehicles = [row()]) => ({ generatedAt: at, vehicles });

test('the Volvo XC40 page only selects the correct brand, model and body', () => {
  const volvo = { marca: 'VOLVO', categoria: 'SUV' };
  const result = auditStockHubCoverage(snapshot([
    row({ ...volvo, id: 1, modelo: 'XC40 T5 R-DESIGN TURBO' }),
    row({ ...volvo, id: 2, modelo: 'VOLVO XC40' }),
    row({ ...volvo, id: 3, modelo: 'XC60' }),
    row({ ...volvo, id: 4, modelo: 'XC90' }),
    row({ ...volvo, id: 5, modelo: 'C40' }),
    row({ ...volvo, id: 6, modelo: 'EX40' }),
    row({ ...volvo, id: 7, modelo: 'XC40X' }),
    row({ ...volvo, id: 8, modelo: 'XC40', marca: 'OUTRA' }),
    row({ ...volvo, id: 9, modelo: 'XC40', categoria: 'SEDAN' }),
  ]));
  assert.deepEqual(result.vehicles.filter(v => v.hubSlugs.includes('volvo-xc40')).map(v => v.id), ['1', '2']);
  assert.equal(result.counts.multiple, 0);
  assert.ok(!result.missingBrandGuides.includes('VOLVO'));
  assert.ok(!result.missingModelGuides.includes('volvo-xc40'));
});

test('the Nissan Sentra hub selects only Nissan Sentra sedans', () => {
  const nissan = { marca: 'NISSAN', categoria: 'SEDAN' };
  const result = auditStockHubCoverage(snapshot([
    row({ ...nissan, id: 1, modelo: 'SENTRA SV' }),
    row({ ...nissan, id: 2, modelo: 'NISSAN SENTRA EXCLUSIVE' }),
    row({ ...nissan, id: 3, modelo: 'VERSA SV' }),
    row({ ...nissan, id: 4, modelo: 'KICKS ADVANCE', categoria: 'SUV' }),
    row({ ...nissan, id: 5, modelo: 'SENTRAX' }),
    row({ ...nissan, id: 6, modelo: 'SENTRA', categoria: 'HATCH' }),
    row({ ...nissan, id: 7, modelo: 'SENTRA', marca: 'OUTRA' }),
  ]));
  assert.deepEqual(result.vehicles.filter(v => v.hubSlugs.includes('nissan-sentra')).map(v => v.id), ['1', '2']);
  assert.equal(result.counts.multiple, 0);
});

test('uses generator category correction and only reports whitelisted public fields', () => {
  const result = auditStockHubCoverage(snapshot([row({ placa: 'PRIVATE-PLATE', chassi: 'PRIVATE-VIN', renavam: 'PRIVATE-RENAVAM' })]), options);
  assert.equal(result.status, 'covered');
  assert.equal(result.counts.covered, 1);
  assert.deepEqual(result.vehicles[0].hubSlugs, ['honda-city']);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE|placa|chassi|renavam|price|valor/);
});

test('unknown families and missing brand guides stay pending without guessing a slug', () => {
  const result = auditStockHubCoverage(snapshot([row({ marca: 'NEW BRAND', modelo: 'NEW FULL FAMILY TURBO' })]), options);
  assert.equal(result.status, 'needs_review');
  assert.equal(result.vehicles[0].status, 'none');
  assert.deepEqual(result.vehicles[0].hubSlugs, []);
  assert.deepEqual(result.missingBrandGuides, ['NEW BRAND']);
});

test('overlapping family prefixes are detected and do not count as covered', () => {
  const result = auditStockHubCoverage(snapshot(), { ...options, hubs: [hub, { ...hub, slug: 'honda-city-ex', modelo: 'CITY EX' }] });
  assert.equal(result.vehicles[0].status, 'multiple');
  assert.equal(result.counts.covered, 0);
  assert.deepEqual(result.missingModelGuides, ['honda-city-ex']);
});

test('a single match is still flagged when explicit hatch enters a sedan hub', () => {
  const result = auditStockHubCoverage(snapshot([row({ modelo: 'CITY HATCH EX' })]), options);
  assert.equal(result.status, 'needs_review');
  assert.equal(result.counts.covered, 1);
  assert.deepEqual(result.vehicles[0].warnings, [{ code: 'body_style_requires_review', slug: 'honda-city' }]);
});

test('fingerprint is stable across input ordering, date, price and private metadata', () => {
  const first = auditStockHubCoverage(snapshot([row(), row({ id: 2 })]), options);
  const second = auditStockHubCoverage({ generatedAt: '2026-10-30T14:00:00.000Z', vehicles: [row({ id: 2, price: 100000 }), row({ placa: 'not-part-of-fingerprint' })] }, options);
  assert.equal(first.fingerprint, second.fingerprint);
  const changed = auditStockHubCoverage(snapshot([row({ modelo: 'CITY HATCH' }), row({ id: 2 })]), options);
  assert.notEqual(first.fingerprint, changed.fingerprint);
});

test('invalid, empty, partial and duplicate snapshots fail closed', () => {
  for (const input of [null, [], snapshot([]), { vehicles: [row()] }, { ...snapshot(), complete: false },
    { ...snapshot(), total: 2 }, snapshot([row(), row()]), snapshot([row({ price: 0 })]),
    snapshot([row({ id: 'PRIVATE' })]), snapshot([row({ modelo: '' })])]) {
    assert.throws(() => auditStockHubCoverage(input, options));
  }
});

test('the canonical Corolla and Corolla Cross families cover each Toyota exactly once', () => {
  const result = auditStockHubCoverage(snapshot([
    row({ id: 1, marca: 'TOYOTA', modelo: 'COROLLA XEI', categoria: 'SEDAN' }),
    row({ id: 2, marca: 'TOYOTA', modelo: 'COROLLA CROSS XRE', categoria: 'SUV' }),
    row({ id: 3, marca: 'TOYOTA', modelo: 'COROLLA CROSS XRX HYBRID', categoria: 'SEDAN' }),
  ]));
  assert.equal(result.status, 'covered');
  assert.equal(result.counts.covered, 3);
  assert.equal(result.counts.multiple, 0);
  assert.deepEqual(result.vehicles.map(({ hubSlugs }) => hubSlugs), [
    ['toyota-corolla'], ['toyota-corolla-cross'], ['toyota-corolla-cross'],
  ]);
});

test('Song Pro, Yaris sedã and Fiesta hatch keep nearby families distinct', () => {
  const cases = [
    ['BYD', 'SONG PRO GS', 'SUV', ['byd-song-pro']],
    ['BYD', 'SONG PLUS DM-I', 'SUV', ['byd-song-plus']],
    ['TOYOTA', 'YARIS SEDAN XS', 'SEDAN', ['toyota-yaris-sedan']],
    ['TOYOTA', 'YARIS XL', 'HATCH', ['toyota-yaris']],
    ['FORD', 'FIESTA 1.6 FLEX', 'HATCH', ['ford-fiesta']],
    ['FORD', 'FIESTA SEDAN 1.6', 'SEDAN', []],
  ];
  const vehicles = cases.map(([marca, modelo, categoria], index) =>
    row({ id: index + 1, marca, modelo, categoria }),
  );
  const report = auditStockHubCoverage(snapshot(vehicles));
  for (const vehicle of report.vehicles) {
    assert.deepEqual(vehicle.hubSlugs, cases[Number(vehicle.id) - 1][3]);
  }
});
