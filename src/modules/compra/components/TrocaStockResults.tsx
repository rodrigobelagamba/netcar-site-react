import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Camera,
  ChevronDown,
  MessageCircle,
  RefreshCw,
} from "lucide-react";
import type { Vehicle } from "@/catalog/endpoints/vehicles";
import { formatCatalogMileage, formatPrice } from "@/lib/formatters";
import { generateVehicleSlug } from "@/lib/slug";
import { ComparisonVehicleImage } from "@/modules/seo/components/ComparisonVehicleImage";
import type { TradeVehicleOption } from "../lib/trocaComTroco";

const PAGE_SIZE = 6;

export interface TrocaStockResultsProps {
  options: readonly TradeVehicleOption[];
  netEquityCents?: number | null;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onEvaluate: (vehicle: Vehicle) => void;
}

function TradeVehicleCard({
  option,
  onEvaluate,
}: {
  option: TradeVehicleOption;
  onEvaluate: (vehicle: Vehicle) => void;
}) {
  const { vehicle, priceCents, changeCents } = option;
  const details = [
    vehicle.year || null,
    formatCatalogMileage(vehicle.km),
    vehicle.cambio,
  ]
    .filter(Boolean)
    .join(" · ");
  const hasPhoto =
    vehicle.imagens_site?.tem_fotos !== 0 &&
    Boolean(
      vehicle.imagens_site?.capa ||
      vehicle.imagens_site?.capa_thumb ||
      vehicle.fullImages?.length ||
      vehicle.images?.length,
    );

  return (
    <article className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900">
      <Link
        to="/veiculo/$slug"
        params={{ slug: generateVehicleSlug(vehicle) }}
        aria-label={`Ver ficha de ${vehicle.name} ${vehicle.year || ""}`.trim()}
        className="group flex flex-1 flex-col outline-offset-[-3px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
      >
        <div className="flex aspect-[4/3] items-center justify-center overflow-hidden bg-slate-50">
          {hasPhoto ? (
            <ComparisonVehicleImage
              vehicle={vehicle}
              sizes="(max-width: 639px) 92vw, (max-width: 1023px) 46vw, 360px"
              className="motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.025]"
            />
          ) : (
            <span className="flex flex-col items-center gap-2 text-sm text-slate-600">
              <Camera size={24} strokeWidth={1.5} aria-hidden="true" />
              Fotos em preparação
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col px-5 pt-4">
          {vehicle.marca && vehicle.modelo && (
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              {vehicle.marca}
            </span>
          )}
          <h3 className="mt-1 text-lg font-bold leading-snug">
            {vehicle.modelo || vehicle.name}
          </h3>
          {details && <p className="mt-1 text-sm text-slate-600">{details}</p>}
          <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-4">
            <div>
              <span className="block text-xs text-slate-600">
                Preço na troca
              </span>
              <strong className="text-xl tracking-tight">
                {formatPrice(priceCents / 100)}
              </strong>
            </div>
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-teal-800 group-hover:underline">
              Ver ficha <ArrowUpRight size={15} aria-hidden="true" />
            </span>
          </div>
        </div>
      </Link>
      <div className="space-y-3 px-5 pb-5 pt-4">
        {changeCents !== null && (
          <p className="flex flex-wrap items-baseline justify-between gap-x-2 rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-950">
            <span>Troco estimado</span>{" "}
            <strong>{formatPrice(changeCents / 100)}</strong>
          </p>
        )}
        <button
          type="button"
          onClick={() => onEvaluate(vehicle)}
          aria-label={`Avaliar minha troca por ${vehicle.name} com o iAN`}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#00363b] px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#07494f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          <MessageCircle size={17} aria-hidden="true" /> Avaliar minha troca
        </button>
      </div>
    </article>
  );
}

export function TrocaStockResults({
  options,
  netEquityCents,
  isLoading,
  isError,
  onRetry,
  onEvaluate,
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
          Nenhum veículo encontrado para esta seleção
        </p>
        <p className="mt-1 text-sm text-slate-600">
          {netEquityCents != null && netEquityCents <= 0
            ? "Ajuste sua estimativa ou peça uma avaliação ao iAN."
            : "Experimente outra faixa de preço ou categoria, ou consulte o iAN para avaliar seu carro."}
        </p>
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
        {visible.map((option) => (
          <li key={option.vehicle.id} className="min-w-0">
            <TradeVehicleCard option={option} onEvaluate={onEvaluate} />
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
