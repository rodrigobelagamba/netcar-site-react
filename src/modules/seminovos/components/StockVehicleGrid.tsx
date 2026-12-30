import { Fragment, memo } from "react";
import type { Vehicle } from "@/catalog/endpoints/vehicles";
import { VehicleCardStatic } from "@/design-system/components/patterns/VehicleCard";
import { SeminovosWhatsAppHelpPanel } from "./SeminovosWhatsAppHelpPanel";

const NO_IMAGES: string[] = [];

interface StockVehicleGridProps {
  vehicles: readonly Vehicle[];
  compact: boolean;
  columns: number;
  whatsAppNumber: string;
  stockHelpHref: string;
  hasFilters: boolean;
  filterSummary: string;
}

// A edição dos filtros ainda não aplicados não precisa reconciliar a grade.
export const StockVehicleGrid = memo(function StockVehicleGrid({
  vehicles,
  compact,
  columns,
  whatsAppNumber,
  stockHelpHref,
  hasFilters,
  filterSummary,
}: StockVehicleGridProps) {
  const midGridBreak = compact ? 6 : columns * 2;
  const showMidGridBanner = vehicles.length > midGridBreak + columns;
  // CardsHero só diferencia a capa, as demais imagens iniciais e as de
  // carregamento tardio. Estabilizar o índice dessas últimas preserva o memo
  // de cada card quando a busca, a ordenação ou um filtro muda sua posição.
  const foldSize = compact ? 4 : 5;

  return (
    <div
      className="grid grid-cols-2 items-stretch gap-2 md:gap-6 lg:grid-cols-3 lg:gap-8 xl:grid-cols-4 xl:gap-8 2xl:grid-cols-5"
      style={{ overflow: "visible" }}
    >
      {vehicles.map((vehicle, index) => (
        <Fragment key={vehicle.id}>
          <VehicleCardStatic
            id={vehicle.id}
            warrantyVehicle={vehicle}
            name={vehicle.modelo || vehicle.name}
            price={vehicle.price || 0}
            valor_formatado={vehicle.valor_formatado}
            preco_com_troca={vehicle.preco_com_troca}
            preco_com_troca_formatado={vehicle.preco_com_troca_formatado}
            year={vehicle.year || new Date().getFullYear()}
            anoFabricacao={vehicle.anoFabricacao}
            km={vehicle.km || 0}
            images={vehicle.images || vehicle.fotos || NO_IMAGES}
            imagens_site={vehicle.imagens_site}
            marca={vehicle.marca}
            modelo={vehicle.modelo}
            combustivel={vehicle.combustivel}
            cambio={vehicle.cambio}
            potencia={vehicle.potencia}
            pdf={vehicle.pdf}
            pdf_url={vehicle.pdf_url}
            diferenciais={vehicle.diferenciais}
            delay={Math.min(index, foldSize)}
            showWhatsAppInterest
            whatsAppSource="seminovos_grid"
            whatsAppNumber={whatsAppNumber}
            compact={compact}
            preserveShowroomPosition
          />
          {showMidGridBanner && index + 1 === midGridBreak && (
            <div className="col-span-full my-2 md:my-0">
              <SeminovosWhatsAppHelpPanel
                stockHelpHref={stockHelpHref}
                hasFilters={hasFilters}
                filterSummary={filterSummary}
                variant="inline"
              />
            </div>
          )}
        </Fragment>
      ))}
    </div>
  );
});
