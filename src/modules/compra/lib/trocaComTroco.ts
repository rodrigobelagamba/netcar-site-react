import type { Vehicle } from "@/catalog/endpoints/vehicles";
import { resolvedVehicleCategory } from "@/lib/vehicleCategory";

/** R$ 99.999.999,99. Todos os cálculos usam centavos inteiros. */
const MAX_VALUE_CENTS = 9_999_999_999;

function validCents(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX_VALUE_CENTS;
}

function decimalPartsToCents(reais: string, fraction = ""): number | null {
  const value = Number(reais) * 100 + Number(fraction.padEnd(2, "0"));
  return validCents(value) ? value : null;
}

export function parseBRLMoney(input: string): number | null {
  const value = input.trim();
  if (value.length > 32) return null;
  const parts = /^(?:R\$\s*)?(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/.exec(
    value,
  );
  if (!parts) return null;
  return decimalPartsToCents(parts[1].replace(/\./g, ""), parts[2]);
}

export function netEquityCents(
  estimatedValueCents: number,
  debtCents = 0,
): number {
  if (!validCents(estimatedValueCents) || !validCents(debtCents)) {
    throw new RangeError(
      "A avaliação e o saldo devedor devem estar em centavos válidos.",
    );
  }
  return estimatedValueCents - debtCents;
}

// Os campos numéricos da API expressam reais, com ponto decimal em versões que usam strings.
function catalogPriceCents(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const parts = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  return parts ? decimalPartsToCents(parts[1], parts[2]) : null;
}

export function vehicleTradePriceCents(
  vehicle: Pick<Vehicle, "price" | "preco_com_troca">,
): number | null {
  const base = catalogPriceCents(vehicle.price);
  if (base === null || base === 0) return null;
  if (vehicle.preco_com_troca == null) return base;
  const trade = catalogPriceCents(vehicle.preco_com_troca);
  return trade === 0 ? base : trade;
}

export const TRADE_PRICE_BANDS = [
  { id: "ate-60", label: "Até R$ 60 mil", maxCents: 6_000_000 },
  {
    id: "60-80",
    label: "Mais de R$ 60 mil até R$ 80 mil",
    maxCents: 8_000_000,
  },
  {
    id: "80-100",
    label: "Mais de R$ 80 mil até R$ 100 mil",
    maxCents: 10_000_000,
  },
  {
    id: "100-150",
    label: "Mais de R$ 100 mil até R$ 150 mil",
    maxCents: 15_000_000,
  },
  { id: "acima-150", label: "Acima de R$ 150 mil", maxCents: MAX_VALUE_CENTS },
] as const;

export type TradePriceBandId = (typeof TRADE_PRICE_BANDS)[number]["id"];

export function getTradeCategories(vehicles: readonly Vehicle[]): string[] {
  const categories = vehicles
    .filter((vehicle) => vehicleTradePriceCents(vehicle) !== null)
    .map(resolvedVehicleCategory);
  return [...new Set(categories.filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
}

export interface TradeVehicleFilters {
  equityCents: number | null;
  band?: TradePriceBandId;
  category?: string;
}

export interface TradeVehicleOption {
  vehicle: Vehicle;
  priceCents: number;
  changeCents: number | null;
  category: string;
}

export function selectTradeVehicles(
  vehicles: readonly Vehicle[],
  { equityCents, band, category }: TradeVehicleFilters,
): TradeVehicleOption[] {
  if (equityCents !== null && (!validCents(equityCents) || equityCents === 0))
    return [];
  const options: TradeVehicleOption[] = [];
  for (const vehicle of vehicles) {
    const priceCents = vehicleTradePriceCents(vehicle);
    if (priceCents === null) continue;
    if (
      band &&
      TRADE_PRICE_BANDS.find((range) => priceCents <= range.maxCents)?.id !==
        band
    )
      continue;
    const vehicleCategory = resolvedVehicleCategory(vehicle);
    if (category && vehicleCategory !== category) continue;
    const changeCents = equityCents === null ? null : equityCents - priceCents;
    if (changeCents !== null && changeCents <= 0) continue;
    options.push({
      vehicle,
      priceCents,
      changeCents,
      category: vehicleCategory,
    });
  }
  return options.sort(
    (left, right) =>
      left.priceCents - right.priceCents ||
      left.vehicle.name.localeCompare(right.vehicle.name, "pt-BR") ||
      String(left.vehicle.id).localeCompare(String(right.vehicle.id), "pt-BR", {
        numeric: true,
      }),
  );
}
