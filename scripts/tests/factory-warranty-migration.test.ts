import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  factoryWarrantyReviewFingerprint,
  factoryTractionBatteryReviewFingerprint,
  resolveFactoryWarranty,
  resolveFactoryPowertrainWarranty,
  resolveFactoryTractionBatteryWarranty,
  type FactoryWarrantyMatrix,
  type FactoryWarrantyRecord,
  type FactoryWarrantyAutomationRule,
  type WarrantyCatalogVehicle,
} from "../../src/lib/factoryWarranty";
import {
  factoryWarrantyRuleFingerprint,
  reconcileFactoryWarrantyVehicle,
} from "../../src/lib/factoryWarrantyReconciliation";

const read = (file: string) =>
  JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const baseline = read(
  "../../docs/audits/factory-warranty-reconciliation-baseline-2026-10-09.json",
) as {
  capturedFromCommit: string;
  matrix: FactoryWarrantyMatrix;
};
const current = read(
  "../../src/data/factoryWarrantyMatrix.json",
) as FactoryWarrantyMatrix;
const newUnitsAudit = read("../../docs/audits/factory-warranty-songplus-tiggo5x-2026-10-15.json");
const compassAudit = read("../../docs/audits/factory-warranty-compass-19866-2026-10-10.json");
const renegadeAudit = read("../../docs/audits/factory-warranty-renegade-20094-2026-10-20.json");
const peugeotAudit = read("../../docs/audits/factory-warranty-peugeot-20068-2026-10-21.json");
const kicks20086Audit = read("../../docs/audits/factory-warranty-kicks-20086-2026-10-22.json");
const tiggo5xProAudit = read("../../docs/audits/factory-warranty-tiggo5x-pro-20082-2026-10-28.json");
const tiggo7CurrentAudit = read("../../docs/audits/factory-warranty-tiggo7-20100-confirmation-2026-10-29.json");
const novemberUnitsAudit = read("../../docs/audits/factory-warranty-nivus-creta-2026-11-03.json");
const fastbackAudit = read("../../docs/audits/factory-warranty-fastback-20050-2026-11-04.json");
const c3XtrAudit = read("../../docs/audits/factory-warranty-c3-xtr-20153-2026-11-19.json");
const kicks20162Audit = read("../../docs/audits/factory-warranty-kicks-20162-2026-12-02.json");
const decemberWarrantyVehicles = read("../../docs/audits/factory-warranty-20140-20147-2026-12-07.json").publicVehicles as WarrantyCatalogVehicle[];
const renegade20194Audit = read("../../docs/audits/factory-warranty-renegade-20194-2026-12-05.json");
const creta20155Audit = read("../../docs/audits/factory-warranty-creta-20155-2026-12-11.json");
const hb20Platinum20165Audit = read("../../docs/audits/factory-warranty-hb20-20165-2026-12-11.json");
const kwid20115Audit = read("../../docs/audits/factory-warranty-kwid-20115-2026-12-12.json");
const renegade20222Audit = read("../../docs/audits/factory-warranty-renegade-20222-2026-12-21.json");
const tiggo7Pro20190Audit = read("../../docs/audits/factory-warranty-tiggo7pro-20190-2026-12-28.json");
const fastback20210Audit = read("../../docs/audits/factory-warranty-fastback-20210-2026-12-11.json");
const tiggo20176Audit = read("../../docs/audits/factory-warranty-tiggo5x-pro-20176-2026-11-30.json");
const havalPhevAudit = read("../../docs/audits/factory-warranty-haval-20149-2026-11-19.json");
const fastback20137Audit = read("../../docs/audits/factory-warranty-fastback-20137-2026-11-12.json");
const peugeot208Audit = read("../../docs/audits/factory-warranty-peugeot-208-20119-2026-11-10.json");
const tracker20113Audit = read("../../docs/audits/factory-warranty-tracker-20113-2026-11-04.json");
const tracker20138Audit = read("../../docs/audits/factory-warranty-tracker-20138-2026-11-10.json");

// Historical preservation checks use the archived decision that was active then.
const recordsThrough = (reviewedAt: string) => current.records
  .map((record) => record.vehicle.vehicleId === "20018" && reviewedAt < novemberUnitsAudit.reviewedAt
    ? novemberUnitsAudit.previousRecord as FactoryWarrantyRecord : record)
  .filter((record) => record.reviewedAt <= reviewedAt);

// Preserve each historical snapshot in full while allowing later reviewed rules.
const automationThrough = (reviewedAt: string) => ({
  ...current.automation!,
  rules: current.automation!.rules.filter((rule) =>
    rule.version.slice(0, 10) <= reviewedAt.slice(0, 10)),
});

test("Kicks20086 has only three-year general coverage estimated to 2029 with the conservative mileage cap", () => {
  const record = current.records.find((entry) => entry.vehicle.vehicleId === "20086")!;
  const vehicle = kicks20086Audit.publicVehicle as WarrantyCatalogVehicle;
  const date = kicks20086Audit.reviewedAt;
  assert.deepEqual(record, kicks20086Audit.approvedRecord);
  assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
  assert.equal(record.catalogConfirmation, undefined);
  assert.equal(record.vehicle.manufactureYear, 2026);
  assert.equal(record.vehicle.modelYear, 2026);
  assert.equal(record.termYears, 3);
  assert.equal(record.scope, "basic-vehicle");
  assert.deepEqual(record.mileage, { kind: "limited", limitKm: 100000 });
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, date).status, "eligible");
  assert.equal(resolveFactoryWarranty(vehicle, current, date)?.estimatedEndYear, 2029);
  assert.equal(resolveFactoryWarranty({ ...vehicle, km: 99999 }, current, date)?.estimatedEndYear, 2029);
  assert.equal(resolveFactoryWarranty({ ...vehicle, km: 100000 }, current, date), undefined);
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, date), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, date), undefined);
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, "2029-01-01").reason, "confirmed-expiry-required");
  assert.equal(resolveFactoryWarranty(vehicle, current, "2029-01-01"), undefined);
  assert.equal(record.confirmedExpiryDate, undefined);
  assert.equal(record.confirmedExpiryMonth, undefined);
  assert.equal(kicks20086Audit.timing.actualStartDate, null);
  assert.equal(kicks20086Audit.timing.confirmedExpiryDate, null);
  assert.equal(kicks20086Audit.timing.resaleRestartsTerm, false);
});

test("Kicks20086 separates private use from CPF ownership and preserves twenty records and nine exact rules", () => {
  const record = current.records.find((entry) => entry.vehicle.vehicleId === "20086")!;
  const source = record.sources[0];
  assert.equal(record.usage, "unknown");
  assert.equal(record.commonPolicy?.kind, "documented-regime-intersection");
  assert.equal(record.commonPolicy?.reviewId, kicks20086Audit.reviewId);
  assert.deepEqual(record.commonPolicy?.branches.map((branch) => branch.category).sort(), ["cnpj", "cpf"]);
  for (const branch of record.commonPolicy!.branches) {
    assert.equal(branch.scope, "basic-vehicle");
    assert.equal(branch.termYears, 3);
    assert.deepEqual(branch.sourceIds, [source.sourceId]);
    assert.deepEqual(branch.mileage, branch.category === "cpf"
      ? { kind: "unlimited" }
      : { kind: "limited", limitKm: 100000 });
  }
  assert.equal(source.verification.status, "verified");
  assert.equal(source.verification.documentCode, "MPPT-P13C00");
  assert.equal(source.verification.modelYear, 2026);
  assert.equal(source.verification.reviewId, kicks20086Audit.reviewId);
  assert.equal(kicks20086Audit.ownerAttestations.usage, "private");
  assert.equal(kicks20086Audit.ownerAttestations.usageIsEstablishedNetcarPolicy, true);
  assert.equal(kicks20086Audit.ownerAttestations.ownershipCpfCnpj, "unknown");
  assert.equal(kicks20086Audit.ownerAttestations.privateUseDoesNotEstablishCpf, true);
  assert.equal(kicks20086Audit.ownerAttestations.individualMaintenanceIndependentlyInspected, false);
  assert.equal(kicks20086Audit.catalog.upstreamWarrantyFlagPresent, true);
  assert.equal(kicks20086Audit.catalog.indicationSource, "upstream-warranty-flag");
  const others = recordsThrough(kicks20086Audit.reviewedAt).filter((entry) => entry !== record);
  assert.equal(others.length, 20);
  assert.equal(others.length, kicks20086Audit.preservation.previousRecordCount);
  assert.equal(createHash("sha256").update(JSON.stringify(others)).digest("hex"), kicks20086Audit.preservation.previousRecordsSha256);
  const originalAutomation = automationThrough(kicks20086Audit.reviewedAt);
  assert.equal(originalAutomation.rules.length, 9);
  assert.equal(createHash("sha256").update(JSON.stringify(originalAutomation)).digest("hex"), kicks20086Audit.preservation.automationRulesSha256);
  assert.equal(current.automation!.rules.some((rule) => rule.templateRecordId === record.recordId), false);
});

test("Kicks20086 blocks changed identity, removed flag, invalid mileage and revoked or unverified approval", () => {
  const vehicle = kicks20086Audit.publicVehicle as WarrantyCatalogVehicle;
  const date = kicks20086Audit.reviewedAt;
  for (const patch of [
    { diferenciais: [] }, { diferenciais: undefined }, { id: "different-kicks" },
    { unitKey: undefined }, { unitKey: `vin-sha256:${"f".repeat(64)}` },
    { marca: "OTHER" }, { modelo: "KICKS SENSE TURBO" },
    { motor: "1.6" }, { cambio: "MANUAL" },
    { anoFabricacao: 2025 }, { year: 2025 },
    { km: 4399 }, { km: NaN }, { km: 100000 }, { price: 0 },
  ]) {
    const changed = { ...vehicle, ...patch };
    const decision = reconcileFactoryWarrantyVehicle(changed, current, date);
    assert.notEqual(decision.status, "eligible");
    assert.equal(resolveFactoryWarranty(changed, decision.matrix, date), undefined);
  }
  for (const change of ["revoked", "document-pending", "document-year"] as const) {
    const matrix = structuredClone(current);
    const record = matrix.records.find((entry) => entry.vehicle.vehicleId === "20086")!;
    if (change === "revoked") record.status = "revoked";
    if (change === "document-pending") record.sources[0].verification.status = "pending";
    if (change === "document-year") record.sources[0].verification.modelYear = 2025;
    record.approvedFingerprint = factoryWarrantyReviewFingerprint(record);
    assert.notEqual(reconcileFactoryWarrantyVehicle(vehicle, matrix, date).status, "eligible");
    assert.equal(resolveFactoryWarranty(vehicle, matrix, date), undefined);
  }
});

test("Peugeot20068 uses the official three-year unlimited general warranty with its original catalog flag", () => {
  const record = current.records.find((entry) => entry.vehicle.vehicleId === "20068")!;
  const vehicle = peugeotAudit.publicVehicle as WarrantyCatalogVehicle;
  const date = peugeotAudit.reviewedAt;
  assert.deepEqual(record, peugeotAudit.approvedRecord);
  assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
  assert.equal(record.catalogConfirmation, undefined);
  assert.equal(vehicle.diferenciais?.some((entry) => entry.tag === "garantia_fabrica"), true);
  assert.equal(record.termYears, 3);
  assert.equal(record.scope, "basic-vehicle");
  assert.deepEqual(record.mileage, { kind: "unlimited" });
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, date).status, "eligible");
  assert.equal(resolveFactoryWarranty(vehicle, current, date)?.estimatedEndYear, 2028);
  assert.equal(resolveFactoryWarranty({ ...vehicle, km: 200000 }, current, date)?.estimatedEndYear, 2028);
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, date), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, date), undefined);
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, "2028-01-01").reason, "confirmed-expiry-required");
  assert.equal(resolveFactoryWarranty(vehicle, current, "2028-01-01"), undefined);
  assert.equal(record.confirmedExpiryDate, undefined);
  assert.equal(record.confirmedExpiryMonth, undefined);
  assert.equal(peugeotAudit.timing.actualStartDate, null);
  assert.equal(peugeotAudit.timing.confirmedExpiryDate, null);
  assert.equal(peugeotAudit.timing.resaleRestartsTerm, false);
});

