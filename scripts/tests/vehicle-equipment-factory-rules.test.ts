import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assessVehicleEquipmentVerification,
  resolveVehicleEquipment,
  type EquipmentVehicle,
  type FactoryEquipmentRule,
  type UnitEquipmentConfirmation,
} from "../../src/lib/vehicleEquipment";
import {
  buildVehicleHighlights,
  getVehicleHeroEquipmentLabels,
} from "../../src/modules/detalhes/lib/vehicleHighlights";

const vehicle: EquipmentVehicle = {
  id: "99009",
  marca: "TESTE",
  modelo: "MODELO TESTE",
  year: 2025,
  anoFabricacao: 2024,
  motor: "1.0",
  cambio: "AUTOMATICO",
  placa: "ABC1D23",
};
const include: FactoryEquipmentRule = {
  tag: "camera_de_re",
  descricao: "Câmera de ré",
  mode: "include",
};
const exclude: FactoryEquipmentRule = {
  tag: "sete_lugares",
  descricao: "7 lugares",
  mode: "exclude",
};
const ids = (car: EquipmentVehicle) =>
  resolveVehicleEquipment(car)
    .items.map((item) => item.id)
    .sort();

test("successive imports preserve only the decided items and automatic restores the latest inventory", () => {
  for (const opcionais of [
    ["sete_lugares", "alarme"],
    ["Sete lugares", "camera_de_re", "Câmera de ré", "alarme"],
    [{ tag: "camera_de_re", descricao: "Sem câmera de ré" }, "alarme"],
    ["alarme"],
  ]) {
    const car = {
      ...vehicle,
      opcionais,
      factoryEquipmentRules: [include, exclude],
    };
    const original = structuredClone(car);
    assert.deepEqual(ids(car), ["alarm", "rear-camera"]);
    assert.deepEqual(getVehicleHeroEquipmentLabels(car), []);
    const presentation = buildVehicleHighlights(car);
    const highlighted = presentation.highlights.flatMap(
      (item) => item.equipmentIds,
    );
    assert.ok(!highlighted.includes("seven-seats"));
    assert.ok(!presentation.remainingOptionals.includes("7 lugares"));
    assert.deepEqual(car, original);
  }

  const latest = { ...vehicle, opcionais: ["sete_lugares", "manual"] };
  assert.deepEqual(
    ids({ ...latest, factoryEquipmentRules: [include, exclude] }),
    ["owner-manual", "rear-camera"],
  );
  assert.deepEqual(ids({ ...latest, factoryEquipmentRules: [] }), [
    "owner-manual",
    "seven-seats",
  ]);
  assert.deepEqual(getVehicleHeroEquipmentLabels(latest), ["7 lugares"]);
});

test("a physical unit decision supersedes an older confirmation only for the selected facts", () => {
  const earlier: UnitEquipmentConfirmation = {
    id: "test-previous-unit-review",
    approved: true,
    source: "responsible-confirmation",
    confirmedAt: "2026-09-01",
    claim: "Synthetic test only",
    match: {
      vehicleId: "99009",
      brand: "TESTE",
      model: "MODELO TESTE",
      modelYear: 2025,
      engine: "1.0",
      transmission: "AUTOMATICO",
    },
    presentTags: ["sete_lugares", "chave_reserva"],
    absentTags: ["camera_de_re"],
  };
  const car = { ...vehicle, opcionais: ["camera_de_re"] };
  const automatic = resolveVehicleEquipment(car, [], [earlier]);
  assert.deepEqual(automatic.items.map((item) => item.id).sort(), [
    "seven-seats",
    "spare-key",
  ]);
  const manual = resolveVehicleEquipment(
    { ...car, factoryEquipmentRules: [include, exclude] },
    [],
    [earlier],
  );
  assert.deepEqual(manual.items.map((item) => item.id).sort(), [
    "rear-camera",
    "spare-key",
  ]);
  const camera = manual.items.find((item) => item.id === "rear-camera");
  assert.equal(camera?.source, "unit-confirmation");
  assert.deepEqual(camera?.evidenceIds, ["factory-99009-camera_de_re"]);
  assert.ok(
    manual.suppressed.some(
      (item) => item.id === "seven-seats" && item.reason === "factory-excluded",
    ),
  );
});

