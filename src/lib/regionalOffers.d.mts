import type { CitySeoPage, LandingSeoPage } from "../data/seo/types";

type RegionalLink = Pick<LandingSeoPage, "slug" | "type" | "name" | "filters" | "count" | "indexable">;

export function regionalOffer(city: CitySeoPage, pages: RegionalLink[], existingLinks?: string[]): {
  models: string[];
  names: Record<string, string>;
  links: RegionalLink[];
  album: {
    title: string;
    href: string;
    photos: {
      href: string;
      src: string;
      date: string;
      label: string;
      style: { left: string; top: string; width: string; height: string };
    }[];
  } | null;
  history: string;
  tradeDescription: string;
  tradeText: string;
};
export function regionalStock<T extends { id: string | number }>(ordered: T[], models: string[]): T[];