test("Peugeot20068 keeps documentary mileage distinct from operational use and preserves all nineteen prior records", () => {
  const record = current.records.find((entry) => entry.vehicle.vehicleId === "20068")!;
  const manual = record.sources.find((source) => source.url === peugeotAudit.officialEvidence.manual.url)!;
  assert.ok(manual);
  assert.equal(manual.verification.status, "verified");
  assert.equal(manual.verification.modelYear, 2025);
  assert.equal(manual.verification.documentCode, "Peugeot-2008-II-2024-06-br");
  assert.equal(peugeotAudit.officialEvidence.manual.coveragePdfPage, 245);
  assert.equal(peugeotAudit.ownerAttestations.mileageFromOfficialManual, true);
  assert.equal(record.usage, "private");
  assert.equal(peugeotAudit.ownerAttestations.usageIsEstablishedNetcarPolicy, true);
  assert.equal(peugeotAudit.catalog.upstreamWarrantyFlagPresent, true);
  assert.equal(peugeotAudit.catalog.indicationSource, "upstream-warranty-flag");
  const others = recordsThrough(peugeotAudit.reviewedAt).filter((entry) => entry !== record);
  assert.equal(others.length, peugeotAudit.preservation.previousRecordCount);
  assert.equal(others.length, 19);
  assert.equal(createHash("sha256").update(JSON.stringify(others)).digest("hex"), peugeotAudit.preservation.previousRecordsSha256);
  assert.equal(createHash("sha256").update(JSON.stringify(automationThrough(peugeotAudit.reviewedAt))).digest("hex"), peugeotAudit.preservation.automationRulesSha256);
  assert.equal(current.automation!.rules.some((rule) => rule.templateRecordId === record.recordId), false);
});

test("Peugeot20068 blocks flag removal, changed live identity, regressed mileage and revoked or unverified approval", () => {
  const vehicle = peugeotAudit.publicVehicle as WarrantyCatalogVehicle;
  const date = peugeotAudit.reviewedAt;
  for (const patch of [
    { diferenciais: [] }, { diferenciais: undefined }, { id: "different-peugeot" },
    { unitKey: undefined }, { unitKey: `vin-sha256:${"f".repeat(64)}` },
    { marca: "OTHER" }, { modelo: "2008 ALLURE T200 TURBO" },
    { motor: "1.6" }, { cambio: "MANUAL" },
    { anoFabricacao: 2024 }, { year: 2024 },
    { km: vehicle.km - 1 }, { km: NaN }, { price: 0 },
  ]) {
    const changed = { ...vehicle, ...patch };
    const decision = reconcileFactoryWarrantyVehicle(changed, current, date);
    assert.notEqual(decision.status, "eligible");
    assert.equal(resolveFactoryWarranty(changed, decision.matrix, date), undefined);
  }
  for (const change of ["revoked", "document-pending", "document-year"] as const) {
    const matrix = structuredClone(current);
    const record = matrix.records.find((entry) => entry.vehicle.vehicleId === "20068")!;
    if (change === "revoked") record.status = "revoked";
    if (change === "document-pending") record.sources[0].verification.status = "pending";
    if (change === "document-year") record.sources[0].verification.modelYear = 2024;
    record.approvedFingerprint = factoryWarrantyReviewFingerprint(record);
    assert.notEqual(reconcileFactoryWarrantyVehicle(vehicle, matrix, date).status, "eligible");
    assert.equal(resolveFactoryWarranty(vehicle, matrix, date), undefined);
  }
});

test("owner-confirmed Renegade20094 has its own five-year stamp and preserves prior decisions", () => {
  const record = current.records.find((entry) => entry.vehicle.vehicleId === "20094")!;
  const vehicle = renegadeAudit.publicVehicle as WarrantyCatalogVehicle;
  assert.deepEqual(record, renegadeAudit.approvedRecord);
  assert.deepEqual(vehicle.diferenciais, []);
  assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, "2026-10-20").status, "eligible");
  assert.equal(resolveFactoryWarranty(vehicle, current, "2026-10-20")?.estimatedEndYear, 2029);
  assert.equal(resolveFactoryWarranty({ ...vehicle, km: 200000 }, current, "2026-10-20")?.estimatedEndYear, 2029);
  assert.equal(resolveFactoryWarranty(vehicle, current, "2029-01-01"), undefined);
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, "2026-10-20"), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, "2026-10-20"), undefined);
  // Later unit approvals are outside the October20 preservation snapshot.
  // Its original record count and complete-content hash remain mandatory.
  const others = recordsThrough(renegadeAudit.reviewedAt).filter((entry) => entry !== record);
  assert.equal(others.length, renegadeAudit.preservation.previousRecordCount);
  assert.equal(createHash("sha256").update(JSON.stringify(others)).digest("hex"), renegadeAudit.preservation.previousRecordsSha256);
  assert.equal(createHash("sha256").update(JSON.stringify(automationThrough(renegadeAudit.reviewedAt))).digest("hex"), renegadeAudit.preservation.automationRulesSha256);
  assert.equal(renegadeAudit.ownerAttestations.referenceVehicleId, "20075");
  assert.equal(renegadeAudit.timing.actualStartDate, null);
  assert.equal(renegadeAudit.timing.confirmedExpiryDate, null);
  assert.equal(current.automation!.rules.some((rule) => rule.templateRecordId === record.recordId), false);
});

test("confirmed Compass displays its five-year general stamp without approving other Jeep units", () => {
  const record = current.records.find((entry) => entry.vehicle.vehicleId === "19866")!;
  const vehicle = compassAudit.publicVehicle as WarrantyCatalogVehicle;
  const date = "2026-10-10";
  assert.deepEqual(record, compassAudit.approvedRecord);
  assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
  assert.equal(record.status, "approved");
  assert.equal(record.usage, "private");
  assert.deepEqual(record.mileage, { kind: "unlimited" });
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, date).status, "eligible");
  assert.equal(resolveFactoryWarranty(vehicle, current, date)?.estimatedEndYear, 2029);
  assert.equal(resolveFactoryWarranty({ ...vehicle, km: 150000 }, current, date)?.estimatedEndYear, 2029);
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, date), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, date), undefined);
  assert.equal(resolveFactoryWarranty(vehicle, current, "2029-01-01"), undefined);
  for (const patch of [
    { price: 0 }, { diferenciais: [] }, { unitKey: undefined },
    { motor: "2.0" }, { year: 2024 }, { km: record.reviewedMileageKm - 1 },
    { id: "different-compass" },
  ]) {
    const changed = { ...vehicle, ...patch };
    const decision = reconcileFactoryWarrantyVehicle(changed, current, date);
    assert.notEqual(decision.status, "eligible");
    assert.equal(resolveFactoryWarranty(changed, decision.matrix, date), undefined);
  }
  assert.equal(current.automation!.rules.some((rule) => rule.templateRecordId === record.recordId), false);
});

test("Compass release preserves all other records and separates owner confirmation from official evidence", () => {
  // Keep the October10 preservation comparison scoped to its original units.
  const others = recordsThrough(compassAudit.reviewedAt).filter((entry) => entry.vehicle.vehicleId !== "19866" &&
    baseline.matrix.records.some((prior) => prior.vehicle.vehicleId === entry.vehicle.vehicleId));
  assert.equal(others.length, compassAudit.preservation.otherRecordCount);
  assert.equal(createHash("sha256").update(JSON.stringify(others)).digest("hex"), compassAudit.preservation.otherRecordsSha256);
  assert.equal(compassAudit.ownerAttestations.publicationAuthorized, true);
  assert.equal(compassAudit.ownerAttestations.usageIsEstablishedNetcarPolicy, true);
  assert.equal(compassAudit.previousRecord.status, "pending");
  assert.equal(compassAudit.timing.actualStartDate, null);
  assert.equal(compassAudit.timing.confirmedExpiryDate, null);
  assert.equal(compassAudit.timing.resaleRestartsTerm, false);
  assert.equal(compassAudit.approvedRecord.sources[0].verification.modelYear, 2025);
});
const migration = read(
  "../../docs/audits/factory-warranty-reconciliation-2026-10-09.json",
) as {
  observedAt: string;
  baselineCommit: string;
  count: number;
  migratedApprovedIds: string[];
  reusableTemplateIds: string[];
  preservedIndividualOnly: string[];
  publicVehicles: WarrantyCatalogVehicle[];
};
const kicksAudit = read(
  "../../docs/audits/factory-warranty-kicks-20019-2026-10-09.json",
) as {
  reviewedAt: string;
  approvedRecord: FactoryWarrantyRecord;
  approvedRule: FactoryWarrantyAutomationRule;
  actualStartDate: null;
  actualExpiryDate: null;
  estimatedEndYear: number;
  title: string;
  footnote: string;
  identityCorrespondence: {
    xml: { unitKey: string; fields: { modelVersion: string } };
    api: { unitKey: string; fields: { modelVersion: string } };
    unitComparison: {
      sameOpaquePlateIdentity: boolean;
      sameVehicleId: boolean;
      termsEqual: Record<string, boolean>;
    };
    officialDocumentEvidence: {
      publicationCode: string;
      officialIndexModelYear: number;
      sha256: string;
    };
  };
};
const monthAudit = read("../../docs/audits/factory-warranty-month-precision-2026-10-09.json") as {
  schemaVersion: number;
  reviewedAt: string;
  previousSourceCommit: string;
  approvedVehicleIds: string[];
  records: Array<{
    vehicleId: string;
    recordId: string;
    approvedPublication: boolean;
    termYears: number;
    mileagePolicy: string;
    usage: string;
    confirmedExpiryMonth: string | null;
    sourceVerified: boolean;
    sourceDocumentCode: string;
    ownerAttestations: unknown;
    limitations: unknown;
  }>;
};
const TODAY = migration.observedAt.slice(0, 10);
const OLD_APPROVED = baseline.matrix.records.filter(
  (record) => record.status === "approved",
);
const EXPECTED_BASIC = [
  "19587",
  "19857",
  "19924",
  "19994",
  "20038",
  "20049",
  "20075",
];
const EXPECTED_POWERTRAIN = ["20029", "20041", "20066"];
const MONTH_RELEASE_IDS = ["19779", "19854", "19898"];
const oldRecord = (id: string) =>
  baseline.matrix.records.find((record) => record.vehicle.vehicleId === id)!;
const currentRecord = (id: string) =>
  current.records.find((record) => record.vehicle.vehicleId === id)!;
