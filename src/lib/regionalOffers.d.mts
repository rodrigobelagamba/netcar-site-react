import type { CitySeoPage, LandingSeoPage } from "../data/seo/types";

export function regionalOffer(city: CitySeoPage, pages: LandingSeoPage[], existingLinks?: string[]): {
  models: string[];
  names: Record<string, string>;
  links: LandingSeoPage[];
  history: string;
  tradeText: string;
};
export function regionalStock<T extends { id: string | number }>(ordered: T[], models: string[]): T[];
