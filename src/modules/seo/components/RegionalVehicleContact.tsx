import { MessageCircle } from "lucide-react";
import type { Vehicle } from "@/catalog/endpoints/vehicles";
import { openWhatsApp, trackRegionalCtaClick } from "@/lib/analytics";
import { vehicleWhatsAppRef } from "@/lib/vehicleWhatsAppRef";
import {
  buildWhatsAppUrl,
  siteWhatsAppMessage,
  withVehicleRef,
} from "@/lib/whatsappMessages";

export function stockLabel(vehicle: Vehicle) {
  return [vehicle.marca, vehicle.modelo || vehicle.name, vehicle.year]
    .filter(Boolean)
    .join(" ");
}

function vehicleLine(vehicle: Vehicle) {
  return withVehicleRef(stockLabel(vehicle), vehicleWhatsAppRef(vehicle));
}

const contactClass =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#087A37] px-3 py-2 text-sm font-bold text-white hover:bg-[#075E54]";

export function RegionalVehicleTrade({
  vehicle,
  phone,
  city,
}: {
  vehicle: Vehicle;
  phone: string;
  city: string;
}) {
  const label = stockLabel(vehicle);
  return (
    <details className="mt-2 rounded-2xl bg-[#edf6f3] px-3 text-sm text-[#00283C]">
      <summary className="min-h-11 cursor-pointer py-3 text-center font-semibold">
        Dar meu usado na troca<span className="sr-only"> por {label}</span>
      </summary>
      <form
        className="space-y-3 pb-3"
        onSubmit={(event) => {
          event.preventDefault();
          // Os dados do usado ficam no formulário até a pessoa abrir o WhatsApp.
          const inputs = new FormData(event.currentTarget);
          const used = ["modelo", "ano"]
            .map((key) => String(inputs.get(key) ?? "").trim())
            .filter(Boolean)
            .join(" ");
          const message = [
            siteWhatsAppMessage(
              "quero avaliar meu usado na troca pelo carro abaixo.",
            ),
            vehicleLine(vehicle),
            used && `Meu usado: ${used}`,
            `Página consultada: ${city}`,
          ]
            .filter(Boolean)
            .join("\n");
          trackRegionalCtaClick("stock_trade_whatsapp");
          openWhatsApp(buildWhatsAppUrl(phone, message), {
            source: "regional_stock",
            intent: "trade_in",
            vehicleId: vehicle.id,
            vehicleName: label,
          });
        }}
      >
        <p>Os dados do usado são opcionais. A proposta depende de vistoria.</p>
        <div className="grid grid-cols-[1fr_5rem] gap-2">
          <label className="min-w-0">
            Modelo do usado
            <input
              name="modelo"
              maxLength={60}
              autoComplete="off"
              placeholder="Ex. Onix LT"
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 text-base"
            />
          </label>
          <label>
            Ano
            <input
              name="ano"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              pattern="[0-9]{4}"
              title="Use quatro dígitos para o ano"
              placeholder="2021"
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 text-base"
            />
          </label>
        </div>
        <button type="submit" className={contactClass}>
          <MessageCircle aria-hidden="true" className="h-4 w-4" />
          Avaliar no WhatsApp
        </button>
      </form>
    </details>
  );
}

export function PortoAlegreVisit({
  selected,
  phone,
}: {
  selected: Vehicle[];
  phone: string;
}) {
  const [first, second] = selected;
  if (!first) return null;
  const message = [
    siteWhatsAppMessage(
      "vi a página da Netcar para Porto Alegre. Quero confirmar a disponibilidade, o endereço e o horário para uma visita em Esteio.",
    ),
    ...selected.map(vehicleLine),
  ].join("\n");
  return (
    <div className="mt-2 space-y-2 rounded-2xl bg-[#edf6f3] p-3 text-sm text-[#00283C]">
      <p aria-live="polite">
        Você escolheu <strong>{stockLabel(first)}</strong>
        {second ? (
          <>
            {" "}
            e <strong>{stockLabel(second)}</strong>.
          </>
        ) : (
          ". Você pode escolher mais um."
        )}
      </p>
      <a
        href={buildWhatsAppUrl(phone, message)}
        target="_blank"
        rel="noopener noreferrer"
        data-wa-source="regional_stock"
        data-wa-intent="schedule_visit"
        data-wa-vehicle-id={first.id}
        data-wa-vehicle-name={stockLabel(first)}
        data-regional-action={
          second ? "stock_visit_pair" : "stock_visit_single"
        }
        className={contactClass}
      >
        <MessageCircle aria-hidden="true" className="h-4 w-4" />
        Consultar no WhatsApp
      </a>
    </div>
  );
}