const observed = (id: string) => {
  const vehicle = (id === "20176" ? tiggo20176Audit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? decemberWarrantyVehicles.find((entry) => entry.id === id)
    ?? (id === "20194" ? renegade20194Audit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (id === "20165" ? hb20Platinum20165Audit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (id === "20115" ? kwid20115Audit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (id === "20222" ? renegade20222Audit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (id === "20190" ? tiggo7Pro20190Audit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (id === "20210" ? fastback20210Audit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (id === "20162" ? kicks20162Audit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (id === "20155" ? creta20155Audit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (id === "20149" ? havalPhevAudit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (id === "20153" ? c3XtrAudit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (id === "20138" ? tracker20138Audit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (id === "20137" ? fastback20137Audit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (id === "20119" ? peugeot208Audit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (id === "20113" ? tracker20113Audit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (novemberUnitsAudit.publicVehicles as WarrantyCatalogVehicle[]).find((entry) => entry.id === id)
    ?? migration.publicVehicles.find((entry) => entry.id === id)
    ?? (newUnitsAudit.publicVehicles as WarrantyCatalogVehicle[]).find((entry) => entry.id === id)
    ?? (id === "20094" ? renegadeAudit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (id === "20068" ? peugeotAudit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (id === "20086" ? kicks20086Audit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (id === "20082" ? tiggo5xProAudit.publicVehicle as WarrantyCatalogVehicle : undefined)
    ?? (id === "20100" ? tiggo7CurrentAudit.publicVehicle as WarrantyCatalogVehicle : undefined);
  assert.ok(vehicle, `Current public snapshot missing vehicle ${id}`);
  return vehicle;
};
const keyFor = (id: string) =>
  `vin-sha256:${createHash("sha256").update(id).digest("hex")}`;
const anyCoverage = (vehicle: WarrantyCatalogVehicle, matrix = current) =>
  resolveFactoryWarranty(vehicle, matrix, TODAY) ||
  resolveFactoryPowertrainWarranty(vehicle, matrix, TODAY) ||
  resolveFactoryTractionBatteryWarranty(vehicle, matrix, TODAY);

function beforeBinding(record: FactoryWarrantyRecord): FactoryWarrantyRecord {
  const restored = structuredClone(record);
  delete restored.unitBinding;
  // Pending snapshots are intentionally not reapproved during the migration.
  if (restored.status === "approved") {
    restored.approvedFingerprint = factoryWarrantyReviewFingerprint(restored);
    for (const coverage of restored.supplementalCoverages || []) {
      coverage.approvedFingerprint = factoryTractionBatteryReviewFingerprint(
        restored,
        coverage,
      );
    }
  }
  return restored;
}

test("migration baseline is the immutable release captured from c76f883", () => {
  assert.equal(
    baseline.capturedFromCommit,
    "c76f883afcb84e86d704e1c047208b0679178529",
  );
  assert.equal(migration.baselineCommit, baseline.capturedFromCommit);
  assert.equal(
    createHash("sha256").update(JSON.stringify(baseline.matrix)).digest("hex"),
    "154bdd1d66b0bf0af3bbaa4f5a543a295ecd57b40daba4e77b8d0e17231d4fdc",
  );
  assert.equal(baseline.matrix.records.length, 16);
  assert.equal(OLD_APPROVED.length, 10);
});

for (const prior of baseline.matrix.records.filter(
  (record) => !["20019", "19866"].includes(record.vehicle.vehicleId) && !MONTH_RELEASE_IDS.includes(record.vehicle.vehicleId),
)) {
  const id = prior.vehicle.vehicleId;
  test(`migration preserves every prior coverage, source, condition and decision for ${id}`, () => {
    const active = id === "20018" ? novemberUnitsAudit.previousRecord as FactoryWarrantyRecord : currentRecord(id);
    assert.ok(active);
    assert.deepEqual(beforeBinding(active), prior);
    if (active.status === "approved")
      assert.equal(
        active.approvedFingerprint,
        factoryWarrantyReviewFingerprint(active),
      );
  });
}

test("the current registry requires opaque stable identity on every approved unit", () => {
  assert.equal(current.schemaVersion, 2);
  assert.equal(current.enabled, true);
  assert.equal(current.requireUnitBinding, true);
  assert.equal(
    new Set(current.records.map((record) => record.vehicle.vehicleId)).size,
    current.records.length,
  );
  for (const record of current.records.filter(
    (entry) => entry.status === "approved",
  )) {
    const source = observed(record.vehicle.vehicleId);
    assert.match(
      record.unitBinding?.unitKey || "",
      /^(?:vin|plate)-sha256:[a-f0-9]{64}$/,
    );
    assert.equal(record.unitBinding?.unitKey, source.unitKey);
    assert.equal(record.unitBinding?.engine, source.motor);
    assert.equal(record.unitBinding?.transmission, source.cambio);
    assert.equal(
      record.approvedFingerprint,
      factoryWarrantyReviewFingerprint(record),
    );
  }
  assert.deepEqual(
    [...migration.migratedApprovedIds].sort(),
    OLD_APPROVED.map((record) => record.vehicle.vehicleId).sort(),
  );
});

test("all ten previously approved public units retain their exact scopes and estimates", () => {
  const general: string[] = [];
  const powertrain: string[] = [];
  const battery: string[] = [];
  for (const prior of OLD_APPROVED) {
    const id = prior.vehicle.vehicleId;
    const vehicle = observed(id);
    const expectedYear = prior.vehicle.manufactureYear + prior.termYears;
    const basic = resolveFactoryWarranty(vehicle, current, TODAY);
    const motor = resolveFactoryPowertrainWarranty(vehicle, current, TODAY);
    const traction = resolveFactoryTractionBatteryWarranty(
      vehicle,
      current,
      TODAY,
    );
    assert.equal(
      reconcileFactoryWarrantyVehicle(vehicle, current, TODAY).status,
      "eligible",
      id,
    );
    if (basic) {
      general.push(id);
      assert.equal(basic.estimatedEndYear, expectedYear);
    }
    if (motor) {
      powertrain.push(id);
      assert.equal(motor.estimatedEndYear, expectedYear);
    }
    if (traction) {
      battery.push(id);
      assert.equal(traction.estimatedEndYear, 2032);
    }
    assert.equal(!!basic, prior.scope === "basic-vehicle", id);
    assert.equal(!!motor, prior.scope === "powertrain", id);
  }
  assert.deepEqual(general.sort(), EXPECTED_BASIC);
  assert.deepEqual(powertrain.sort(), EXPECTED_POWERTRAIN);
  assert.deepEqual(battery, ["19924"]);
  const byd = currentRecord("19924");
  assert.equal(
    byd.supplementalCoverages![0].approvedFingerprint,
    factoryTractionBatteryReviewFingerprint(byd, byd.supplementalCoverages![0]),
  );
});

for (const prior of OLD_APPROVED) {
  const id = prior.vehicle.vehicleId;
  test(`the migrated ${id} cannot reuse any stamp after its unit key, engine or ID changes`, () => {
    const source = observed(id);
    for (const patch of [
      { unitKey: keyFor(`different-unit-${id}`) },
      { unitKey: undefined },
      { motor: "different-engine" },
      { cambio: "different-transmission" },
      { id: `different-id-${id}` },
      { anoFabricacao: source.anoFabricacao! - 1 },
      { year: source.year - 1 },
      { diferenciais: [] },
      { km: prior.reviewedMileageKm - 1 },
    ])
      assert.equal(
        anyCoverage({ ...source, ...patch }),
        undefined,
        JSON.stringify(patch),
      );
    const counterfeit = { ...source, unitKey: keyFor(`recycled-id-${id}`) };
    assert.equal(
      reconcileFactoryWarrantyVehicle(counterfeit, current, TODAY).status,
      "blocked",
    );
  });
}

test("the public migration snapshot keeps full inventory without raw administrative identifiers", () => {
  assert.equal(migration.publicVehicles.length, migration.count);
  assert.equal(
    new Set(migration.publicVehicles.map((vehicle) => vehicle.id)).size,
    migration.count,
  );
  assert.ok(migration.publicVehicles.some((vehicle) => vehicle.price === 0));
  const allowed = new Set([
    "id",
    "marca",
    "modelo",
    "motor",
    "cambio",
    "year",
    "anoFabricacao",
    "km",
    "price",
    "unitKey",
    "observedAt",
    "diferenciais",
  ]);
  for (const vehicle of migration.publicVehicles) {
    assert.ok(Object.keys(vehicle).every((name) => allowed.has(name)));
    if (vehicle.unitKey)
      assert.match(vehicle.unitKey, /^(?:vin|plate)-sha256:[a-f0-9]{64}$/);
  }
});

test("only the reviewed exact reusable variants are enabled by the current migration", () => {
  assert.equal(current.automation?.schemaVersion, 1);
  assert.deepEqual(migration.reusableTemplateIds.slice().sort(), [
    "19587",
    "19857",
    "19994",
    "20038",
  ]);
  for (const id of migration.reusableTemplateIds) {
    const template = currentRecord(id);
    const rule = current.automation!.rules.find(
      (entry) => entry.templateRecordId === template.recordId,
    );
    assert.ok(rule, id);
    assert.equal(rule.status, "approved");
    assert.equal(rule.allowNewUnits, true);
    assert.equal(
      rule.approvedFingerprint,
      factoryWarrantyRuleFingerprint(rule, current),
    );
    assert.equal(template.usage, "unknown");
    assert.ok(template.commonPolicy);
    const source = observed(id);
    const newcomer = {
      ...source,
      id: `new-${id}`,
      unitKey: keyFor(`new-${id}`),
      km: 1000,
    };
    const applied = reconcileFactoryWarrantyVehicle(newcomer, current, TODAY);
    assert.equal(applied.status, "eligible", id);
    assert.equal(applied.ruleId, rule.ruleId);
    assert.equal(
      resolveFactoryWarranty(newcomer, applied.matrix, TODAY)?.estimatedEndYear,
      oldRecord(id).vehicle.manufactureYear + oldRecord(id).termYears,
    );
    for (const patch of [
      { motor: "other-engine" },
      { year: source.year + 1 },
      { modelo: "Similar model" },
    ])
      assert.equal(
        reconcileFactoryWarrantyVehicle(
          { ...newcomer, ...patch },
          current,
          TODAY,
        ).status,
        "pending",
      );
  }
});

test("Tracker conditions, private attestations and scoped coverages never apply to another unit", () => {
  assert.deepEqual(migration.preservedIndividualOnly.slice().sort(), [
    "19924",
    "20029",
    "20041",
    "20049",
    "20066",
    "20075",
  ]);
  for (const id of migration.preservedIndividualOnly.filter((id) => !["19924", "20029", "20041", "20066"].includes(id))) {
    const record = currentRecord(id);
    assert.equal(
      current.automation!.rules.some(
        (rule) => rule.templateRecordId === record.recordId,
      ),
      false,
      id,
    );
    const newcomer = {
      ...observed(id),
      id: `new-${id}`,
      unitKey: keyFor(`new-${id}`),
    };
    const result = reconcileFactoryWarrantyVehicle(newcomer, current, TODAY);
    assert.equal(result.status, "pending", id);
    assert.equal(result.reason, "no-approved-compatible-rule", id);
    assert.equal(anyCoverage(newcomer, result.matrix), undefined);
  }
});

test("Kicks 20019 has a separate audited approval while its original pending decision remains immutable", () => {
  const prior = oldRecord("20019");
  assert.equal(prior.status, "pending");
  assert.equal(prior.vehicle.modelVersion, "KICKS ADVANCE");
  assert.equal(prior.reviewedMileageKm, 0);
  assert.equal(prior.sources[0].verification.status, "pending");
  const approved = currentRecord("20019");
  assert.deepEqual(approved, kicksAudit.approvedRecord);
  assert.equal(approved.status, "approved");
  assert.equal(approved.reviewedAt, "2026-10-09");
  assert.equal(approved.vehicle.modelVersion, "KICKS ADVANCE TURBO");
  assert.equal(approved.reviewedMileageKm, 5100);
  assert.equal(approved.usage, "unknown");
  assert.equal(approved.scope, "basic-vehicle");
  assert.deepEqual(approved.mileage, { kind: "limited", limitKm: 100000 });
  assert.equal(
    approved.approvedFingerprint,
    factoryWarrantyReviewFingerprint(approved),
  );
  assert.equal(
    recordsThrough(tiggo7CurrentAudit.reviewedAt).filter((record) => record.status === "approved" &&
      baseline.matrix.records.some((prior) => prior.vehicle.vehicleId === record.vehicle.vehicleId)).length,
    15,
  );
  assert.equal(OLD_APPROVED.length, 10);
});

test("later reviews resolve current pending units while preserving the original Nivus pending decision", () => {
  assert.equal(novemberUnitsAudit.previousRecord.status, "pending");
  assert.equal(novemberUnitsAudit.previousRecord.vehicle.vehicleId, "20018");
  assert.deepEqual(
    current.records.filter((record) => record.status === "pending").map((record) => record.vehicle.vehicleId).sort(),
    [],
  );
  for (const id of MONTH_RELEASE_IDS) {
    assert.equal(oldRecord(id).status, "pending", id);
    const record = currentRecord(id);
    assert.equal(record.status, "approved", id);
    assert.equal(record.scope, "basic-vehicle", id);
    assert.equal(record.termYears, 3, id);
    assert.equal(record.usage, "private", id);
    assert.deepEqual(record.mileage, { kind: "unlimited" }, id);
    assert.ok(record.sources.every((source) => source.verification.status === "verified" && source.verification.modelYear === 2024), id);
    assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record), id);
    assert.equal(current.automation!.rules.some((rule) => rule.templateRecordId === record.recordId), id === "19854", id);
  }
});

test("the three approvals persist the reviewed source, owner response and explicit publication authority", () => {
  assert.equal(monthAudit.schemaVersion, 1);
  assert.equal(monthAudit.reviewedAt, TODAY);
  assert.equal(monthAudit.previousSourceCommit, "45829134b5a57f8d3ff2d92a2a8bf34b0f748bd9");
  assert.deepEqual(monthAudit.approvedVehicleIds.slice().sort(), MONTH_RELEASE_IDS);
  assert.ok(JSON.stringify(monthAudit).includes("Sentinel_cbf0958dc5a881918c1819f25eee503f"));
  for (const id of MONTH_RELEASE_IDS) {
    const evidence = monthAudit.records.find((entry) => entry.vehicleId === id);
    assert.ok(evidence, id);
    const record = currentRecord(id);
    assert.equal(evidence.recordId, record.recordId);
    assert.equal(evidence.approvedPublication, true);
    assert.equal(evidence.sourceVerified, true);
    assert.equal(evidence.termYears, record.termYears);
    assert.equal(evidence.usage, record.usage);
    assert.equal(evidence.mileagePolicy, record.mileage.kind);
    assert.equal(evidence.confirmedExpiryMonth, record.confirmedExpiryMonth ?? null);
    assert.ok(record.sources.some((source) => source.verification.documentCode === evidence.sourceDocumentCode));
    assert.ok(evidence.ownerAttestations);
    if (id !== "19854") {
      const reply = JSON.stringify(evidence.ownerAttestations);
      assert.ok(reply.includes("Sentinel_c2d59486cd688191989f0b0db96214cf"));
      assert.ok(reply.includes("Sentinel_e284e59840c48191b58769ca4ee169b9"));
    }
  }
});

for (const [id, year] of [["19779", 2026], ["19898", 2026], ["19854", 2027]] as const) {
  test(`approved unit ${id} resolves its authorized year without invented original dates`, () => {
    const record = currentRecord(id);
    const vehicle = observed(id);
    assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, TODAY).status, "eligible");
    assert.equal(resolveFactoryWarranty(vehicle, current, TODAY)?.estimatedEndYear, year);
    assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, TODAY), undefined);
    assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, TODAY), undefined);
    assert.equal(record.confirmedExpiryDate, undefined);
    assert.equal(Object.hasOwn(record, "actualStartDate"), false);
    if (year === 2026) {
      assert.equal(record.confirmedExpiryMonth, "2026-12");
      assert.equal(resolveFactoryWarranty(vehicle, current, "2026-11-30")?.estimatedEndYear, 2026);
      assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, "2026-12-01").reason, "confirmed-expiry-day-required");
      assert.equal(resolveFactoryWarranty(vehicle, current, "2026-12-01"), undefined);
      assert.equal(resolveFactoryWarranty(vehicle, current, "2027-01-01"), undefined);
    } else {
      assert.equal(record.confirmedExpiryMonth, undefined);
      assert.equal(resolveFactoryWarranty(vehicle, current, "2027-01-01"), undefined);
    }
    for (const patch of [
      { unitKey: keyFor(`other-${id}`) }, { unitKey: undefined },
      { motor: "other-engine" }, { cambio: "MANUAL" },
      { modelo: "Different model" }, { year: 2025 }, { anoFabricacao: undefined },
      { diferenciais: [] }, { km: record.reviewedMileageKm - 1 }, { km: NaN }, { price: 0 },
    ]) assert.equal(anyCoverage({ ...vehicle, ...patch }), undefined, `${id} ${JSON.stringify(patch)}`);
  });
}

test("Kicks 20019 approval binds the verified exact XML/API unit correspondence and Brazilian MY2026 manual", () => {
  const reviewed = kicksAudit.identityCorrespondence;
  const record = currentRecord("20019");
  assert.equal(reviewed.xml.fields.modelVersion, "KICKS ADVANCE");
  assert.equal(reviewed.api.fields.modelVersion, "KICKS ADVANCE TURBO");
  assert.equal(reviewed.xml.unitKey, reviewed.api.unitKey);
  assert.equal(record.unitBinding?.unitKey, reviewed.api.unitKey);
  assert.equal(record.unitBinding?.engine, "1.0");
  assert.equal(record.unitBinding?.transmission, "AUTOMATICO");
  assert.equal(reviewed.unitComparison.sameOpaquePlateIdentity, true);
  assert.equal(reviewed.unitComparison.sameVehicleId, true);
  assert.ok(Object.values(reviewed.unitComparison.termsEqual).every(Boolean));
  assert.equal(
    reviewed.officialDocumentEvidence.publicationCode,
    "MPPT-P13C00",
  );
  assert.equal(reviewed.officialDocumentEvidence.officialIndexModelYear, 2026);
  assert.match(reviewed.officialDocumentEvidence.sha256, /^[a-f0-9]{64}$/);
  assert.equal(record.sources[0].verification.status, "verified");
  assert.equal(record.sources[0].verification.documentCode, "MPPT-P13C00");
  assert.equal(
    record.sources[0].verification.reviewedAt,
    kicksAudit.reviewedAt,
  );
  assert.equal(record.commonPolicy?.kind, "documented-regime-intersection");
  assert.deepEqual(
    record.commonPolicy?.branches.map((branch) => branch.category).sort(),
    ["cnpj", "cpf"],
  );
});

test("real Kicks 20019 displays only general warranty estimated until 2028 without inventing dates", () => {
  const vehicle = observed("20019");
  const record = currentRecord("20019");
  assert.equal(vehicle.km, 5100);
  const decision = reconcileFactoryWarrantyVehicle(vehicle, current, TODAY);
  assert.equal(decision.status, "eligible");
  assert.equal(decision.ruleId, `unit:${record.recordId}`);
  assert.equal(
    resolveFactoryWarranty(vehicle, decision.matrix, TODAY)?.estimatedEndYear,
    2028,
  );
  assert.equal(
    resolveFactoryPowertrainWarranty(vehicle, decision.matrix, TODAY),
    undefined,
  );
  assert.equal(
    resolveFactoryTractionBatteryWarranty(vehicle, decision.matrix, TODAY),
    undefined,
  );
  assert.equal(record.confirmedExpiryDate, undefined);
  assert.equal(Object.hasOwn(record, "actualStartDate"), false);
  assert.equal(kicksAudit.actualStartDate, null);
  assert.equal(kicksAudit.actualExpiryDate, null);
  assert.equal(kicksAudit.estimatedEndYear, 2028);
  assert.equal(kicksAudit.title, "GARANTIA DE FÁBRICA ATÉ 2028*");
  assert.equal(
    kicksAudit.footnote,
    "*Estimativa pela fabricação e documentação oficial da montadora. Validade, cobertura e km conforme manual do modelo/ano.",
  );
  assert.equal(
    resolveFactoryWarranty(vehicle, current, "2028-01-01"),
    undefined,
  );
});

for (const [condition, patch] of [
  ["engine1.6", { motor: "1.6" }],
  ["MY2025", { year: 2025 }],
  ["missing-stable-key", { unitKey: undefined }],
  ["recycled-id", { unitKey: keyFor("another-kicks") }],
  ["removed-flag", { diferenciais: [] }],
  ["km-limit", { km: 100000 }],
  ["km-over-limit", { km: 100001 }],
  ["km-regression", { km: 5099 }],
] as Array<[string, Partial<WarrantyCatalogVehicle>]>) {
  test(`real Kicks 20019 blocks ${condition} before display`, () => {
    const changed = { ...observed("20019"), ...patch };
    assert.equal(anyCoverage(changed), undefined);
    const result = reconcileFactoryWarrantyVehicle(changed, current, TODAY);
    assert.equal(result.status, "blocked");
    assert.equal(anyCoverage(changed, result.matrix), undefined);
  });
}

test("the fifth exact Kicks rule approves a new matching unit but never a Nissan family or XML alias", () => {
  const rule = current.automation!.rules.find(
    (entry) => entry.ruleId === "nissan-kicks-advance-my2026-hr10ddt-basic",
  );
  assert.ok(rule);
  assert.deepEqual(rule, kicksAudit.approvedRule);
  assert.equal(current.automation!.rules.filter((rule) => !rule.privateUsePolicy).length, 5);
  assert.equal(
    rule.approvedFingerprint,
    factoryWarrantyRuleFingerprint(rule, current),
  );
  assert.deepEqual(rule.match, {
    brand: "NISSAN",
    modelVersion: "KICKS ADVANCE TURBO",
    engine: "1.0",
    transmission: "AUTOMATICO",
    manufactureYear: 2025,
    modelYear: 2026,
  });
  const newcomer = {
    ...observed("20019"),
    id: "new-kicks-advance",
    unitKey: keyFor("new-kicks-advance"),
    km: 1234,
  };
  const result = reconcileFactoryWarrantyVehicle(newcomer, current, TODAY);
  assert.equal(result.status, "eligible");
  assert.equal(result.ruleId, rule.ruleId);
  assert.equal(
    resolveFactoryWarranty(newcomer, result.matrix, TODAY)?.estimatedEndYear,
    2028,
  );
  for (const patch of [
    { modelo: "KICKS ADVANCE" },
    { modelo: "KICKS PLAY" },
    { modelo: "KICKS EXCLUSIVE" },
    { motor: "1.6" },
    { year: 2025 },
    { anoFabricacao: 2024 },
    { cambio: "MANUAL" },
  ])
    assert.equal(
      reconcileFactoryWarrantyVehicle({ ...newcomer, ...patch }, current, TODAY)
        .status,
      "pending",
    );
  const sameKnownKey = { ...newcomer, unitKey: observed("20019").unitKey };
  assert.equal(
    reconcileFactoryWarrantyVehicle(sameKnownKey, current, TODAY).reason,
    "unit-id-changed",
  );
});

const NEW_UNIT_IDS = ["20067", "20084"];
test("Song Plus and Tiggo 5X review preserves the sixteen previous decisions and automatic rules", () => {
  const others = recordsThrough(newUnitsAudit.reviewedAt).filter((record) => newUnitsAudit.preservation.otherRecordIds.includes(record.vehicle.vehicleId));
  assert.equal(others.length, newUnitsAudit.preservation.otherRecordCount);
  assert.deepEqual(others.map((r) => r.vehicle.vehicleId), newUnitsAudit.preservation.otherRecordIds);
  assert.equal(createHash("sha256").update(JSON.stringify(others)).digest("hex"), newUnitsAudit.preservation.otherRecordsSha256);
  for (const id of NEW_UNIT_IDS) {
    assert.deepEqual(currentRecord(id), newUnitsAudit.records.find((r: FactoryWarrantyRecord) => r.vehicle.vehicleId === id));
    assert.equal(current.automation!.rules.some((rule) => rule.templateRecordId === currentRecord(id).recordId), false);
  }
  assert.equal(newUnitsAudit.publication.executed, false);
});

test("Song Plus has distinct general and Blade coverage without a powertrain claim or invented expiry", () => {
  const vehicle = observed("20067");
  const record = currentRecord("20067");
  const date = newUnitsAudit.reviewedAt;
  assert.equal(record.usage, "private");
  assert.deepEqual(record.mileage, { kind: "unlimited" });
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, date).status, "eligible");
  assert.equal(resolveFactoryWarranty(vehicle, current, date)?.estimatedEndYear, 2029);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, date)?.estimatedEndYear, 2031);
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, date), undefined);
  assert.equal(resolveFactoryWarranty({ ...vehicle, km: 250000 }, current, date)?.estimatedEndYear, 2029);
  assert.equal(resolveFactoryTractionBatteryWarranty({ ...vehicle, km: 250000 }, current, date)?.estimatedEndYear, 2031);
  assert.equal(record.confirmedExpiryDate, undefined);
  assert.equal(record.confirmedExpiryMonth, undefined);
  assert.equal(resolveFactoryWarranty(vehicle, current, "2029-01-01"), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, "2029-01-01")?.estimatedEndYear, 2031);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, "2031-01-01"), undefined);
  assert.equal(record.supplementalCoverages![0].approvedFingerprint, factoryTractionBatteryReviewFingerprint(record, record.supplementalCoverages![0]));
  // The current manual is evidence for the terms; the owner confirms applicability to this unit.
  assert.match(record.sources[0].locator, /responsável/);
  assert.match(record.sources[0].locator, /não declara retroatividade/);
});

