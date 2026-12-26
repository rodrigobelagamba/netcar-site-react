import {
  siteWhatsAppMessage,
  withVehicleRef,
  type VehicleWhatsAppRef,
} from "@/lib/whatsappMessages";

export const NEW_YEAR_CONFIG_URL = "/campaigns/ano-novo-2027.json";

// O arquivo público pode desligar a campanha, mas não antecipá-la ou prorrogá-la.
const START = "2026-12-26T09:00:00-03:00";
const SATURDAY_CLOSE = "2026-12-26T16:30:00-03:00";
const END = "2027-01-04T09:00:00-03:00";
export const NEW_YEAR_START_MS = Date.parse(START);
export const NEW_YEAR_END_MS = Date.parse(END);
const STORES_CLOSED_FROM_MS = Date.parse("2026-12-31T00:00:00-03:00");
const MIDNIGHT_MS = Date.parse("2027-01-01T00:00:00-03:00");
const DAY_MS = 86_400_000;

export function isNewYearEnabled(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const config = raw as Record<string, unknown>;
  return (
    config.id === "ano-novo-2027" &&
    config.enabled === true &&
    config.startsAt === START &&
    config.endsAt === END &&
    config.timezone === "America/Sao_Paulo"
  );
}

// Somente as opções de visita efetivamente disponíveis entre os dois feriados.
// Depois das 16h30 de sábado, a próxima visita é na segunda-feira.
const VISIT_WINDOWS = [
  [SATURDAY_CLOSE, ["hoje"]],
  ["2026-12-27T00:00:00-03:00", ["segunda"]],
  ["2026-12-28T00:00:00-03:00", ["amanha"]],
  ["2026-12-28T18:00:00-03:00", ["hoje", "amanha"]],
  ["2026-12-29T00:00:00-03:00", ["amanha"]],
  ["2026-12-29T18:00:00-03:00", ["hoje", "amanha"]],
  ["2026-12-30T00:00:00-03:00", ["amanha"]],
  ["2026-12-30T18:00:00-03:00", ["hoje", "retorno"]],
  [END, ["retorno"]],
] as const;
const visitWindows = VISIT_WINDOWS.map(([until, options]) => ({
  until: Date.parse(until),
  options,
}));

function visitWindow(now: number) {
  if (now < NEW_YEAR_START_MS) return undefined;
  return visitWindows.find(({ until }) => now < until);
}

export function getNewYearState(enabled: boolean, now: number) {
  const active = enabled && now >= NEW_YEAR_START_MS && now < NEW_YEAR_END_MS;
  // A ficha não pode prometer entrega no recesso, mesmo se o JSON demorar ou falhar.
  const storesClosed = now >= STORES_CLOSED_FROM_MS && now < NEW_YEAR_END_MS;
  const hasTurned = now >= MIDNIGHT_MS;
  const days = Math.ceil((MIDNIGHT_MS - now) / DAY_MS);
  const countdownBadge = !active
    ? ""
    : hasTurned
      ? "Feliz 2027!"
      : days === 1
        ? "Amanhã é 2027"
        : `Faltam ${days} dias para 2027`;

  return {
    active,
    showSaturdayHours: active && now < Date.parse(SATURDAY_CLOSE),
    storesClosed,
    visitDays: visitWindow(now)?.options,
    hasTurned,
    countdownBadge,
  };
}

// Durante a campanha, reveja o interruptor a cada minuto e atualize a
// contagem exatamente à meia-noite de Brasília, inclusive na virada.
export function nextNewYearCheck(now: number): number | null {
  if (now < NEW_YEAR_START_MS) {
    return Math.min(NEW_YEAR_START_MS - now, 2_147_483_647);
  }
  if (now >= NEW_YEAR_END_MS) return null;
  const toNewYear = MIDNIGHT_MS - now;
  const untilMidnight = toNewYear > 0 ? toNewYear % DAY_MS || DAY_MS : DAY_MS;
  const nextVisitChange = visitWindow(now)?.until ?? NEW_YEAR_END_MS;
  return Math.min(60_000, untilMidnight, nextVisitChange - now);
}

export function newYearWhatsAppMessages(options?: {
  vehicleLabel?: string;
  ref?: VehicleWhatsAppRef;
  filterSummary?: string;
}) {
  const label = options?.vehicleLabel?.trim();
  const filters = options?.filterSummary?.trim();

  return {
    homeIan: siteWhatsAppMessage(
      "quero ajuda do Ian para escolher meu carro para 2027.",
    ),
    homeTradeIn: siteWhatsAppMessage(
      "quero trocar de carro em 2027. Gostaria de saber quanto vale o meu na troca.",
    ),
    homeFinance: siteWhatsAppMessage(
      "quero simular a entrada e as parcelas de um seminovo para 2027.",
    ),
    homeTravel: siteWhatsAppMessage(
      "quero ver opções de carros para viajar em 2027.",
    ),
    stockHelp: siteWhatsAppMessage(
      filters
        ? `quero ajuda do Ian para comparar os carros que encontrei (${filters}).`
        : "quero ajuda do Ian para comparar os seminovos disponíveis para 2027.",
    ),
    stockTradeIn: siteWhatsAppMessage(
      "quero avaliar meu usado na troca por um seminovo do estoque.",
    ),
    homeVehicleInquiry: withVehicleRef(
      siteWhatsAppMessage(
        label
          ? `me interessei pelo ${label}. Quero saber se ainda está disponível e quais são as condições de compra.`
          : "quero saber mais sobre o carro em destaque.",
      ),
      options?.ref,
    ),
    vehicleInquiry: withVehicleRef(
      siteWhatsAppMessage(
        label
          ? `me interessei pelo ${label}. Quero saber as condições de troca e financiamento.`
          : "quero saber as condições de troca e financiamento de um seminovo.",
      ),
      options?.ref,
    ),
    ianGuide: siteWhatsAppMessage(
      "quero ajuda do Ian para encontrar um carro que caiba no meu orçamento em 2027.",
    ),
  };
}
