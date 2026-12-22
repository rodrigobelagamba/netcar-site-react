import {
  siteWhatsAppMessage,
  withVehicleRef,
  type VehicleWhatsAppRef,
} from "@/lib/whatsappMessages";

export interface NatalCampaignConfig {
  id: string;
  enabled: boolean;
  startsAt: string;
  endsAt: string;
  timezone: string;
  title: string;
}

export const NATAL_2026_CONFIG_URL = "/campaigns/natal-2026.json";
export const NATAL_2026_PREVIEW_STORAGE_KEY = "netcar_natal_2026_preview";

export const DEFAULT_NATAL_2026_CONFIG: NatalCampaignConfig = {
  id: "natal-2026",
  enabled: true,
  startsAt: "2026-11-30T00:00:00-03:00",
  endsAt: "2026-12-26T00:00:00-03:00",
  timezone: "America/Sao_Paulo",
  title: "Natal Netcar 2026",
};

const CHRISTMAS_DAY_ISO = "2026-12-25T00:00:00-03:00";

// O aviso fica até a reabertura, mesmo depois que a decoração sai à meia-noite.
export const NATAL_HOURS_START = "2026-12-22T00:00:00-03:00";
export const NATAL_HOURS_END = "2026-12-26T09:00:00-03:00";

export function isNatalHoursVisible(now: Date): boolean {
  const time = now.getTime();
  return time >= Date.parse(NATAL_HOURS_START) && time < Date.parse(NATAL_HOURS_END);
}

export function parseNatalCampaignConfig(raw: unknown): NatalCampaignConfig {
  if (!raw || typeof raw !== "object") {
    return DEFAULT_NATAL_2026_CONFIG;
  }

  const candidate = raw as Partial<NatalCampaignConfig>;
  return {
    id:
      typeof candidate.id === "string" && candidate.id.trim()
        ? candidate.id.trim()
        : DEFAULT_NATAL_2026_CONFIG.id,
    enabled:
      typeof candidate.enabled === "boolean"
        ? candidate.enabled
        : DEFAULT_NATAL_2026_CONFIG.enabled,
    startsAt:
      typeof candidate.startsAt === "string" && candidate.startsAt.trim()
        ? candidate.startsAt.trim()
        : DEFAULT_NATAL_2026_CONFIG.startsAt,
    endsAt:
      typeof candidate.endsAt === "string" && candidate.endsAt.trim()
        ? candidate.endsAt.trim()
        : DEFAULT_NATAL_2026_CONFIG.endsAt,
    timezone:
      typeof candidate.timezone === "string" && candidate.timezone.trim()
        ? candidate.timezone.trim()
        : DEFAULT_NATAL_2026_CONFIG.timezone,
    title:
      typeof candidate.title === "string" && candidate.title.trim()
        ? candidate.title.trim()
        : DEFAULT_NATAL_2026_CONFIG.title,
  };
}

export type NatalPreviewOverride = "on" | "off" | null;

export function readNatalPreviewOverride(
  search?: string,
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null,
): NatalPreviewOverride {
  const query =
    search !== undefined
      ? search
      : typeof window !== "undefined"
        ? window.location.search
        : "";

  const params = new URLSearchParams(query);
  const rawParam = params.get("natal")?.trim().toLowerCase();

  if (rawParam === "1" || rawParam === "true" || rawParam === "on") {
    try {
      storage?.setItem(NATAL_2026_PREVIEW_STORAGE_KEY, "on");
    } catch {
      // sessionStorage pode estar indisponível em navegação restrita
    }
    return "on";
  }

  if (rawParam === "0" || rawParam === "false" || rawParam === "off") {
    try {
      storage?.removeItem(NATAL_2026_PREVIEW_STORAGE_KEY);
    } catch {
      // ignora erro de storage
    }
    return "off";
  }

  try {
    const saved = storage?.getItem(NATAL_2026_PREVIEW_STORAGE_KEY);
    if (saved === "on") return "on";
  } catch {
    // ignora erro de storage
  }

  return null;
}

