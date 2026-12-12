import { isAutomaticTransmission } from "./stockPriceSelection.mjs";
import { matchesLandingModel } from "./landingModelMatch.mjs";
import stats from "../data/seo/regional-sales.json" with { type: "json" };

const family = (text) => String(text ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const regionalNames = Object.fromEntries(
  Object.values(stats.cities).flatMap((row) => row.models.map((name) => [family(name), name])),
);
function matches(v, model) {
  if (model === "ONIX" && /ONIX(?:SEDAN)?PLUS/.test(family(v.modelo))) return false;
  return matchesLandingModel(v.modelo, regionalNames[model] ?? model, v.marca);
}
const months = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
function period(iso) {
  const [year, month] = iso.split("-");
  return months[Number(month) - 1] + "/" + year;
}

// Datas explícitas permitem trocar o agregado no próximo ciclo sem anunciar números "de hoje".
export function regionalOffer(city, pages, existingLinks = []) {
  const record = stats.cities[city.slug];
  const models = (record?.models ?? []).map(family).filter(Boolean);
  const links = pages.filter((page) => !existingLinks.includes(page.slug) && page.indexable && page.count > 0 && (
    (page.type === "modelo" && models.includes(family(page.filters?.modelo))) ||
    (city.slug === "porto-alegre" && page.slug === "byd")
  ));
  return {
    models,
    names: Object.fromEntries(models.map((m) => [m, regionalNames[m]])),
    links,
    history: record && record.sales >= 10
      ? `De ${period(stats.from)} a ${period(stats.to)}, vendemos ${record.sales} carros para clientes de ${city.name}. Em ${record.tradeIns} dessas vendas, um usado entrou na troca.`
      : "",
    tradeText: `quero avaliar meu usado na troca por um seminovo. Vi as opções para ${city.name}.`,
  };
}

// Recebe o estoque com foto na ordem de recomendação da loja.
// Mantém uma opção de entrada ao lado dos modelos vendidos e SUVs para troca.
export function regionalStock(ordered, models) {
  const remaining = new Map(ordered.map((v) => [String(v.id), v]));
  const result = [];
  function take(predicate) {
    const car = [...remaining.values()].find(predicate);
    if (car) {
      remaining.delete(String(car.id));
      result.push(car);
    }
  }
  const preferred = (v) => family(v.categoria) === "SUV" && Number(v.price ?? v.valor) > 80000
    && Number(v.price ?? v.valor) <= 120000 && isAutomaticTransmission(v.cambio);
  take((v) => preferred(v) && models.some((model) => matches(v, model)));
  for (const model of models) {
    if (result.length >= 2) break;
    if (!result.some((v) => matches(v, model))) {
      take((v) => matches(v, model));
    }
  }
  while (result.length < 4 && remaining.size) {
    const previous = result.length;
    take(preferred);
    if (result.length === previous) take(() => true);
  }
  take((v) => Number(v.price ?? v.valor) <= 80000 && isAutomaticTransmission(v.cambio));
  return result.concat([...remaining.values()]);
}