test("Tiggo 5X shows only reviewed motor and transmission coverage with correctly attributed evidence", () => {
  const vehicle = observed("20084");
  const record = currentRecord("20084");
  assert.equal(record.status, "approved");
  assert.equal(record.scope, "powertrain");
  assert.equal(record.termYears, 5);
  assert.deepEqual(record.mileage, { kind: "unlimited" });
  assert.equal(record.usage, "private");
  assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, newUnitsAudit.reviewedAt).status, "eligible");
  const powertrain = resolveFactoryPowertrainWarranty(vehicle, current, newUnitsAudit.reviewedAt);
  assert.equal(powertrain?.estimatedEndYear, 2028);
  assert.equal(powertrain?.sourceLabel, "Resposta da CAOA Chery");
  assert.equal(resolveFactoryPowertrainWarranty({ ...vehicle, km: 250000 }, current, newUnitsAudit.reviewedAt)?.estimatedEndYear, 2028);
  assert.equal(resolveFactoryWarranty(vehicle, current, newUnitsAudit.reviewedAt), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, newUnitsAudit.reviewedAt), undefined);
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, "2028-01-01"), undefined);
  assert.deepEqual(newUnitsAudit.ownerAttestations.tiggo5x.mileage, { kind: "unlimited" });
  // Removing the attested km condition closes the gate, even with a fresh fingerprint.
  const fixture = structuredClone(current);
  const uncertain = fixture.records.find((r) => r.vehicle.vehicleId === "20084")!;
  uncertain.mileage = { kind: "unknown" };
  uncertain.approvedFingerprint = factoryWarrantyReviewFingerprint(uncertain);
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, fixture, newUnitsAudit.reviewedAt), undefined);
});

