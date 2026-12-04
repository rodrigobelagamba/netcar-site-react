export function isPriceSelection(type) {
  return ["faixa", "categoria", "combustivel"].includes(type);
}

export function verifiedStock(query) {
  // O bootstrap da vitrine usa dataUpdatedAt = 0. Dados de uma consulta bem-sucedida
  // podem ser reutilizados da mesma sessão enquanto a revalidação está em andamento.
  return query.dataUpdatedAt > 0 && !query.isPlaceholderData && !query.isError ? query.data : undefined;
}

export function priceSelectionSearch(filters) {
  const search = {};
  for (const field of ["categoria", "cambio", "combustivel", "precoMin", "precoMax"]) {
    if (filters[field] != null && filters[field] !== "") search[field] = String(filters[field]);
  }
  return { ...search, ordem: "preco-asc", disponiveis: "1" };
}

export function priceSelectionPath(filters) {
  return `/seminovos?${new URLSearchParams(priceSelectionSearch(filters))}`;
}

/** Preço anunciado em reais, com o ID de estoque como desempate estável entre vitrines. */
export function compareStockPrice(left, right) {
  return Number(left.price ?? left.valor) - Number(right.price ?? right.valor)
    || String(left.id).localeCompare(String(right.id), "en", { numeric: true });
}

/** O filtro geral Automático abrange CVT. Uma busca explícita por CVT continua específica. */
export function isAutomaticFamilyFilter(value) {
  return /^automatic[oa]$/i.test(String(value ?? "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
}

export function isAutomaticTransmission(value) {
  return /automatic|cvt/i.test(String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
}