test("exclusion wins across supplier aliases in either order, and descriptions outrank legacy tags", () => {
  const add: FactoryEquipmentRule = {
    tag: "capota_maritima",
    descricao: "Capota Marítima",
    mode: "include",
  };
  const remove: FactoryEquipmentRule = {
    tag: "lona_maritima",
    descricao: ".Lona Marítima",
    mode: "exclude",
  };
  for (const rules of [
    [add, remove],
    [remove, add],
  ]) {
    const car = {
      ...vehicle,
      opcionais: [
        "lona_maritima",
        "capota_maritima",
        "freios_abs",
        "freios_abs_com_ebd",
      ],
      factoryEquipmentRules: [
        ...rules,
        { ...exclude, tag: "freios_abs_com_ebd", descricao: "ABS com EBD" },
      ],
    };
    assert.deepEqual(ids(car), ["abs"]);
  }
});

test("a specific item stays local, deduplicated and visible without inventing a benefit", () => {
  const specific: FactoryEquipmentRule = {
    tag: "fvmodelo_987_teste",
    descricao: "Acessório sob medida",
    mode: "include",
  };
  const car = {
    ...vehicle,
    opcionais: [
      specific.tag,
      { tag: "outra_tag", descricao: "Acessório sob medida" },
    ],
    factoryEquipmentRules: [specific, specific],
  };
  assert.deepEqual(buildVehicleHighlights(car).remainingOptionals, [
    "Acessório sob medida",
  ]);
  assert.deepEqual(buildVehicleHighlights(car).highlights, []);
  assert.deepEqual(
    ids({ ...car, factoryEquipmentRules: [{ ...specific, mode: "exclude" }] }),
    [],
  );
  assert.deepEqual(ids({ ...vehicle, id: "99010" }), []);
});

test("only a single explicit airbag count can supersede a stale number", () => {
  const car = { ...vehicle, opcionais: ["4 airbags", "air_bag_lateral"] };
  const six: FactoryEquipmentRule = {
    tag: "fvmodelo_986_seis",
    descricao: "6 airbags",
    mode: "include",
  };
  const eight = { ...six, tag: "fvmodelo_985_oito", descricao: "8 airbags" };
  assert.deepEqual(ids({ ...car, factoryEquipmentRules: [six] }), [
    "airbags-6",
  ]);
  const conflict = ids({ ...car, factoryEquipmentRules: [eight, six] });
  assert.ok(conflict.includes("airbags-unconfirmed-count"));
  assert.ok(!conflict.some((id) => /^airbags-\d+$/.test(id)));
});

test("manually selected transmission prevents a stale automatic correction from showing two counts", () => {
  const nivus = {
    ...vehicle,
    marca: "VOLKSWAGEN",
    modelo: "NIVUS HIGHLINE TURBO",
    year: 2024,
    opcionais: ["cambio_sete", "assistencia_faixa"],
  };
  assert.deepEqual(ids(nivus), ["automatic-6"]);
  const seven: FactoryEquipmentRule = {
    tag: "cambio_sete",
    descricao: "Câmbio 7 Marchas",
    mode: "include",
  };
  assert.deepEqual(ids({ ...nivus, factoryEquipmentRules: [seven] }), [
    "transmission-7",
  ]);
  const six: FactoryEquipmentRule = {
    tag: "cambio_automatico_6_marchas",
    descricao: "Câmbio Automático 6 Velocidades",
    mode: "exclude",
  };
  assert.deepEqual(ids({ ...nivus, factoryEquipmentRules: [six] }), []);
});

test("confirmed retrofit releases only that unit's exact item and automatic restores the original hold", () => {
  const hrv = {
    ...vehicle,
    marca: "HONDA",
    modelo: "HRV EX",
    year: 2018,
    anoFabricacao: 2018,
    motor: "1.8",
    opcionais: ["android", "apple"],
  };
  const android: FactoryEquipmentRule = {
    tag: "android",
    descricao: "Android Auto",
    mode: "include",
  };
  const manual = { ...hrv, factoryEquipmentRules: [android] };
  assert.deepEqual(ids(manual), ["android-auto"]);
  const statuses = assessVehicleEquipmentVerification(manual).conflicts;
  assert.equal(
    statuses.find((item) => item.itemId === "android-auto")?.status,
    "unit-confirmed",
  );
  assert.equal(
    statuses.find((item) => item.itemId === "apple-carplay")?.status,
    "held",
  );
  assert.deepEqual(ids(hrv), []);
});
