import { MessageCircleMore } from "lucide-react";
import { formatWhatsAppNumber } from "@/lib/formatters";
import {
  buildWhatsAppUrl,
  siteWhatsAppMessage,
  withVehicleRef,
  type VehicleWhatsAppRef,
} from "@/lib/whatsappMessages";

interface VehicleWhatsAppShortcutsProps {
  vehicleId: string;
  vehicleLabel: string;
  price: number;
  phone?: string;
  pending: boolean;
  waRef: VehicleWhatsAppRef;
}

/** Perguntas rápidas antes do simulador. A delegação global anexa uma referência por clique. */
export function VehicleWhatsAppShortcuts({
  vehicleId,
  vehicleLabel,
  price,
  phone,
  pending,
  waRef,
}: VehicleWhatsAppShortcutsProps) {
  if (!vehicleId || !vehicleLabel.trim() || !Number.isFinite(price) || price <= 0) return null;
  // Reservar espaço enquanto o número é carregado evita deslocar o primeiro toque.
  if (pending) return <div aria-hidden="true" className="h-[70px] sm:hidden" />;
  const number = formatWhatsAppNumber(phone ?? "");
  if (!/^55\d{10,11}$/.test(number)) return null;

  const actions = [
    {
      intent: "vehicle_inquiry",
      label: "Está disponível?",
      message: `quero confirmar se o ${vehicleLabel} ainda está disponível.`,
      style: "border-[#087A37] bg-[#087A37] text-white hover:bg-[#075E54]",
    },
    {
      intent: "simulate_finance",
      label: "Qual a parcela?",
      message: `quero consultar as parcelas do financiamento do ${vehicleLabel} e comparar opções de entrada e prazo.`,
      style: "border-[#087A37] bg-white text-[#076832] hover:bg-[#EAF7F0]",
    },
  ];

  return (
    <div role="group" aria-label="Pergunte pelo WhatsApp" className="w-full sm:hidden">
      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#365565]">
        <MessageCircleMore aria-hidden="true" className="h-4 w-4 text-[#087A37]" />
        Pergunte pelo WhatsApp
      </p>
      <div className="grid grid-cols-2 gap-2">
        {actions.map(({ intent, label, message, style }) => (
          <a
            key={intent}
            href={buildWhatsAppUrl(number, withVehicleRef(siteWhatsAppMessage(message), waRef))}
            target="_blank"
            rel="noopener noreferrer"
            data-wa-source="detalhe_mobile"
            data-wa-intent={intent}
            data-wa-vehicle-id={vehicleId}
            data-wa-vehicle-name={vehicleLabel}
            aria-label={`${label} Perguntar pelo WhatsApp sobre o ${vehicleLabel}`}
            className={`inline-flex min-h-12 items-center justify-center rounded-xl border px-2 py-2 text-center text-[13px] font-bold leading-tight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087A37] ${style}`}
          >
            {label}
          </a>
        ))}
      </div>
    </div>
  );
}