for (const id of NEW_UNIT_IDS) {
  test(`reviewed new unit ${id} cannot lend coverage after identity, flag or availability changes`, () => {
    const source = observed(id);
    for (const changes of [{ id: `another-${id}` }, { unitKey: keyFor(`other-${id}`) }, { motor: "other-engine" },
      { year: 2025 }, { diferenciais: [] }, { price: 0 }, { km: source.km - 1 }]) {
      const vehicle = { ...source, ...changes };
      const result = reconcileFactoryWarrantyVehicle(vehicle, current, newUnitsAudit.reviewedAt);
      assert.notEqual(result.status, "eligible");
      for (const resolver of [resolveFactoryWarranty, resolveFactoryPowertrainWarranty, resolveFactoryTractionBatteryWarranty])
        assert.equal(resolver(vehicle, result.matrix, newUnitsAudit.reviewedAt), undefined);
    }
  });
}

const automationReview = read("../../docs/audits/factory-warranty-automation-2026-10-15.json");
test("private-stock automation adds only the four documentary matches and preserves previous rules", () => {
  const rules = automationThrough(automationReview.reviewedAt).rules;
  const previous = rules.filter((rule) => automationReview.preservation.existingRuleIds.includes(rule.ruleId));
  assert.equal(rules.length, 9);
  assert.equal(previous.length, 5);
  assert.equal(createHash("sha256").update(JSON.stringify(previous)).digest("hex"), automationReview.preservation.existingRulesSha256);
  for (const id of automationReview.templateVehicleIds as string[]) {
    const template = currentRecord(id);
    const rule = rules.find((r) => r.templateRecordId === template.recordId)!;
    assert.ok(rule, id);
    assert.deepEqual(rule.privateUsePolicy, automationReview.privateUsePolicy);
    assert.equal(rule.approvedFingerprint, factoryWarrantyRuleFingerprint(rule, current));
    const source = { ...observed(id), id: `new-private-${id}`, unitKey: keyFor(`new-private-${id}`), km: 1000 };
    const result = reconcileFactoryWarrantyVehicle(source, current, "2026-10-15");
    assert.equal(result.status, "eligible", id);
    assert.equal(!!resolveFactoryWarranty(source, result.matrix, "2026-10-15"), template.scope === "basic-vehicle");
    assert.equal(!!resolveFactoryPowertrainWarranty(source, result.matrix, "2026-10-15"), template.scope === "powertrain");
    assert.equal(!!resolveFactoryTractionBatteryWarranty(source, result.matrix, "2026-10-15"), id === "19924");
  }
  for (const item of automationReview.excludedIndividualTemplates as Array<{ id: string }>)
    assert.equal(rules.some((rule) => rule.templateRecordId === currentRecord(item.id).recordId), false, item.id);
});

test("Tiggo5X Pro20082 has only five-year engine and transmission coverage estimated to 2027", () => {
  const vehicle = observed("20082");
  const record = currentRecord("20082");
  const date = tiggo5xProAudit.reviewedAt;
  assert.deepEqual(record, tiggo5xProAudit.approvedRecord);
  assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
  assert.equal(record.vehicle.manufactureYear, 2022);
  assert.equal(record.vehicle.modelYear, 2023);
  assert.equal(record.scope, "powertrain");
  assert.equal(record.termYears, 5);
  assert.deepEqual(record.mileage, { kind: "unlimited" });
  assert.equal(record.powertrainReview?.coverageSubtype, "engine-and-transmission");
  assert.equal(record.powertrainReview?.displayLabel, "Motor e câmbio");
  assert.equal(record.usage, "private");
  assert.equal(record.catalogConfirmation, undefined);
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, date).status, "eligible");
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, date)?.estimatedEndYear, 2027);
  assert.equal(resolveFactoryPowertrainWarranty({ ...vehicle, km: 250000 }, current, date)?.estimatedEndYear, 2027);
  assert.equal(resolveFactoryWarranty(vehicle, current, date), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, date), undefined);
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, "2027-01-01").reason, "confirmed-expiry-required");
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, "2027-01-01"), undefined);
  assert.equal(record.confirmedExpiryDate, undefined);
  assert.equal(record.confirmedExpiryMonth, undefined);
  assert.equal(tiggo5xProAudit.timing.firstDeliveryDate, null);
  assert.equal(tiggo5xProAudit.timing.actualWarrantyEndDate, null);
  assert.equal(tiggo5xProAudit.coverageConclusion.resaleRestartsTerm, false);
});

test("Tiggo5X Pro20082 fails closed on changed unit facts, revoked approval and unverified documentary terms", () => {
  const vehicle = observed("20082");
  const date = tiggo5xProAudit.reviewedAt;
  for (const patch of [
    { diferenciais: [] }, { diferenciais: undefined }, { price: 0 },
    { unitKey: undefined }, { unitKey: keyFor("different-tiggo5x-pro") },
    { marca: "OTHER" }, { modelo: "TIGGO 5X SPORT TURBO" },
    { motor: "1.6" }, { cambio: "MANUAL" },
    { anoFabricacao: 2023 }, { year: 2024 },
    { km: vehicle.km - 1 }, { km: NaN }, { km: -1 },
  ]) {
    const changed = { ...vehicle, ...patch };
    const decision = reconcileFactoryWarrantyVehicle(changed, current, date);
    assert.notEqual(decision.status, "eligible", JSON.stringify(patch));
    for (const resolver of [resolveFactoryWarranty, resolveFactoryPowertrainWarranty, resolveFactoryTractionBatteryWarranty])
      assert.equal(resolver(changed, decision.matrix, date), undefined);
  }
  for (const change of ["revoked", "document-pending", "document-year", "mileage-unknown"] as const) {
    const matrix = structuredClone(current);
    const record = matrix.records.find((entry) => entry.vehicle.vehicleId === "20082")!;
    if (change === "revoked") record.status = "revoked";
    if (change === "document-pending") record.sources[0].verification.status = "pending";
    if (change === "document-year") record.sources[0].verification.modelYear = 2024;
    if (change === "mileage-unknown") record.mileage = { kind: "unknown" };
    record.approvedFingerprint = factoryWarrantyReviewFingerprint(record);
    assert.notEqual(reconcileFactoryWarrantyVehicle(vehicle, matrix, date).status, "eligible", change);
    assert.equal(resolveFactoryPowertrainWarranty(vehicle, matrix, date), undefined);
  }
});

test("Tiggo5X Pro exact rule reuses documentary terms for a new bound unit without borrowing its mileage or changing scopes", () => {
  const record = currentRecord("20082");
  const rule = current.automation!.rules.find((entry) => entry.ruleId === "documented-20082-private-exact-variant")!;
  assert.deepEqual(rule, tiggo5xProAudit.approvedRule);
  assert.equal(rule.version, "2026-10-28.1");
  assert.equal(rule.templateRecordId, record.recordId);
  assert.equal(rule.approvedFingerprint, factoryWarrantyRuleFingerprint(rule, current));
  assert.deepEqual(rule.match, {
    brand: "CHERY", modelVersion: "TIGGO 5X PRO TURBO", engine: "1.5",
    transmission: "AUTOMATICO", manufactureYear: 2022, modelYear: 2023,
  });
  assert.equal(rule.privateUsePolicy?.attestationId, "netcar-private-stock-20261010");
  const newcomer = { ...observed("20082"), id: "new-tiggo5x-pro", unitKey: keyFor("new-tiggo5x-pro"), km: 1000 };
  const date = tiggo5xProAudit.reviewedAt;
  const decision = reconcileFactoryWarrantyVehicle(newcomer, current, date);
  assert.equal(decision.status, "eligible");
  assert.equal(decision.reason, "approved-exact-rule-applied");
  assert.equal(decision.ruleId, rule.ruleId);
  const derived = decision.matrix.records.find((entry) => entry.vehicle.vehicleId === newcomer.id)!;
  assert.equal(derived.unitBinding?.unitKey, newcomer.unitKey);
  assert.equal(derived.reviewedMileageKm, 1000);
  assert.deepEqual(derived.sources, record.sources);
  assert.equal(derived.confirmedExpiryDate, undefined);
  assert.equal(derived.confirmedExpiryMonth, undefined);
  assert.equal(resolveFactoryPowertrainWarranty(newcomer, decision.matrix, date)?.estimatedEndYear, 2027);
  assert.equal(resolveFactoryWarranty(newcomer, decision.matrix, date), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(newcomer, decision.matrix, date), undefined);
  assert.notEqual(reconcileFactoryWarrantyVehicle(newcomer, current, "2027-01-01").status, "eligible");
  assert.equal(reconcileFactoryWarrantyVehicle({ ...newcomer, unitKey: record.unitBinding!.unitKey }, current, date).reason, "unit-id-changed");
  for (const patch of [
    { anoFabricacao: 2023 }, { year: 2024 }, { motor: "1.6" }, { cambio: "MANUAL" },
    { modelo: "TIGGO 5X SPORT TURBO" }, { modelo: "TIGGO 5X PRO HYBRID" },
    { diferenciais: [] }, { price: 0 }, { unitKey: undefined }, { km: NaN }, { km: -1 },
  ]) assert.notEqual(reconcileFactoryWarrantyVehicle({ ...newcomer, ...patch }, current, date).status, "eligible", JSON.stringify(patch));
});

