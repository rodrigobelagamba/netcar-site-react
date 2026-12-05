import type { LandingSeoFilters } from "../data/seo/types";

type StockRow = {
  id: string | number;
  price?: number;
  valor?: string | number;
};
type StockGroup = {
  id: string;
  title: string;
  shortLabel: string;
  filters: LandingSeoFilters;
};

export const PORTO_ALEGRE_STOCK_GROUPS: readonly StockGroup[];

export function selectPortoAlegreStock<T extends StockRow>(
  vehicles: readonly T[],
  matchesFilters: (vehicle: T, filters: LandingSeoFilters) => boolean,
): Array<StockGroup & { vehicles: T[] }>;
