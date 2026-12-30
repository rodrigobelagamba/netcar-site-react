import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useVehiclesQuery } from "@/catalog/queries/useVehiclesQuery";
import { matchesLandingFilters } from "@/data/seo/filters";
import { useWhatsAppQuery } from "@/catalog/queries/useSiteQuery";
import { DEFAULT_SALES_WHATSAPP } from "@/lib/whatsappMessages";
import { PortoAlegreVisit, stockLabel } from "./RegionalVehicleContact";
import { VehicleCardStatic } from "@/design-system/components/patterns/VehicleCard";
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
  const { data: whatsapp } = useWhatsAppQuery();
  const phone = whatsapp?.numero?.trim() || DEFAULT_SALES_WHATSAPP;
  const vehicles = verifiedStock(stock);
  const groups = useMemo(
    () => vehicles && selectPortoAlegreStock(vehicles, matchesLandingFilters),
    [vehicles],
  );

  const [ids, setIds] = useState<string[]>([]);
  // O mesmo carro pode aparecer em dois grupos. Use sempre a versão atual
  // da vitrine e nunca inclua na mensagem uma unidade que saiu da seleção.
  const shown = new Map(
    groups?.flatMap((group) =>
      group.vehicles.map((vehicle) => [vehicle.id, vehicle] as const),
    ),
  );
  const selected = ids.flatMap((id) => shown.get(id) ?? []);
  const activeIds = selected.map((vehicle) => vehicle.id);
  const firstGroup = groups?.find((group) =>
    group.vehicles.some((vehicle) => vehicle.id === activeIds[0]),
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
          {shown.size > 0 && (
            <p className="mb-4 text-sm text-slate-700">
              Selecione até dois carros para consultar a disponibilidade e
              combinar a visita pelo WhatsApp.
            </p>
          )}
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
            {groups.map((group, groupIndex) => (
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
                    {group.vehicles.map((vehicle, index) => {
                      const checked = activeIds.includes(vehicle.id);
                      const full = !checked && selected.length >= 2;
                      const firstChoice =
                        group === firstGroup && vehicle.id === activeIds[0];
                      return (
                        <div key={vehicle.id} className="flex min-w-0 flex-col">
                          <div>
                            <VehicleCardStatic
                              {...vehicle}
                              name={vehicle.modelo || vehicle.name}
                              warrantyVehicle={vehicle}
                              images={vehicle.images || vehicle.fotos || []}
                              showWhatsAppInterest
                              showDetailsLink
                              whatsAppSource="regional_stock"
                              whatsAppNumber={phone}
                              delay={groupIndex * 3 + index}
                            />
                          </div>
                          {full ? (
                            <a
                              href="#visita-selecionada"
                              className="mt-2 inline-flex min-h-11 items-center justify-center text-sm font-semibold text-[#005568] underline"
                            >
                              Ver os dois carros selecionados
                            </a>
                          ) : (
                            <button
                              type="button"
                              aria-pressed={checked}
                              aria-label={`${checked ? "Retirar da visita" : "Selecionar para visita"} — ${stockLabel(vehicle)}`}
                              onClick={() =>
                                setIds(
                                  checked
                                    ? activeIds.filter(
                                        (id) => id !== vehicle.id,
                                      )
                                    : [...activeIds, vehicle.id],
                                )
                              }
                              className="mt-2 min-h-11 rounded-full border border-[#005568]/30 px-3 text-sm font-semibold text-[#005568] hover:bg-[#edf6f3] aria-pressed:bg-[#005568] aria-pressed:text-white"
                            >
                              {checked
                                ? "Selecionado · remover"
                                : "Selecionar para visita"}
                            </button>
                          )}
                          {checked && (
                            <div
                              id={
                                firstChoice ? "visita-selecionada" : undefined
                              }
                              className="scroll-mt-24"
                            >
                              <PortoAlegreVisit
                                selected={selected}
                                phone={phone}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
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