test("Tiggo5X Pro documentary approval preserves the previous twenty-one records and nine rules", () => {
  const record = currentRecord("20082");
  const previousRecords = recordsThrough(tiggo5xProAudit.reviewedAt).filter((entry) => entry !== record);
  assert.equal(previousRecords.length, 21);
  assert.equal(previousRecords.length, tiggo5xProAudit.preservation.previousRecordCount);
  assert.equal(createHash("sha256").update(JSON.stringify(previousRecords)).digest("hex"), tiggo5xProAudit.preservation.previousRecordsSha256);
  const previousRules = current.automation!.rules.filter((rule) => tiggo5xProAudit.preservation.previousRuleIds.includes(rule.ruleId));
  assert.equal(previousRules.length, 9);
  assert.deepEqual(previousRules.map((rule) => rule.ruleId), tiggo5xProAudit.preservation.previousRuleIds);
  assert.equal(createHash("sha256").update(JSON.stringify({ ...current.automation!, rules: previousRules })).digest("hex"), tiggo5xProAudit.preservation.automationRulesSha256);
  assert.ok(record.sources.every((source) => source.verification.status === "verified" && source.verification.modelYear === 2023));
  assert.ok(record.sources.some((source) => source.verification.documentCode === "B09999T5300"));
  assert.equal(tiggo5xProAudit.coverageConclusion.generalCoverageNotExtendedToFiveYears, true);
  assert.equal(tiggo5xProAudit.coverageConclusion.batteryCoverageNotApplied, true);
  assert.equal(tiggo5xProAudit.preservation.noCoverageTransferredFromSport20084, true);
  assert.equal(tiggo5xProAudit.preservation.noCompassMileageAttestationReused, true);
});

test("Tiggo7 20100 uses only its owner's current-coverage confirmation and preserves the documented 20109 rule", () => {
  const vehicle = tiggo7CurrentAudit.publicVehicle as WarrantyCatalogVehicle;
  const record = currentRecord("20100");
  const today = tiggo7CurrentAudit.reviewedAt;
  assert.deepEqual(record, tiggo7CurrentAudit.approvedRecord);
  assert.deepEqual(record.mileage, { kind: "unknown" });
  assert.equal(record.currentCoverageConfirmation?.mileageKm, 26178);
  assert.equal(record.currentCoverageConfirmation?.source, "netcar-owner");
  assert.equal(tiggo7CurrentAudit.ownerConfirmation.unlimitedMileageConfirmed, false);
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, today).status, "eligible");
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, today)?.estimatedEndYear, 2028);
  assert.equal(resolveFactoryWarranty(vehicle, current, today), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, today), undefined);
  assert.equal(resolveFactoryPowertrainWarranty({ ...vehicle, km: 26179 }, current, today), undefined);
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, "2028-01-01"), undefined);
  assert.equal(record.confirmedExpiryDate, undefined);
  assert.equal(record.confirmedExpiryMonth, undefined);
  const other = tiggo7CurrentAudit.otherPublicVehicle as WarrantyCatalogVehicle;
  const result = reconcileFactoryWarrantyVehicle(other, current, today);
  assert.equal(result.status, "eligible");
  assert.equal(result.ruleId, "documented-20066-private-exact-variant");
  assert.equal(resolveFactoryPowertrainWarranty(other, result.matrix, today)?.estimatedEndYear, 2029);
  const prior = recordsThrough(today).filter((entry) => entry !== record);
  assert.equal(prior.length, 22);
  assert.equal(createHash("sha256").update(JSON.stringify(prior)).digest("hex"), tiggo7CurrentAudit.preservation.previousRecordsSha256);
  assert.equal(createHash("sha256").update(JSON.stringify(automationThrough(tiggo7CurrentAudit.reviewedAt))).digest("hex"), tiggo7CurrentAudit.preservation.automationRulesSha256);
  assert.equal(current.automation!.rules.some((rule) => rule.templateRecordId === record.recordId), false);
});

for (const [id, termYears, estimatedEndYear] of [["20018", 3, 2028], ["20101", 5, 2030]] as const) {
  test(`November review binds ${id} to its current identity and original basic warranty term`, () => {
    const vehicle = observed(id);
    const record = currentRecord(id);
    const date = novemberUnitsAudit.reviewedAt;
    assert.deepEqual(record, novemberUnitsAudit.approvedRecords.find((r: FactoryWarrantyRecord) => r.vehicle.vehicleId === id));
    assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
    assert.equal(record.scope, "basic-vehicle");
    assert.equal(record.termYears, termYears);
    assert.equal(record.vehicle.manufactureYear, 2025);
    assert.equal(record.vehicle.modelYear, 2026);
    assert.equal(record.catalogConfirmation, undefined);
    assert.equal(record.currentCoverageConfirmation, undefined);
    assert.equal(record.confirmedExpiryDate, undefined);
    assert.equal(record.confirmedExpiryMonth, undefined);
    assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, date).status, "eligible");
    assert.equal(resolveFactoryWarranty(vehicle, current, date)?.estimatedEndYear, estimatedEndYear);
    assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, date), undefined);
    assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, date), undefined);
    assert.equal(resolveFactoryWarranty(vehicle, current, `${estimatedEndYear}-01-01`), undefined);
    assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, `${estimatedEndYear}-01-01`).reason, "confirmed-expiry-required");
    for (const patch of [{ diferenciais: [] }, { unitKey: keyFor(`other-${id}`) }, { year: 2027 },
      { motor: "other-engine" }, { km: vehicle.km - 1 }, { price: 0 }]) {
      const changed = { ...vehicle, ...patch };
      assert.notEqual(reconcileFactoryWarrantyVehicle(changed, current, date).status, "eligible");
      assert.equal(resolveFactoryWarranty(changed, current, date), undefined);
    }
    assert.equal(current.automation!.rules.some((rule) => rule.templateRecordId === record.recordId), false);
    assert.equal(novemberUnitsAudit.timing[id].resaleRestartsTerm, false);
    assert.equal(novemberUnitsAudit.timing[id].confirmedExpiryDate, null);
  });
}

test("Creta keeps the documented CPF/CNPJ intersection while Nivus keeps its general unlimited policy", () => {
  const creta = currentRecord("20101");
  const date = novemberUnitsAudit.reviewedAt;
  assert.equal(creta.usage, "unknown");
  assert.equal(creta.commonPolicy?.kind, "documented-regime-intersection");
  assert.deepEqual(creta.commonPolicy?.branches.map((b) => b.category).sort(), ["cnpj", "cpf"]);
  assert.deepEqual(creta.mileage, { kind: "limited", limitKm: 100000 });
  assert.equal(resolveFactoryWarranty({ ...observed("20101"), km: 99999 }, current, date)?.estimatedEndYear, 2030);
  assert.equal(resolveFactoryWarranty({ ...observed("20101"), km: 100000 }, current, date), undefined);
  assert.deepEqual(currentRecord("20018").mileage, { kind: "unlimited" });
  assert.equal(resolveFactoryWarranty({ ...observed("20018"), km: 150000 }, current, date)?.estimatedEndYear, 2028);
  assert.equal(novemberUnitsAudit.ownerAttestations.usage, "private");
  assert.equal(novemberUnitsAudit.ownerAttestations.privateUseDoesNotEstablishCpf, true);
  assert.equal(novemberUnitsAudit.officialEvidence.creta.ownershipAndStartPdfPage, 20);
});

test("November review preserves the old Nivus decision, every other record and all ten exact rules", () => {
  const historical = recordsThrough(novemberUnitsAudit.reviewedAt);
  const prior = historical.filter((record) => record.vehicle.vehicleId !== "20101")
    .map((record) => record.vehicle.vehicleId === "20018" ? novemberUnitsAudit.previousRecord : record);
  assert.equal(prior.length, 23);
  assert.equal(createHash("sha256").update(JSON.stringify(prior)).digest("hex"), novemberUnitsAudit.preservation.previousRecordsSha256);
  assert.deepEqual(novemberUnitsAudit.previousRecord, baseline.matrix.records.find((record) => record.vehicle.vehicleId === "20018"));
  assert.equal(novemberUnitsAudit.previousRecord.status, "pending");
  assert.equal(novemberUnitsAudit.previousRecord.sources[0].verification.status, "pending");
  assert.equal(historical.length, 24);
  assert.equal(automationThrough(novemberUnitsAudit.reviewedAt).rules.length, 10);
  assert.equal(createHash("sha256").update(JSON.stringify(automationThrough(novemberUnitsAudit.reviewedAt))).digest("hex"), novemberUnitsAudit.preservation.automationRulesSha256);
});

test("Fastback20050 uses the corrected source flag and individual confirmed general warranty", () => {
  const vehicle = fastbackAudit.publicVehicle as WarrantyCatalogVehicle;
  const record = currentRecord("20050");
  const date = fastbackAudit.reviewedAt;
  assert.deepEqual(record, fastbackAudit.approvedRecord);
  assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
  assert.equal(record.catalogConfirmation, undefined);
  assert.equal(record.currentCoverageConfirmation, undefined);
  assert.equal(record.commonPolicy, undefined);
  assert.equal(record.confirmedExpiryDate, undefined);
  assert.equal(record.confirmedExpiryMonth, undefined);
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, date).status, "eligible");
  assert.equal(resolveFactoryWarranty(vehicle, current, date)?.estimatedEndYear, 2027);
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, date), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, date), undefined);
  assert.equal(resolveFactoryWarranty({ ...vehicle, km: 200000 }, current, date)?.estimatedEndYear, 2027);
  assert.equal(fastbackAudit.operationalAttestation.notManufacturerDocument, true);
  assert.deepEqual(record.mileage, fastbackAudit.operationalAttestation.mileageConfirmed);
  assert.match(record.sources[0].locator, /atestes operacionais/);
  for (const patch of [{ diferenciais: [] }, { unitKey: keyFor("other-fastback") },
    { year: 2026 }, { anoFabricacao: 2025 }, { motor: "1.3" },
    { modelo: "FASTBACK IMPETUS HYBRID" }, { km: vehicle.km - 1 }, { price: 0 }]) {
    assert.notEqual(reconcileFactoryWarrantyVehicle({ ...vehicle, ...patch }, current, date).status, "eligible");
  }
  assert.equal(resolveFactoryWarranty(vehicle, current, "2026-12-31")?.estimatedEndYear, 2027);
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, "2027-01-01").reason, "confirmed-expiry-required");
  assert.equal(resolveFactoryWarranty(vehicle, current, "2027-01-01"), undefined);
  assert.notEqual(reconcileFactoryWarrantyVehicle({ ...vehicle, id: "unreviewed-fastback", unitKey: keyFor("new-fastback") }, current, date).status, "eligible");
});

test("Fastback individual approval preserves every prior decision and all automation rules", () => {
  // Later approvals can share the same review date; preserve the exact prior prefix.
  const prior = current.records.slice(0, fastbackAudit.preservation.previousRecordCount);
  assert.equal(prior.length, fastbackAudit.preservation.previousRecordCount);
  assert.equal(createHash("sha256").update(JSON.stringify(prior)).digest("hex"), fastbackAudit.preservation.previousRecordsSha256);
  assert.equal(createHash("sha256").update(JSON.stringify(automationThrough(fastbackAudit.reviewedAt))).digest("hex"), fastbackAudit.preservation.automationRulesSha256);
  assert.equal(current.automation!.rules.some((rule) => rule.templateRecordId === currentRecord("20050").recordId), false);
});

