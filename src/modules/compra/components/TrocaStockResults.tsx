import { useRef, useState } from "react";
import { ChevronDown, RefreshCw } from "lucide-react";
import type { Vehicle } from "@/catalog/endpoints/vehicles";
import { VehicleCardStatic } from "@/design-system/components/patterns/VehicleCard";
import type { TradeVehicleOption } from "../lib/trocaComTroco";

const PAGE_SIZE = 20;

export interface TrocaStockResultsProps {
  options: readonly TradeVehicleOption[];
  netEquityCents?: number | null;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onEvaluate: (vehicle?: Vehicle) => void;
  onClearFilters?: () => void;
}

export function TrocaStockResults({
  options,
  netEquityCents,
  isLoading,
  isError,
  onRetry,
  onEvaluate,
  onClearFilters,
}: TrocaStockResultsProps) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const listRef = useRef<HTMLUListElement>(null);

  if (isLoading) {
    return (
      <p
        role="status"
        className="rounded-xl bg-slate-50 px-5 py-8 text-center text-slate-600"
      >
        Buscando veículos no estoque…
      </p>
    );
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-5 py-8 text-center text-slate-800">
        <p role="alert">Não conseguimos carregar o estoque agora.</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 inline-flex min-h-11 items-center gap-2 px-3 font-semibold text-teal-800 underline underline-offset-4"
        >
          <RefreshCw size={16} aria-hidden="true" /> Tentar novamente
        </button>
      </div>
    );
  }

  if (!options.length) {
    return (
      <div
        role="status"
        className="rounded-xl border border-slate-200 bg-white px-5 py-8 text-center"
      >
        <p className="font-semibold text-slate-900">
          {onClearFilters
            ? "Nenhum carro combina com os filtros escolhidos."
            : netEquityCents != null
              ? "Com esse saldo, nenhum carro do estoque deixa troco."
              : "Nenhum carro com preço de troca disponível no momento."}
        </p>
        <button
          type="button"
          className="mt-3 min-h-11 rounded-lg px-3 font-semibold text-teal-800 underline underline-offset-4"
          onClick={onClearFilters ?? (() => onEvaluate())}
        >
          {onClearFilters
            ? "Ver todas as faixas e categorias"
            : "Consultar o iAN sobre minha troca"}
        </button>
      </div>
    );
  }

  const visible = options.slice(0, visibleCount);
  function showMore() {
    setVisibleCount((count) => count + PAGE_SIZE);
    requestAnimationFrame(() => {
      listRef.current?.children[visible.length]?.querySelector("a")?.focus();
    });
  }

  return (
    <div>
      <ul
        ref={listRef}
        className="grid list-none gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        {visible.map(({ vehicle, priceCents, changeCents }, index) => (
          <li key={vehicle.id} className="min-w-0">
            <VehicleCardStatic
              {...vehicle}
              warrantyVehicle={vehicle}
              delay={index}
              whatsAppSource="troca_com_troco"
              tradeEvaluation={{
                priceCents,
                changeCents,
                onEvaluate: () => onEvaluate(vehicle),
              }}
            />
          </li>
        ))}
      </ul>
      {options.length > PAGE_SIZE && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <p role="status" className="text-sm text-slate-600">
            {visible.length} de {options.length} veículos
          </p>
          {visible.length < options.length && (
            <button
              type="button"
              onClick={showMore}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-teal-900 hover:border-teal-700"
            >
              Ver mais veículos <ChevronDown size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
