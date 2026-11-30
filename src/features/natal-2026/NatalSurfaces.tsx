import { ArrowRight, Gift, MessageCircle, Repeat2, Sparkles } from "lucide-react";
import { useWhatsAppQuery } from "@/catalog/queries/useSiteQuery";
import {
  buildWhatsAppUrl,
  DEFAULT_SALES_WHATSAPP,
  type VehicleWhatsAppRef,
} from "@/lib/whatsappMessages";
import { useNatalCampaign } from "./NatalContext";
import { natalWhatsAppMessages } from "./config";
import {
  NatalGoldTreeIcon,
  NatalLightsGarland,
} from "./NatalDecorations";

/**
 * Faixa natalina de alta conversão para o topo do estoque (/seminovos).
 * Direciona leads direto pro Ian no WhatsApp com contexto de filtros/troca.
 */
export function NatalStockRibbon({
  filterSummary,
}: {
  filterSummary?: string;
}) {
  const { active, countdownBadge } = useNatalCampaign();
  const { data: whatsapp } = useWhatsAppQuery();

  if (!active) return null;

  const whatsappNumber = whatsapp?.numero?.trim() || DEFAULT_SALES_WHATSAPP;
  const messages = natalWhatsAppMessages({ filterSummary });
  const stockIanHref = buildWhatsAppUrl(whatsappNumber, messages.stockHelp);
  const tradeIanHref = buildWhatsAppUrl(whatsappNumber, messages.stockTradeIn);

  return (
    <section
      aria-label="Especial de Natal Netcar"
      className="relative mb-5 overflow-hidden rounded-2xl border border-[#D4AF37]/45 bg-gradient-to-br from-[#00283C] via-[#00344C] to-[#0A1F33] text-white shadow-[0_12px_32px_rgba(0,40,60,0.22)]"
    >
      {/* Linha festiva vermelha e dourada no topo + cordão de luzes piscando */}
      <div className="h-1 w-full bg-gradient-to-r from-[#B91C1C] via-[#F5D061] to-[#B91C1C]" />
      <NatalLightsGarland variant="card" className="-mt-0.5" />

      <div className="pointer-events-none absolute -right-12 -bottom-16 h-44 w-44 rounded-full bg-[#B91C1C]/20 blur-3xl" />
      <div className="pointer-events-none absolute -left-12 top-6 h-40 w-40 rounded-full bg-[#D4AF37]/15 blur-3xl" />

      <div className="relative z-10 flex flex-col gap-4 px-4 pb-5 pt-1 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3.5 max-w-2xl">
          <div className="hidden sm:flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#F5D061]/35 bg-white/10">
            <NatalGoldTreeIcon className="h-8 w-8" />
          </div>
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5D061]/40 bg-[#B91C1C]/85 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#FEF3C7]">
              <Sparkles className="h-3 w-3 text-[#FDE047]" aria-hidden="true" />
              {countdownBadge}
            </span>
            <h2 className="mt-2 text-lg font-black leading-snug text-white sm:text-xl">
              Quer passar o Natal de carro novo? O Ian separa as melhores opções pra você.
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-white/80 sm:text-sm">
              Diga no WhatsApp a faixa de valor ou o seu carro da troca — o Ian agiliza tudo na hora e encaminha para nossa equipe em Esteio.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row lg:shrink-0">
          <a
            href={stockIanHref}
            target="_blank"
            rel="noopener noreferrer"
            data-wa-source="seminovos_natal_ribbon"
            data-wa-intent="stock_help"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2.5 text-sm font-black text-white shadow-[0_8px_22px_rgba(22,163,74,0.35)] transition-all hover:bg-[#15803D] hover:-translate-y-0.5"
          >
            <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Chamar o Ian no WhatsApp</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </a>
          <a
            href={tradeIanHref}
            target="_blank"
            rel="noopener noreferrer"
            data-wa-source="seminovos_natal_trade"
            data-wa-intent="trade_in"
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#F5D061]/45 bg-white/10 px-4 py-2.5 text-xs font-bold text-[#FEF9C3] transition-colors hover:bg-white/16 sm:text-sm"
          >
            <Repeat2 className="h-4 w-4 shrink-0 text-[#F5D061]" aria-hidden="true" />
            <span>Avaliar troca de Natal</span>
          </a>
        </div>
      </div>
    </section>
  );
}

/**
 * Chamada natalina compacta para a ficha do veículo (/veiculo/$slug).
 * REGRA: nunca renderizar quando o veículo já foi vendido (isSold === true).
 */
export function NatalVehicleCallout({
  vehicleId,
  vehicleLabel,
  waRef,
  isSold = false,
}: {
  vehicleId?: string;
  vehicleLabel: string;
  waRef?: VehicleWhatsAppRef;
  isSold?: boolean;
}) {
  const { active, countdownBadge } = useNatalCampaign();
  const { data: whatsapp } = useWhatsAppQuery();

  if (!active || isSold) return null;

  const whatsappNumber = whatsapp?.numero?.trim() || DEFAULT_SALES_WHATSAPP;
  const href = buildWhatsAppUrl(
    whatsappNumber,
    natalWhatsAppMessages({ vehicleLabel, ref: waRef }).vehicleInquiry,
  );

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/50 bg-gradient-to-r from-[#00283C] via-[#043750] to-[#00283C] p-3.5 text-white shadow-md">
      <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-[#B91C1C]/30 blur-2xl" />
      <div className="relative z-10 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#B91C1C]/90 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#FEF3C7]">
            <Gift className="h-3 w-3 text-[#FDE047]" aria-hidden="true" />
            {countdownBadge}
          </span>
          <NatalGoldTreeIcon className="h-5 w-5" />
        </div>
        <p className="text-xs font-medium leading-relaxed text-white/90 sm:text-[13px]">
          <strong className="font-extrabold text-[#FEF08A]">
            Imagine este carro na garagem neste Natal.
          </strong>{" "}
          Fale direto com o Ian para simular parcelas ou avaliar seu usado na troca.
        </p>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          data-wa-source="detalhe_natal_callout"
          data-wa-intent="vehicle_inquiry"
          data-wa-vehicle-id={vehicleId ? String(vehicleId) : undefined}
          data-wa-vehicle-name={vehicleLabel}
          className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-3.5 py-2 text-xs font-black text-white shadow-[0_6px_16px_rgba(22,163,74,0.32)] transition-all hover:bg-[#15803D] sm:text-sm"
        >
          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Chamar o Ian sobre este carro</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
