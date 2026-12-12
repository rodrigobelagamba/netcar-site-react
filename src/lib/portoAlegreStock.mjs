import { compareGalleryThenPrice } from "./stockPriceSelection.mjs";

export const PORTO_ALEGRE_STOCK_GROUPS = [
  {
    id: "ate-60-mil",
    title: "Carros até R$ 60 mil",
    shortLabel: "Até R$ 60 mil",
    filters: { precoMax: 60000 },
  },
  {
    id: "automaticos",
    title: "Automáticos e CVT",
    shortLabel: "Automáticos",
    filters: { cambio: "Automatico" },
  },
  {
    id: "suv",
    title: "SUVs",
    shortLabel: "SUVs",
    filters: { categoria: "SUV" },
  },
];

export function selectPortoAlegreStock(vehicles, matchesFilters) {
  const available = vehicles
    .filter((vehicle) => {
      const price = Number(vehicle.price ?? vehicle.valor);
      return vehicle.id != null && Number.isFinite(price) && price > 0;
    })
    .sort(compareGalleryThenPrice);
  const unique = new Map();
  for (const vehicle of available) {
    const id = String(vehicle.id);
    if (!unique.has(id)) unique.set(id, vehicle);
  }

  const shown = new Set();
  return PORTO_ALEGRE_STOCK_GROUPS.map((group) => {
    const eligible = [...unique.values()].filter((vehicle) =>
      matchesFilters(vehicle, group.filters),
    );
    const fresh = eligible.filter((vehicle) => !shown.has(String(vehicle.id)));
    const previouslyShown = eligible.filter((vehicle) =>
      shown.has(String(vehicle.id)),
    );
    const selected = [...fresh, ...previouslyShown]
      .slice(0, 3)
      .sort(compareGalleryThenPrice);
    for (const vehicle of selected) shown.add(String(vehicle.id));
    return { ...group, vehicles: selected };
  });
}
