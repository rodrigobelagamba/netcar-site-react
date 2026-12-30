import { enabled } from "@/data/factoryWarrantyMatrix.json";
import {
  resolveFactoryWarranty,
  resolveFactoryPowertrainWarranty,
  resolveFactoryTractionBatteryWarranty,
  type FactoryWarrantyMatrix,
  type WarrantyCatalogVehicle,
} from "./factoryWarranty";
import {
  factoryWarrantyPreviewFor,
  isFactoryWarrantyPreviewEnabled,
} from "./factoryWarrantyPreview";
import { reconcileFactoryWarrantyVehicle } from "./factoryWarrantyReconciliation";

// Só a flag visual vem do build. O hook exige o registro publicado e recente
// para todas as coberturas, sem duplicá-lo no JavaScript de cada visitante.
export const isFactoryWarrantyLayoutEnabled = isFactoryWarrantyPreviewEnabled || enabled;

type WarrantyStampVehicle = WarrantyCatalogVehicle & {
  factoryWarrantyVehicle?: WarrantyCatalogVehicle | null;
};

// Política comercial de 02/12/2026. A estimativa é o ano impresso no selo.
// O vencimento confirmado pode ser anterior e pertence ao próprio escopo.
function publicStamp<T extends { estimatedEndYear: number }>(
  stamp: T | undefined,
  matrix: FactoryWarrantyMatrix,
  vehicleId: string,
): T | undefined {
  if (!stamp || stamp.estimatedEndYear === 2026) return undefined;
  const primary = matrix.records.find((entry) => entry?.vehicle?.vehicleId === vehicleId);
  const coverage = "scope" in stamp && stamp.scope === "traction-battery"
    ? primary?.supplementalCoverages?.find((item) => item.scope === "traction-battery")
    : primary;
  if (!coverage) return undefined;
  const confirmed = coverage.confirmedExpiryDate || coverage.confirmedExpiryMonth;
  return confirmed?.startsWith("2026-") ? undefined : stamp;
}

/** Compartilha os dados originais entre os gates, sem fallbacks visuais. */
export function factoryWarrantyVehicleFor(vehicle: WarrantyStampVehicle) {
  if (!Number.isFinite(vehicle.price) || vehicle.price <= 0) return undefined;
  const original = Object.prototype.hasOwnProperty.call(
    vehicle,
    "factoryWarrantyVehicle",
  )
    ? vehicle.factoryWarrantyVehicle
    : vehicle;
  if (
    !original ||
    original.id !== vehicle.id ||
    !Number.isFinite(original.price) ||
    original.price <= 0
  ) {
    return undefined;
  }
  return original;
}

export function factoryWarrantyStampFor(vehicle: WarrantyStampVehicle, matrix: FactoryWarrantyMatrix, today?: string) {
  const original = factoryWarrantyVehicleFor(vehicle);
  if (!original) return undefined;
  const preview = factoryWarrantyPreviewFor(original, matrix);
  if (preview) return publicStamp(preview, matrix, original.id);
  const reconciled = reconcileFactoryWarrantyVehicle(original, matrix, today);
  if (reconciled.status !== "eligible") return undefined;
  return publicStamp(resolveFactoryWarranty(original, reconciled.matrix, today), reconciled.matrix, original.id);
}

/** Prazo revisado de motor/câmbio; não substitui a garantia básica do veículo. */
export function factoryPowertrainStampFor(vehicle: WarrantyStampVehicle, matrix: FactoryWarrantyMatrix, today?: string) {
  const original = factoryWarrantyVehicleFor(vehicle);
  if (!original) return undefined;
  const reconciled = reconcileFactoryWarrantyVehicle(original, matrix, today);
  if (reconciled.status !== "eligible") return undefined;
  return publicStamp(resolveFactoryPowertrainWarranty(original, reconciled.matrix, today), reconciled.matrix, original.id);
}

/** A cobertura restrita nunca substitui o resultado/rótulo da garantia geral. */
export function factoryTractionBatteryStampFor(vehicle: WarrantyStampVehicle, matrix: FactoryWarrantyMatrix, today?: string) {
  const original = factoryWarrantyVehicleFor(vehicle);
  if (!original) return undefined;
  const reconciled = reconcileFactoryWarrantyVehicle(original, matrix, today);
  if (reconciled.status !== "eligible") return undefined;
  return publicStamp(resolveFactoryTractionBatteryWarranty(original, reconciled.matrix, today), reconciled.matrix, original.id);
}
