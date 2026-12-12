import test from "node:test";
import assert from "node:assert/strict";
import { withFactoryEquipment } from "../../src/catalog/lib/factoryEquipment";
import { vehiclePhysicalIdentityKey } from "../../src/lib/vehiclePhysicalIdentity";
import { resolveVehicleEquipment } from "../../src/lib/vehicleEquipment";

const car = { id: "101", placa: "ABC-1D23", opcionais: ["alarme"] };
const other = { id: "102", placa: car.placa, opcionais: ["alarme"] };
const key = vehiclePhysicalIdentityKey(car.id, car.placa)!;
const secondKey = vehiclePhysicalIdentityKey(other.id, other.placa)!;
const rules = [
  { tag: "alarme", descricao: "Alarme", mode: "exclude" },
  { tag: "fvmodelo_111_teste", descricao: "Cortina traseira", mode: "include" },
];
const reply = (data: unknown) => new Response(JSON.stringify(data));

test("stock and single unit share rules, no raw identifiers leak, a refresh can remove corrections", async () => {
  const calls: string[] = [];
  const [one, two] = await withFactoryEquipment(
    [car, other, car],
    async (url, init) => {
      calls.push(String(url), String(init?.body));
      return reply({ version: 1, rules: { [key]: rules } });
    },
  );
  assert.deepEqual(calls, [
    "/factory-equipment.php",
    JSON.stringify({ keys: [key, secondKey] }),
  ]);
  assert.deepEqual(one.factoryEquipmentRules, rules);
  assert.equal(two.factoryEquipmentRules, undefined);
  assert.deepEqual(one.opcionais, ["alarme"]);
  assert.deepEqual(
    resolveVehicleEquipment(one).items.map((item) => item.description),
    ["Cortina traseira"],
  );
  assert.deepEqual(
    resolveVehicleEquipment(two).items.map((item) => item.id),
    ["alarm"],
  );

  const [current] = await withFactoryEquipment(
    [{ ...car, opcionais: ["alarme", "camera_de_re"] }],
    async () => reply({ version: 1, rules: { [key]: rules } }),
  );
  assert.ok(
    resolveVehicleEquipment(current).items.some(
      (item) => item.id === "rear-camera",
    ),
  );
  assert.ok(
    !resolveVehicleEquipment(current).items.some((item) => item.id === "alarm"),
  );

  const [offline] = await withFactoryEquipment(
    [car],
    async () => new Response("", { status: 503 }),
  );
  assert.deepEqual(offline.factoryEquipmentRules, rules);
  const [swapped] = await withFactoryEquipment(
    [{ ...car, placa: "BEL1234" }],
    async () => reply({ version: 1, rules: { [key]: rules } }),
  );
  assert.equal(swapped.factoryEquipmentRules, undefined);
  const [auto] = await withFactoryEquipment([car], async () =>
    reply({ version: 1, rules: {} }),
  );
  assert.deepEqual(auto, car);
});

test("missing identity skips lookup, large lists are batched", async () => {
  let calls = 0;
  const request: typeof fetch = async () => {
    calls++;
    return reply({ version: 1, rules: {} });
  };
  await withFactoryEquipment(
    [{ id: "11" }, { id: "12", placa: "unknown" }],
    request,
  );
  assert.equal(calls, 0);
  await withFactoryEquipment(
    Array.from({ length: 501 }, (_, i) => ({ id: i + 1, placa: car.placa })),
    request,
  );
  assert.equal(calls, 2);
});
