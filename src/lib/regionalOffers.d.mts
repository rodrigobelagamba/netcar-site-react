import type { CitySeoPage, LandingSeoPage } from "../data/seo/types";

export function regionalOffer(city: CitySeoPage, pages: LandingSeoPage[], existingLinks?: string[]): {
  models: string[];
  names: Record<string, string>;
  links: LandingSeoPage[];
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
