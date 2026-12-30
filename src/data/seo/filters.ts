import { isAutomaticFamilyFilter, isAutomaticTransmission } from "@/lib/stockPriceSelection.mjs";
import { resolvedVehicleCategory } from "@/lib/vehicleCategory";
import { matchesLandingModel } from "@/lib/landingModelMatch.mjs";
import type { LandingSeoFilters } from "./types";

function normalized(value: unknown): string {
  return String(value || "")
    .trim()
    .toLocaleUpperCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** Predicado único usado pela landing React e pelos links de veículos. */
export function matchesLandingFilters(
  vehicle: {
    marca?: string;
    modelo?: string;
    name?: string;
    categoria?: string;
    cambio?: string;
    combustivel?: string;
    price?: number;
  },
  filters: LandingSeoFilters,
): boolean {
  const price = Number(vehicle.price || 0);
  if (
    filters.marca &&
    normalized(vehicle.marca) !== normalized(filters.marca)
  ) {
    return false;
  }
  if (
    filters.modelo &&
    !matchesLandingModel(
      vehicle.modelo || vehicle.name,
      filters.modelo,
      vehicle.marca,
    )
  ) {
    return false;
  }
  if (
    filters.categoria &&
    resolvedVehicleCategory(vehicle) !== normalized(filters.categoria)
  ) {
    return false;
  }
  if (
    filters.cambio &&
    (isAutomaticFamilyFilter(filters.cambio)
      ? !isAutomaticTransmission(vehicle.cambio)
      : normalized(vehicle.cambio) !== normalized(filters.cambio))
  ) {
    return false;
  }
  if (
    filters.combustivel &&
    normalized(vehicle.combustivel) !== normalized(filters.combustivel)
  ) {
    return false;
  }
  if (filters.precoMin !== undefined && price < filters.precoMin) return false;
  if (filters.precoMax !== undefined && price > filters.precoMax) return false;
  return true;
}