export function isNatalCampaignActive(
  config: NatalCampaignConfig,
  now: Date = new Date(),
  override: NatalPreviewOverride = null,
): boolean {
  if (override === "off") return false;
  if (override === "on") return true;
  if (!config.enabled) return false;

  const startMs = Date.parse(config.startsAt);
  const endMs = Date.parse(config.endsAt);
  const nowMs = now.getTime();

  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || !Number.isFinite(nowMs)) {
    return false;
  }

  return nowMs >= startMs && nowMs < endMs;
}

/**
 * Calcula dias corridos restantes até o dia 25/12 no fuso de Brasília.
 * Retorna 0 no próprio dia de Natal (25/12) e null após o Natal.
 */
export function getDaysUntilChristmas(now: Date = new Date()): number | null {
  const christmasStart = Date.parse(CHRISTMAS_DAY_ISO);
  const boxingDayStart = Date.parse("2026-12-26T00:00:00-03:00");
  const nowMs = now.getTime();

  if (!Number.isFinite(nowMs) || nowMs >= boxingDayStart) {
    return null;
  }
  if (nowMs >= christmasStart) {
    return 0;
  }

  const diffDays = Math.ceil((christmasStart - nowMs) / (1000 * 60 * 60 * 24));
  return Math.max(1, diffDays);
}

export function formatChristmasCountdownBadge(now: Date = new Date()): string {
  const days = getDaysUntilChristmas(now);
  if (days === null) return "Especial de Natal Netcar";
  if (days === 0) return "Feliz Natal · Loja fechada";
  if (days === 1) return "Véspera de Natal · Loja fechada";
  if (days <= 7) return `Últimos ${days} dias antes do Natal`;
  return `Faltam ${days} dias para o Natal`;
}

/**
 * Mensagens comerciais de Natal para qualificar leads no WhatsApp do Ian.
 * Sem prometer benefícios comerciais não aprovados: foco em agilidade,
 * troca, simulação de financiamento e carro pronto para as festas.
 */
export function natalWhatsAppMessages(options?: {
  vehicleLabel?: string;
  ref?: VehicleWhatsAppRef;
  filterSummary?: string;
}) {
  const label = options?.vehicleLabel?.trim();
  const filterSummary = options?.filterSummary?.trim();
  const withRef = (msg: string) => withVehicleRef(msg, options?.ref);

  return {
    homeIan: siteWhatsAppMessage(
      "estou vendo o Especial de Natal da Netcar e quero falar com o Ian para escolher meu carro antes das festas.",
    ),
    homeTradeIn: siteWhatsAppMessage(
      "estou no Especial de Natal da Netcar e quero avaliar meu carro na troca com o Ian para passar o Natal de carro novo.",
    ),
    homeFinance: siteWhatsAppMessage(
      "estou no Especial de Natal da Netcar e quero simular entrada e parcelas com o Ian para sair de carro antes do Natal.",
    ),
    homeTravel: siteWhatsAppMessage(
      "estou procurando um seminovo revisado para viajar no Natal e fim de ano. Quero ajuda do Ian para ver opções.",
    ),
    stockHelp: siteWhatsAppMessage(
      filterSummary
        ? `estou vendo o estoque de Natal da Netcar (${filterSummary}) e quero ajuda do Ian para encontrar a melhor opção.`
        : "estou vendo o estoque de Natal da Netcar e quero que o Ian me indique as melhores opções disponíveis antes das festas.",
    ),
    stockTradeIn: siteWhatsAppMessage(
      "estou vendo o estoque de Natal da Netcar e quero avaliar meu usado na troca com o Ian.",
    ),
    vehicleInquiry: withRef(
      siteWhatsAppMessage(
        label
          ? `vi o ${label} no Especial de Natal da Netcar e quero falar com o Ian sobre condições de troca ou financiamento antes do Natal.`
          : "estou vendo um seminovo no Especial de Natal da Netcar e quero falar com o Ian sobre condições antes das festas.",
      ),
    ),
    ianGiftGuide: siteWhatsAppMessage(
      "quero falar com o Ian no WhatsApp para montar opções de seminovos dentro do que eu procuro neste Natal.",
    ),
  };
}
