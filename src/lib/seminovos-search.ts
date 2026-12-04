import { priceSelectionSearch } from "./stockPriceSelection.mjs";

export const emptySeminovosSearch = {
  busca: undefined,
  marca: undefined,
  modelo: undefined,
  precoMin: undefined,
  precoMax: undefined,
  anoMin: undefined,
  anoMax: undefined,
  cambio: undefined,
  combustivel: undefined,
  cor: undefined,
  categoria: undefined,
} as const;

export const automaticSeminovosSearch = {
  ...emptySeminovosSearch,
  ...priceSelectionSearch({ cambio: "Automatico" }),
};
