import type { LandingSeoFilters } from "../data/seo/types";

type PriceRow = { id: number | string; price?: number; valor?: number | string };
export function verifiedStock<T>(query: {
  data?: T; dataUpdatedAt: number; isPlaceholderData: boolean; isError: boolean;
}): T | undefined;
export function compareStockPrice(left: PriceRow, right: PriceRow): number;
export function isGalleryFirstLanding(slug?: string): boolean;
export function hasStockGallery(vehicle: {
  imagens_site?: { tem_fotos?: number | string; galeria?: string[] };
  have_galery?: number | string;
  seoHasStockGallery?: boolean;
}): boolean;
export function compareGalleryThenPrice(left: PriceRow, right: PriceRow): number;
export function isAutomaticFamilyFilter(value: unknown): boolean;
export function isAutomaticTransmission(value: unknown): boolean;
export function isPriceSelection(type: string): boolean;
export function priceSelectionSearch(filters: LandingSeoFilters): {
  categoria?: string; cambio?: string; combustivel?: string;
  precoMin?: string; precoMax?: string; ordem: "preco-asc"; disponiveis: "1";
};
export function priceSelectionPath(filters: LandingSeoFilters): string;
