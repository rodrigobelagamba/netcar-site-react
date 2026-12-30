import citiesJson from "./cities.json";
import type { CitySeoPage } from "./types";

// Módulos separados permitem ao build carregar artigos e páginas editoriais
// somente nas rotas que os usam, preservando a API pública deste arquivo.
export { blogPosts, getBlogPost } from "./blog";
export { contentPages, getContentPage } from "./content";

export const cityPages = citiesJson as CitySeoPage[];
export { landingPages, getLandingPage, getRelatedLandingPages } from "./landings";
export { matchesLandingFilters } from "./filters";
export {
  priorityLandingPages,
  priorityCityPages,
  regionalInventoryPages,
  nearbyPriorityCityPages,
} from "./navigation";

export function getCityPage(slug: string): CitySeoPage | undefined {
  return cityPages.find((city) => city.slug === slug);
}

export function getRelatedCityPages(slug: string): CitySeoPage[] {
  const city = getCityPage(slug);
  if (!city) return [];

  const bySlug = new Map(cityPages.map((item) => [item.slug, item]));
  return city.relatedSlugs
    .map((relatedSlug) => bySlug.get(relatedSlug))
    .filter((related): related is CitySeoPage => Boolean(related));
}