test("Fastback20137 uses its new Hybrid-specific owner attestation for general coverage only", () => {
  const vehicle = fastback20137Audit.publicVehicle as WarrantyCatalogVehicle;
  const record = currentRecord("20137");
  const date = fastback20137Audit.reviewedAt;
  assert.deepEqual(record, fastback20137Audit.approvedRecord);
  assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
  assert.equal(record.catalogConfirmation, undefined);
  assert.equal(record.currentCoverageConfirmation, undefined);
  assert.equal(record.confirmedExpiryDate, undefined);
  assert.equal(record.confirmedExpiryMonth, undefined);
  assert.equal(record.scope, "basic-vehicle");
  assert.equal(record.termYears, 3);
  assert.deepEqual(record.mileage, { kind: "unlimited" });
  assert.equal(record.reviewedMileageKm, 30732);
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, date).status, "eligible");
  assert.equal(resolveFactoryWarranty(vehicle, current, date)?.estimatedEndYear, 2027);
  assert.equal(resolveFactoryWarranty({ ...vehicle, km: 200000 }, current, date)?.estimatedEndYear, 2027);
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, date), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, date), undefined);
  assert.equal(resolveFactoryWarranty(vehicle, current, "2026-12-31")?.estimatedEndYear, 2027);
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, "2027-01-01").reason, "confirmed-expiry-required");
  assert.equal(resolveFactoryWarranty(vehicle, current, "2027-01-01"), undefined);
  for (const patch of [{ id: "unreviewed-fastback" }, { diferenciais: [] },
    { unitKey: keyFor("other-fastback-20137") }, { year: 2026 },
    { anoFabricacao: 2025 }, { motor: "1.3" }, { cambio: "MANUAL" },
    { modelo: "FASTBACK AUDACE TURBO" }, { km: vehicle.km - 1 }, { price: 0 }]) {
    const changed = { ...vehicle, ...patch };
    assert.notEqual(reconcileFactoryWarrantyVehicle(changed, current, date).status, "eligible");
    assert.equal(resolveFactoryWarranty(changed, current, date), undefined);
  }
});

test("Fastback20137 keeps operational and documentary origins separate without inheriting20050 or battery durability", () => {
  const attestation = fastback20137Audit.operationalAttestation;
  const record = currentRecord("20137");
  assert.equal(attestation.vehicleId, "20137");
  assert.equal(attestation.confirmedAt, "2026-11-12");
  assert.equal(attestation.hybridVariantIncluded, true);
  assert.equal(attestation.notManufacturerDocument, true);
  assert.equal(attestation.notTransferredFromVehicleId, "20050");
  assert.notEqual(attestation.attestationId, fastbackAudit.operationalAttestation.attestationId);
  assert.equal(attestation.createsModelAutomationRule, false);
  assert.equal(attestation.batteryComment.additionalClaimCreated, false);
  assert.equal(attestation.batteryComment.typicalTermNotUsedAsSeparateWarranty, true);
  assert.deepEqual(attestation.batteryComment.durabilityNotWarranty, { years: 8, mileageKm: 250000 });
  assert.equal(record.supplementalCoverages, undefined);
  assert.deepEqual(record.mileage, attestation.mileageConfirmed);
  assert.ok(record.sources.some((source) => source.sourceId === attestation.attestationId));
  assert.match(record.sources[0].locator, /não é usada como comprovação de quilometragem ilimitada/);
  assert.equal(fastback20137Audit.timing.firstDeliveryDate, null);
  assert.equal(fastback20137Audit.timing.confirmedExpiryDate, null);
  assert.equal(fastback20137Audit.timing.resaleRestartsTerm, false);
  const prior = current.records.slice(0, fastback20137Audit.preservation.previousRecordCount);
  assert.equal(prior.length, 28);
  assert.equal(createHash("sha256").update(JSON.stringify(prior)).digest("hex"), fastback20137Audit.preservation.previousRecordsSha256);
  assert.equal(createHash("sha256").update(JSON.stringify(currentRecord("20050"))).digest("hex"), fastback20137Audit.preservation.previousFastback20050RecordSha256);
  assert.deepEqual(currentRecord("20050"), fastbackAudit.approvedRecord);
  assert.equal(automationThrough(fastback20137Audit.reviewedAt).rules.length, 10);
  assert.equal(createHash("sha256").update(JSON.stringify(automationThrough(fastback20137Audit.reviewedAt))).digest("hex"), fastback20137Audit.preservation.automationRulesSha256);
  assert.equal(current.automation!.rules.some((rule) => rule.templateRecordId === record.recordId), false);
});

test("Tracker20113 uses the corrected source flag and reviewed MY2026 general warranty", () => {
  const vehicle = tracker20113Audit.publicVehicle as WarrantyCatalogVehicle;
  const record = currentRecord("20113");
  const date = tracker20113Audit.reviewedAt;
  assert.deepEqual(record, tracker20113Audit.approvedRecord);
  assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
  assert.equal(vehicle.diferenciais.some((item) => item.tag === "garantia_fabrica"), true);
  assert.equal(record.catalogConfirmation, undefined);
  assert.equal(record.currentCoverageConfirmation, undefined);
  assert.equal(record.termYears, 3);
  assert.deepEqual(record.mileage, { kind: "unlimited" });
  assert.equal(record.confirmedExpiryDate, undefined);
  assert.equal(record.confirmedExpiryMonth, undefined);
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, date).status, "eligible");
  assert.equal(resolveFactoryWarranty(vehicle, current, date)?.estimatedEndYear, 2028);
  assert.equal(resolveFactoryWarranty({ ...vehicle, km: 200000 }, current, date)?.estimatedEndYear, 2028);
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, date), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, date), undefined);
  for (const patch of [{ diferenciais: [] }, { unitKey: keyFor("other-tracker") }, { motor: "1.4" },
    { modelo: "TRACKER LT TURBO" }, { year: 2025 }, { anoFabricacao: 2024 },
    { km: vehicle.km - 1 }, { price: 0 }, { id: "20088" }]) {
    assert.notEqual(reconcileFactoryWarrantyVehicle({ ...vehicle, ...patch }, current, date).status, "eligible");
  }
  assert.equal(tracker20113Audit.operationalAttestation.catalogFlagObserved, true);
  assert.equal(tracker20113Audit.operationalAttestation.catalogConfirmationOverrideUsed, false);
  assert.equal(resolveFactoryWarranty(vehicle, current, "2027-12-31")?.estimatedEndYear, 2028);
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, "2028-01-01").reason, "confirmed-expiry-required");
  assert.equal(resolveFactoryWarranty(vehicle, current, "2028-01-01"), undefined);
});

test("Tracker20113 approval preserves all prior units, MY2025 decisions and exact rules", () => {
  const prior = current.records.slice(0, tracker20113Audit.preservation.previousRecordCount);
  assert.equal(prior.length, 25);
  assert.equal(createHash("sha256").update(JSON.stringify(prior)).digest("hex"), tracker20113Audit.preservation.previousRecordsSha256);
  assert.equal(createHash("sha256").update(JSON.stringify(automationThrough(tracker20113Audit.reviewedAt))).digest("hex"), tracker20113Audit.preservation.automationRulesSha256);
  assert.equal(current.records.some((record) => record.vehicle.vehicleId === "20088"), false);
  assert.equal(current.automation!.rules.some((rule) => rule.templateRecordId === currentRecord("20113").recordId), false);
  assert.equal(tracker20113Audit.officialEvidence.modelYear, 2026);
  assert.equal(tracker20113Audit.officialEvidence.conditionalBonusNotApplied, true);
  assert.equal(tracker20113Audit.operationalAttestation.notManufacturerDocument, true);
  assert.equal(tracker20113Audit.identityCorrespondence.aliasRequired, false);
});

test("C3 XTR MY2026 has documented general coverage before the conservative final year", () => {
  const record = currentRecord("20153");
  const vehicle = observed("20153");
  const today = "2026-11-19";
  assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
  assert.deepEqual(record.mileage, { kind: "unlimited" });
  assert.equal(resolveFactoryWarranty({ ...vehicle, km: 175000 }, current, today)?.estimatedEndYear, 2028);
  assert.equal(resolveFactoryWarranty(vehicle, current, "2028-01-01"), undefined);
  assert.equal(resolveFactoryWarranty({ ...vehicle, diferenciais: [] }, current, today), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, today), undefined);
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, today), undefined);
  const otherUnit = { ...vehicle, id: "99999", unitKey: "plate-sha256:" + "b".repeat(64) };
  assert.equal(reconcileFactoryWarrantyVehicle(otherUnit, current, today).status, "eligible");
  for (const change of [{ modelo: "C3 LIVE" }, { cambio: "AUTOMATICO" }, { year: 2025 }, { diferenciais: [] }]) {
    assert.notEqual(reconcileFactoryWarrantyVehicle({ ...otherUnit, ...change }, current, today).status, "eligible");
  }
});

test("Haval H6 PHEV MY2025 has independent general and high-voltage battery terms", () => {
  const vehicle = observed("20149");
  const decisionDate = havalPhevAudit.reviewedAt;
  const record = currentRecord("20149");
  const [battery] = record.supplementalCoverages!;
  assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
  assert.equal(battery.approvedFingerprint, factoryTractionBatteryReviewFingerprint(record, battery));
  assert.equal(resolveFactoryWarranty(vehicle, current, decisionDate)?.estimatedEndYear, 2029);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, decisionDate)?.estimatedEndYear, 2032);
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, decisionDate), undefined);

  const atLimit = { ...vehicle, km: 200000 };
  assert.ok(resolveFactoryWarranty(atLimit, current, decisionDate));
  assert.equal(resolveFactoryTractionBatteryWarranty(atLimit, current, decisionDate), undefined);
  assert.ok(resolveFactoryTractionBatteryWarranty({ ...vehicle, km: 199999 }, current, decisionDate));
  assert.equal(resolveFactoryWarranty(vehicle, current, "2029-01-01"), undefined);
  assert.ok(resolveFactoryTractionBatteryWarranty(vehicle, current, "2029-01-01"));
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, "2032-01-01"), undefined);

  const otherUnit = { ...vehicle, id: "99999", unitKey: "plate-sha256:" + "c".repeat(64) };
  const reviewed = reconcileFactoryWarrantyVehicle(otherUnit, current, decisionDate);
  assert.equal(reviewed.status, "eligible");
  assert.ok(resolveFactoryTractionBatteryWarranty(otherUnit, reviewed.matrix, decisionDate));
  for (const change of [{ modelo: "HAVAL H6 HEV" }, { year: 2026 }, { diferenciais: [] }]) {
    assert.notEqual(reconcileFactoryWarrantyVehicle({ ...otherUnit, ...change }, current, decisionDate).status, "eligible");
  }
});

test("Creta Ultimate 20155 uses the private basic term without inferring a date", () => {
  const vehicle = observed("20155");
  const at = "2026-12-11";
  assert.equal(resolveFactoryWarranty(vehicle, current, at)?.estimatedEndYear, 2030);
  assert.equal(currentRecord("20155").reviewedMileageKm, 19809);
  assert.equal(resolveFactoryWarranty(vehicle, current, "2030-01-01") == null, true);
  for (const changes of [{ unitKey: keyFor("different") }, { motor: "1.0" },
    { year: 2025 }, { km: 19808 }, { diferenciais: [] }, { price: 0 }]) {
    assert.notEqual(reconcileFactoryWarrantyVehicle({ ...vehicle, ...changes }, current, at).status, "eligible");
  }
});

test("Kicks Advance 20162 uses the common 2024 mileage ceiling and an estimated year", () => {
  const vehicle = observed("20162");
  const at = "2026-12-02";
  assert.equal(resolveFactoryWarranty(vehicle, current, at)?.estimatedEndYear, 2027);
  assert.equal(resolveFactoryWarranty(vehicle, current, "2027-01-01") == null, true);
  for (const changes of [{ unitKey: keyFor("different") }, { motor: "1.0" },
    { year: 2025 }, { km: 47770 }, { km: 100001 }, { diferenciais: [] }, { price: 0 }]) {
    assert.notEqual(reconcileFactoryWarrantyVehicle({ ...vehicle, ...changes }, current, at).status, "eligible");
  }
});

