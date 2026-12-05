import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useVehiclesQuery } from "@/catalog/queries/useVehiclesQuery";
import { matchesLandingFilters } from "@/data/seo";
import { VehicleCard } from "@/design-system/components/patterns/VehicleCard";
import { selectPortoAlegreStock } from "@/lib/portoAlegreStock.mjs";
import {
  priceSelectionSearch,
  verifiedStock,
} from "@/lib/stockPriceSelection.mjs";

export function PortoAlegreStockPreview() {
  const stock = useVehiclesQuery(
    { fetchAll: true },
    { refreshImmediately: true },
  );
  const vehicles = verifiedStock(stock);
  const groups = useMemo(
    () => vehicles && selectPortoAlegreStock(vehicles, matchesLandingFilters),
    [vehicles],
  );

  return (
    <section
      id="estoque-regional"
      aria-labelledby="estoque-porto-alegre-titulo"
      className="container-main scroll-mt-28 px-4 pb-16 sm:px-6 lg:px-8 xl:px-12 2xl:px-16"
    >
      <h2
        id="estoque-porto-alegre-titulo"
        className="mb-6 text-2xl font-bold text-fg md:text-3xl"
      >
        Seminovos para quem vem de Porto Alegre
      </h2>

      {stock.isError ? (
        <div
          role="status"
          className="rounded-2xl border border-gray-200 bg-gray-50 p-5"
        >
          <p>Não foi possível atualizar o estoque.</p>
          <button
            type="button"
            disabled={stock.isFetching}
            onClick={() => void stock.refetch()}
            className="mt-2 min-h-11 font-semibold text-primary underline underline-offset-4 disabled:opacity-50"
          >
            {stock.isFetching ? "Atualizando estoque..." : "Tentar novamente"}
          </button>
        </div>
      ) : !groups ? (
        <p role="status" className="text-gray-600">
          Carregando estoque...
        </p>
      ) : (
        <>
          <nav
            aria-label="Ir para uma seleção de veículos"
            className="mb-6 flex flex-wrap gap-1.5 sm:gap-2"
          >
            {groups.map((group) => (
              <a
                key={group.id}
                href={`#estoque-${group.id}`}
                className="inline-flex min-h-11 items-center rounded-full border border-[#005568]/35 px-2 text-sm sm:px-3 font-semibold text-[#005568] hover:bg-[#005568]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005568]"
              >
                {group.shortLabel}
              </a>
            ))}
          </nav>
          <div className="space-y-10">
            {groups.map((group) => (
              <section key={group.id} aria-labelledby={`estoque-${group.id}`}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <h3
                    id={`estoque-${group.id}`}
                    className="scroll-mt-28 text-xl font-bold text-fg md:text-2xl"
                  >
                    {group.title}
                  </h3>
                  <Link
                    to="/seminovos"
                    search={priceSelectionSearch(group.filters)}
                    aria-label={`Ver todos: ${group.title}`}
                    data-regional-action="view_stock_more"
                    className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 font-bold text-[#005568] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005568]"
                  >
                    Ver todos{" "}
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </Link>
                </div>

                {group.vehicles.length ? (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {group.vehicles.map((vehicle, index) => (
                      <VehicleCard
                        key={vehicle.id}
                        {...vehicle}
                        name={vehicle.modelo || vehicle.name}
                        warrantyVehicle={vehicle}
                        images={vehicle.images || vehicle.fotos || []}
                        showWhatsAppInterest
                        whatsAppSource="regional_stock"
                        delay={index}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-600">
                    Nenhum veículo disponível nesta seleção no momento.
                  </p>
                )}
              </section>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
