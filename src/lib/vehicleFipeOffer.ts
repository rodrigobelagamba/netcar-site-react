import reference from "@/data/fipeReference.json";
import { factoryWarrantyToday, type WarrantyCatalogVehicle } from "./factoryWarranty";
import { factoryWarrantyVehicleFor } from "./factoryWarrantyStamp";

export type FipeOfferVehicle = WarrantyCatalogVehicle & {
  combustivel?: string;
  factoryWarrantyVehicle?: WarrantyCatalogVehicle | null;
};

export interface FipeReferenceRecord {
  vehicleId: string;
  unitKey?: string;
  brand: string;
  model: string;
  manufactureYear?: number;
  modelYear: number;
  fuel?: string;
  price?: number;
  fipeCode: string;
  fipeModel: string;
  fipeYearCode?: string;
  fipeValue: number;
}

export interface FipeReferenceRegistry {
  schemaVersion: number;
  referenceMonth: string;
  referenceLabel?: string;
  generatedAt?: string;
  records: FipeReferenceRecord[];
}

export interface VehicleFipeOffer {
  vehicleId: string;
  label: string;
  fipeValue: number;
  referenceMonth: string;
}

export const FIPE_STAMP_LABEL = "Abaixo da FIPE";

export const bundledFipeReference = reference as FipeReferenceRegistry;

const MONTH_RE = /^\d{4}-(?:0[1-9]|1[0-2])$/;

/** Valida o registro publicado; um download malformado equivale a registro ausente. */
export function parseFipeReferenceRegistry(input: unknown): FipeReferenceRegistry | undefined {
  if (!input || typeof input !== "object") return undefined;
  const value = input as Partial<FipeReferenceRegistry>;
  if (value.schemaVersion !== 1 || typeof value.referenceMonth !== "string" || !MONTH_RE.test(value.referenceMonth) || !Array.isArray(value.records)) return undefined;
  const records = value.records.filter((record): record is FipeReferenceRecord =>
    Boolean(record) && typeof record.vehicleId === "string" && typeof record.fipeCode === "string" &&
    Number.isFinite(record.modelYear) && Number.isFinite(record.fipeValue));
  return { ...value, schemaVersion: 1, referenceMonth: value.referenceMonth, records };
}

/**
 * Regra geral aprovada em 18/12/2026: carimbo "Abaixo da FIPE" para qualquer
 * carro à venda com preço > 0, FIPE > 0, preço < FIPE e referência FIPE do mês
 * atual (America/Sao_Paulo). Carro vendido (preço <= 0) ou sem FIPE nunca recebe.
 */
export function resolveVehicleFipeOffer(
  vehicle?: FipeOfferVehicle | null,
  registry: FipeReferenceRegistry | undefined = bundledFipeReference,
  now = Date.now(),
): VehicleFipeOffer | undefined {
  if (!vehicle || !registry || !Number.isFinite(now)) return undefined;
  if (registry.schemaVersion !== 1 || !MONTH_RE.test(registry.referenceMonth)) return undefined;
  if (registry.referenceMonth !== factoryWarrantyToday(new Date(now)).slice(0, 7)) return undefined;
  // Mesma observação original preservada usada pelos carimbos de garantia.
  const original = factoryWarrantyVehicleFor(vehicle);
  if (!original) return undefined;
  const price = vehicle.price;
  if (!Number.isFinite(price) || price <= 0 || original.price !== price) return undefined;
  const matches = registry.records.filter((record) => record.vehicleId === vehicle.id);
  if (matches.length !== 1) return undefined;
  const record = matches[0];
  if (record.unitKey !== undefined && original.unitKey !== undefined && record.unitKey !== original.unitKey) return undefined;
  if (!Number.isFinite(record.modelYear) || record.modelYear !== original.year || (vehicle.year !== undefined && vehicle.year !== original.year)) return undefined;
  const fipe = record.fipeValue;
  if (!Number.isFinite(fipe) || fipe <= 0) return undefined;
  if (!(price < fipe)) return undefined;
  return { vehicleId: vehicle.id, label: FIPE_STAMP_LABEL, fipeValue: fipe, referenceMonth: registry.referenceMonth };
}

/** Registros do mês atual cujo preço observado na geração estava abaixo da FIPE (rodapé informativo). */
export function currentMonthBelowFipeRecords(registry: FipeReferenceRegistry | undefined, now = Date.now()) {
  if (!registry || registry.schemaVersion !== 1 || !Number.isFinite(now)) return [];
  if (registry.referenceMonth !== factoryWarrantyToday(new Date(now)).slice(0, 7)) return [];
  return registry.records.filter((record) =>
    Number.isFinite(record.fipeValue) && record.fipeValue > 0 &&
    typeof record.price === "number" && Number.isFinite(record.price) && record.price > 0 && record.price < record.fipeValue);
}