test("Renegade Longitude 20194 retains its individual unlimited basic warranty and estimated end year", () => {
  const vehicle = observed("20194");
  const at = "2026-12-05";
  const stamp = resolveFactoryWarranty(vehicle, current, at);
  assert.equal(stamp?.estimatedEndYear, 2029);
  assert.deepEqual(currentRecord("20194").mileage, { kind: "unlimited" });
  assert.ok(resolveFactoryWarranty({ ...vehicle, km: 150000 }, current, at));
  assert.equal(resolveFactoryWarranty(vehicle, current, "2029-01-01"), undefined);
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, at), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, at), undefined);
  for (const changes of [
    { id: "another-renegade" }, { unitKey: keyFor("different") }, { modelo: "RENEGADE T270 TURBO" },
    { year: 2024 }, { km: 38469 }, { diferenciais: [] }, { price: 0 },
  ]) {
    assert.notEqual(reconcileFactoryWarrantyVehicle({ ...vehicle, ...changes }, current, at).status, "eligible");
  }
});

test("HB20 Platinum Safety 20165 reuses the HB20 regime intersection and estimates 2029", () => {
  const vehicle = observed("20165");
  const at = "2026-12-11";
  const stamp = resolveFactoryWarranty(vehicle, current, at);
  const record = currentRecord("20165");
  assert.equal(stamp?.estimatedEndYear, 2029);
  assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
  assert.equal(record.usage, "unknown");
  assert.equal(record.commonPolicy?.kind, "documented-regime-intersection");
  assert.deepEqual(record.mileage, { kind: "limited", limitKm: 100000 });
  assert.equal(record.reviewedMileageKm, 20710);
  assert.equal(resolveFactoryWarranty({ ...vehicle, km: 99999 }, current, at)?.estimatedEndYear, 2029);
  assert.equal(resolveFactoryWarranty(vehicle, current, "2029-01-01"), undefined);
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, at), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, at), undefined);
  for (const changes of [
    { id: "another-hb20" }, { unitKey: keyFor("different") }, { modelo: "HB20 LIMITED" },
    { cambio: "MANUAL" }, { year: 2024 }, { km: 20709 }, { km: 100001 },
    { diferenciais: [] }, { price: 0 },
  ]) {
    assert.notEqual(reconcileFactoryWarrantyVehicle({ ...vehicle, ...changes }, current, at).status, "eligible");
  }
});

test("Kwid Outsider 20115 requires its current flag, matching unit and less than 100,000 km", () => {
  const vehicle = observed("20115");
  const at = "2026-12-12";
  const record = currentRecord("20115");
  assert.deepEqual(record, kwid20115Audit.approvedRecord);
  assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
  assert.deepEqual(record.mileage, { kind: "limited", limitKm: 100000 });
  assert.equal(record.termYears, 3);
  assert.equal(record.usage, "private");
  assert.equal(record.confirmedExpiryDate, undefined);
  assert.equal(record.confirmedExpiryMonth, undefined);
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, at).status, "eligible");
  assert.equal(resolveFactoryWarranty(vehicle, current, at)?.estimatedEndYear, 2028);
  assert.equal(resolveFactoryWarranty({ ...vehicle, km: 99999 }, current, "2027-12-31")?.estimatedEndYear, 2028);
  assert.equal(resolveFactoryWarranty(vehicle, current, "2028-01-01"), undefined);
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, "2028-01-01").reason, "confirmed-expiry-required");
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, at), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, at), undefined);
  assert.equal(current.automation!.rules.some((rule) => rule.templateRecordId === record.recordId), false);
  for (const change of [
    { id: "another-kwid" }, { unitKey: keyFor("another") }, { modelo: "KWID ZEN" },
    { cambio: "AUTOMATICO" }, { year: 2025 }, { anoFabricacao: 2024 },
    { km: 30710 }, { km: 100000 }, { diferenciais: [] }, { price: 0 },
  ]) {
    assert.equal(resolveFactoryWarranty({ ...vehicle, ...change }, current, at), undefined);
  }
});

test("Fastback Turbo T200 20210 uses individual owner attestation for general coverage to 2028", () => {
  const vehicle = observed("20210");
  const at = "2026-12-11";
  const stamp = resolveFactoryWarranty(vehicle, current, at);
  const record = currentRecord("20210");
  assert.deepEqual(record, fastback20210Audit.approvedRecord);
  assert.equal(stamp?.estimatedEndYear, 2028);
  assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
  assert.equal(record.usage, "private");
  assert.equal(record.termYears, 3);
  assert.deepEqual(record.mileage, { kind: "unlimited" });
  assert.equal(record.reviewedMileageKm, 7072);
  assert.equal(record.confirmedExpiryDate, undefined);
  assert.equal(record.confirmedExpiryMonth, undefined);
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, at).status, "eligible");
  assert.equal(resolveFactoryWarranty({ ...vehicle, km: 200000 }, current, at)?.estimatedEndYear, 2028);
  assert.equal(resolveFactoryWarranty(vehicle, current, "2028-01-01"), undefined);
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, "2028-01-01").reason, "confirmed-expiry-required");
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, at), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, at), undefined);
  assert.equal(record.sources.some((source) => source.sourceId === "netcar-owner-20261211-fastback-20210"), true);
  assert.match(record.sources[0].locator, /Não comprova quilometragem ilimitada/);
  assert.equal(current.automation!.rules.some((rule) => rule.templateRecordId === record.recordId), false);
  for (const changes of [
    { id: "another-fastback" }, { unitKey: keyFor("different") }, { modelo: "FASTBACK IMPETUS TURBO" },
    { cambio: "MANUAL" }, { year: 2025 }, { anoFabricacao: 2024 }, { km: 7071 },
    { diferenciais: [] }, { price: 0 },
  ]) {
    assert.notEqual(reconcileFactoryWarrantyVehicle({ ...vehicle, ...changes }, current, at).status, "eligible");
  }
});

test("Peugeot 20140 and BYD 20147 require their own bound unit and current warranty flag", () => {
  const today = "2026-12-07";
  for (const vehicle of decemberWarrantyVehicles) {
    const record = currentRecord(vehicle.id);
    assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
    assert.deepEqual(record.mileage, { kind: "unlimited" });
    assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, today), undefined);
    for (const change of [{ diferenciais: [] }, { price: 0 }, { unitKey: keyFor("different") }]) {
      const changed = { ...vehicle, ...change };
      assert.equal(resolveFactoryWarranty(changed, current, today), undefined);
      assert.equal(resolveFactoryTractionBatteryWarranty(changed, current, today), undefined);
    }
  }

  const peugeot = observed("20140");
  assert.equal(resolveFactoryWarranty(peugeot, current, today)?.estimatedEndYear, 2027);
  assert.equal(resolveFactoryWarranty(peugeot, current, "2027-01-01"), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(peugeot, current, today), undefined);

  const byd = observed("20147");
  assert.equal(resolveFactoryWarranty(byd, current, today)?.estimatedEndYear, 2031);
  assert.equal(resolveFactoryWarranty(byd, current, "2031-01-01"), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(byd, current, today)?.estimatedEndYear, 2033);
  assert.equal(resolveFactoryTractionBatteryWarranty(byd, current, "2031-01-01")?.estimatedEndYear, 2033);
  assert.equal(resolveFactoryTractionBatteryWarranty(byd, current, "2033-01-01"), undefined);
});

test("Renegade Longitude 20222 follows the approved 20075 rule with its own unit and reviewed mileage", () => {
  const vehicle = observed("20222");
  const at = "2026-12-21";
  const record = currentRecord("20222");
  const model = currentRecord("20075");
  assert.deepEqual(record, renegade20222Audit.approvedRecord);
  assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
  assert.deepEqual(record.vehicle, { ...model.vehicle, vehicleId: "20222" });
  assert.equal(record.scope, model.scope);
  assert.equal(record.termYears, 5);
  assert.equal(record.usage, "private");
  assert.equal(record.commonPolicy, undefined);
  assert.deepEqual(record.mileage, { kind: "unlimited" });
  assert.equal(record.reviewedMileageKm, 35253);
  assert.equal(record.unitBinding?.engine, "1.3");
  assert.equal(record.unitBinding?.transmission, "AUTOMATICO");
  assert.deepEqual(record.sources.map((source) => source.sourceId), ["jeep-renegade-my2024-term-20240419"]);
  assert.equal(record.sources[0].verification.reviewId, "warranty-20261221-20222");
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, at).status, "eligible");
  assert.equal(resolveFactoryWarranty(vehicle, current, at)?.estimatedEndYear, 2028);
  assert.ok(resolveFactoryWarranty({ ...vehicle, km: 150000 }, current, at));
  assert.equal(resolveFactoryWarranty(vehicle, current, "2028-01-01"), undefined);
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, at), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, at), undefined);
  assert.equal(current.automation!.rules.some((rule) => rule.templateRecordId === record.recordId), false);
  for (const changes of [
    { id: "another-renegade" }, { unitKey: keyFor("different") }, { modelo: "RENEGADE T270 TURBO" },
    { motor: "1.8" }, { cambio: "MANUAL" }, { year: 2025 }, { anoFabricacao: 2024 },
    { km: 35252 }, { diferenciais: [] }, { price: 0 },
  ]) {
    assert.notEqual(reconcileFactoryWarrantyVehicle({ ...vehicle, ...changes }, current, at).status, "eligible");
  }
});

test("Tiggo 7 PRO 20190 is approved only for engine and transmission through 2027", () => {
  const vehicle = observed("20190");
  const at = "2026-12-28";
  const record = currentRecord("20190");
  assert.deepEqual(record, tiggo7Pro20190Audit.approvedRecord);
  assert.equal(record.approvedFingerprint, factoryWarrantyReviewFingerprint(record));
  assert.equal(record.scope, "powertrain");
  assert.equal(record.termYears, 5);
  assert.equal(record.usage, "private");
  assert.equal(record.commonPolicy, undefined);
  assert.deepEqual(record.mileage, { kind: "unlimited" });
  assert.equal(record.reviewedMileageKm, 44640);
  assert.equal(record.vehicle.modelVersion, "TIGGO 7 PRO TURBO");
  assert.equal(record.vehicle.manufactureYear, 2022);
  assert.equal(record.vehicle.modelYear, 2023);
  assert.equal(record.unitBinding?.engine, "1.6");
  assert.equal(record.unitBinding?.transmission, "AUTOMATICO");
  assert.deepEqual(record.sources.map((source) => source.sourceId), ["chery-tiggo7pro-2022-2023-20190-powertrain"]);
  assert.equal(record.sources[0].verification.reviewId, "factory-warranty-tiggo7pro-20190-2026-12-28");
  assert.equal(record.sources[0].verification.modelYear, 2023);
  assert.equal(reconcileFactoryWarrantyVehicle(vehicle, current, at).status, "eligible");
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, at)?.estimatedEndYear, 2027);
  assert.equal(record.powertrainReview?.displayLabel, "Motor e câmbio");
  assert.ok(resolveFactoryPowertrainWarranty({ ...vehicle, km: 150000 }, current, at));
  assert.equal(resolveFactoryPowertrainWarranty(vehicle, current, "2027-01-01"), undefined);
  assert.equal(resolveFactoryWarranty(vehicle, current, at), undefined);
  assert.equal(resolveFactoryTractionBatteryWarranty(vehicle, current, at), undefined);
  assert.equal(current.automation!.rules.some((rule) => rule.templateRecordId === record.recordId), false);
  const prior = current.records.filter((entry) => entry !== record);
  assert.equal(prior.length, 41);
  for (const changes of [
    { id: "another-tiggo" }, { unitKey: keyFor("different") }, { modelo: "TIGGO 7 PRO MAX DRIVE TURBO" },
    { motor: "1.5" }, { cambio: "MANUAL" }, { year: 2024 }, { anoFabricacao: 2023 },
    { km: 44639 }, { diferenciais: [] }, { price: 0 },
  ]) {
    assert.notEqual(reconcileFactoryWarrantyVehicle({ ...vehicle, ...changes }, current, at).status, "eligible");
  }
});
