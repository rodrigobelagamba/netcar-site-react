import { useEffect, useState } from "react";
import { usePublishedFipeReference } from "@/lib/useVehicleFipeOffer";
import { currentMonthBelowFipeRecords, type FipeReferenceRegistry } from "@/lib/vehicleFipeOffer";

const money = (value: number) => `R$ ${value.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`;
const referenceMonths = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Contexto da comparação FIPE fica no rodapé informativo, nunca dentro do carimbo. */
export function VehicleFipeReference({ registry: provided, now }: { registry?: FipeReferenceRegistry; now?: number } = {}) {
  const query = usePublishedFipeReference();
  const registry = provided ?? query.data;
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    if (now !== undefined) return;
    const update = () => setClock(Date.now());
    const timer = setInterval(update, 60_000);
    window.addEventListener("focus", update);
    return () => { clearInterval(timer); window.removeEventListener("focus", update); };
  }, [now]);
  const currentTime = now ?? clock;
  const records = currentMonthBelowFipeRecords(registry, currentTime);
  if (!registry || !records.length) return null;
  const monthLabel = `${referenceMonths[Number(registry.referenceMonth.slice(5)) - 1]}/${registry.referenceMonth.slice(0, 4)}`;
  return (
    <details className="border-t border-border" data-fipe-reference-footer>
      <summary className="cursor-pointer py-3.5 text-xs font-semibold text-fg hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">
        Referência FIPE
      </summary>
      <div className="space-y-3 pb-4 text-xs leading-relaxed text-muted-foreground">
        <p>
          O carimbo “Abaixo da FIPE” indica que o preço anunciado do veículo está abaixo do valor da Tabela FIPE
          de {monthLabel}, consultada pelo código FIPE e ano-modelo do cadastro. A Tabela FIPE é referência de
          mercado e não é preço de venda. O carimbo não aparece em veículos vendidos.
        </p>
        <ul className="space-y-1">
          {records.map((record) => (
            <li key={record.vehicleId} data-fipe-reference-id={record.vehicleId}>
              <strong>{record.brand} {record.model}, {record.manufactureYear ?? record.modelYear}/{record.modelYear}.</strong>{" "}
              FIPE {monthLabel}: {money(record.fipeValue)} · código {record.fipeCode} ({record.fipeModel}).
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
