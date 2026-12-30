import navigation from "./navigation.json";
import regionalFocusJson from "./regional-focus.json";
import type { CitySeoPage, LandingSeoPage } from "./types";

type CityLink = Pick<CitySeoPage, "slug" | "name" | "distanceKm" | "priorityMarket">;
type LandingLink = Pick<LandingSeoPage,
  "slug" | "name" | "type" | "filters" | "count" | "indexable" | "footerPriority"
>;

export const cityPages: CityLink[] = navigation.cities;
export const landingPages = navigation.landings as LandingLink[];

export const priorityLandingPages = landingPages.filter(
  (landing) => landing.indexable && landing.footerPriority,
);
export const priorityCityPages = cityPages.filter(
  (city) => city.priorityMarket,
);

const regionalInventorySlugs = regionalFocusJson.inventorySlugs;

/** Seleções úteis nas páginas locais; só entram quando há estoque indexável. */
export const regionalInventoryPages = regionalInventorySlugs
  .map((slug) => landingPages.find((landing) => landing.slug === slug))
  .filter((landing): landing is LandingLink =>
    Boolean(landing?.indexable && landing.count > 0),
  );

/** Foco de aquisição regional compartilhado com o HTML dos hubs de estoque. */
export const nearbyPriorityCityPages = regionalFocusJson.citySlugs
  .map((slug) => cityPages.find((city) => city.slug === slug))
  .filter((city): city is CityLink => Boolean(city));
