import { ArrowUpRight, MessageCircle, Repeat2 } from "lucide-react";
import { useWhatsAppQuery } from "@/catalog/queries/useSiteQuery";
import {
  buildWhatsAppUrl,
  DEFAULT_SALES_WHATSAPP,
  type VehicleWhatsAppRef,
} from "@/lib/whatsappMessages";
import { useNewYearCampaign } from "./NewYearContext";
import { newYearWhatsAppMessages } from "./config";

export function NewYearBadge() {
  const { active, countdownBadge } = useNewYearCampaign();
  if (!active) return null;
  return <span className="new-year-countdown">{countdownBadge}</span>;
}

export function NewYearStockRibbon({
  filterSummary,
}: {
  filterSummary?: string;
}) {
  const { active } = useNewYearCampaign();
  const { data: whatsapp } = useWhatsAppQuery();
  if (!active) return null;

  const number = whatsapp?.numero?.trim() || DEFAULT_SALES_WHATSAPP;
  const messages = newYearWhatsAppMessages({ filterSummary });

  return (
    <section
      aria-label="Ano Novo Netcar"
      className="new-year-stock mb-5 flex flex-col gap-3 py-4 lg:flex-row lg:items-center lg:justify-between"
    >
      <div>
        <NewYearBadge />
        <h2 className="mt-1 text-lg font-bold leading-tight sm:text-xl">
          Qual carro cabe no seu orçamento?
        </h2>
        <p className="mt-1 text-sm text-[#495159]">
          Compare modelos e preços com o Ian pelo WhatsApp.
        </p>
      </div>
      <div className="flex flex-wrap gap-2 lg:shrink-0">
        <a
          href={buildWhatsAppUrl(number, messages.stockHelp)}
          target="_blank"
          rel="noopener noreferrer"
          data-wa-source="seminovos_ano_novo_ribbon"
          data-wa-intent="stock_help"
          className="inline-flex min-h-11 flex-auto items-center justify-center gap-1.5 rounded-xl bg-[#087A37] text-white px-3 text-sm font-bold hover:bg-[#066430]"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          Comparar carros
        </a>
        <a
          href={buildWhatsAppUrl(number, messages.stockTradeIn)}
          target="_blank"
          rel="noopener noreferrer"
          data-wa-source="seminovos_ano_novo_trade"
          data-wa-intent="trade_in"
          className="inline-flex min-h-11 flex-auto items-center justify-center gap-1.5 new-year-secondary rounded-xl px-3 text-sm font-bold"
        >
          <Repeat2 className="h-4 w-4" aria-hidden="true" />
          Avaliar meu usado
        </a>
      </div>
    </section>
  );
}

export function NewYearVehicleCallout({
  vehicleId,
  vehicleLabel,
  waRef,
  isSold,
}: {
  vehicleId?: string;
  vehicleLabel: string;
  waRef?: VehicleWhatsAppRef;
  isSold: boolean;
}) {
  const { active } = useNewYearCampaign();
  const { data: whatsapp } = useWhatsAppQuery();
  if (!active || isSold) return null;

  const href = buildWhatsAppUrl(
    whatsapp?.numero?.trim() || DEFAULT_SALES_WHATSAPP,
    newYearWhatsAppMessages({ vehicleLabel, ref: waRef }).vehicleInquiry,
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-wa-source="detalhe_ano_novo_callout"
      data-wa-intent="vehicle_inquiry"
      data-wa-vehicle-id={vehicleId}
      data-wa-vehicle-name={vehicleLabel}
      className="new-year-vehicle"
    >
      <NewYearBadge />
      <h2>
        Comece o ano <strong>de carro novo!</strong>
      </h2>
      <span className="new-year-contact">
        Ver condições no WhatsApp
        <ArrowUpRight size={14} aria-hidden="true" />
      </span>
    </a>
  );
}
