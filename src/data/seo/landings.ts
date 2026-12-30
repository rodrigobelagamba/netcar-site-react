import landingsJson from "./landings.json";
import type { LandingSeoPage } from "./types";

// O conteúdo completo só é necessário nas páginas de seleção de estoque.
export const landingPages = landingsJson as LandingSeoPage[];

export function getLandingPage(slug: string): LandingSeoPage | undefined {
  return landingPages.find((l) => l.slug === slug);
}

export function getRelatedLandingPages(slug: string): LandingSeoPage[] {
  const landing = getLandingPage(slug);
  if (!landing) return [];
  const bySlug = new Map(landingPages.map((item) => [item.slug, item]));
  return landing.relatedSlugs
    .map((relatedSlug) => bySlug.get(relatedSlug))
    .filter((item): item is LandingSeoPage => Boolean(item));
}
