import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useMetaTags } from "@/hooks/useMetaTags";
import { useVehiclesQuery } from "@/catalog/queries/useVehiclesQuery";
import { VehicleCard } from "@/design-system/components/patterns/VehicleCard";
import { LazyLocalizacao } from "@/design-system/components/layout/LazyLocalizacao";
import { IanBot } from "@/design-system/components/layout/IanBot";
import { automaticSeminovosSearch } from "@/lib/seminovos-search";
import { compareStockPrice, isAutomaticTransmission, verifiedStock } from "@/lib/stockPriceSelection.mjs";
import { RegionalActionCtas } from "@/modules/seo/components/RegionalActionCtas";
import { RegionalTrustSignals } from "@/modules/seo/components/RegionalTrustSignals";
import { RegionalSeoHero } from "@/modules/seo/components/RegionalSeoHero";

export function SeminovosAutomaticosPage() {
  const stock = useVehiclesQuery({ fetchAll: true }, { refreshImmediately: true });
  const { isLoading, isFetching, isError, refetch } = stock;
  const vehicles = verifiedStock(stock);
  const availableVehicles = useMemo(
    () =>
      (vehicles ?? [])
        .filter((vehicle) => Number(vehicle.price) > 0 && isAutomaticTransmission(vehicle.cambio))
        .sort(compareStockPrice),
    [vehicles],
  );
  const waitingForStock =
    !isError && (isLoading || vehicles === undefined);

  useMetaTags({
    title: "Seminovos automáticos na Grande Porto Alegre | Netcar",
    description:
      "Veja os seminovos automáticos e CVT na Netcar em Esteio, na Grande Porto Alegre. Consulte fotos, preço, km, troca e financiamento.",
    url: "https://www.netcarmultimarcas.com.br/seminovos-automaticos",
  });

  return (
    <main className="flex-1 overflow-x-hidden max-w-full bg-white">
      <RegionalSeoHero
        eyebrow="Câmbio automático · Grande Porto Alegre (Esteio/RS)"
        title="Seminovos automáticos na Grande Porto Alegre"
        intro="Veja os automáticos e CVT disponíveis nas duas lojas da Netcar, em Esteio/RS. Confira fotos, preço e quilometragem antes de falar sobre troca ou financiamento."
      >
        <RegionalActionCtas
          className="mt-8"
          waText="estou procurando um seminovo automático em Esteio."
          stockSearch={automaticSeminovosSearch}
          stockLabel="Ver automáticos nos seminovos"
          primary="whatsapp"
        />
      </RegionalSeoHero>

      <RegionalTrustSignals />

      <section className="pb-16">
        <div className="container-main px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16">
          {isError && (
            <div role="status" className="mb-6 text-gray-600">
              <p>
                Não foi possível atualizar o estoque. Tente novamente ou
                confirme a disponibilidade com a equipe.
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                disabled={isFetching}
                className="mt-3 min-h-11 font-semibold text-primary underline disabled:opacity-50"
              >
                {isFetching ? "Atualizando estoque..." : "Tentar novamente"}
              </button>
            </div>
          )}

          {waitingForStock ? (
            <p className="text-gray-500">Carregando estoque...</p>
          ) : (
            <>
              {availableVehicles.length > 12 && (
                <p className="mb-4 text-gray-600">Mostrando 12 de {availableVehicles.length} automáticos, do menor para o maior preço.</p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {availableVehicles.slice(0, 12).map((vehicle, index) => (
                  <VehicleCard
                    key={vehicle.id}
                    id={vehicle.id}
                    warrantyVehicle={vehicle}
                    name={vehicle.modelo || vehicle.name}
                    price={vehicle.price || 0}
                    valor_formatado={vehicle.valor_formatado}
                    year={vehicle.year || new Date().getFullYear()}
                    anoFabricacao={vehicle.anoFabricacao}
                    km={vehicle.km || 0}
                    images={vehicle.images || vehicle.fotos || []}
                    imagens_site={vehicle.imagens_site}
                    marca={vehicle.marca}
                    modelo={vehicle.modelo}
                    placa={vehicle.placa}
                    potencia={vehicle.potencia}
                    pdf={vehicle.pdf}
                    pdf_url={vehicle.pdf_url}
                    diferenciais={vehicle.diferenciais}
                    showWhatsAppInterest
                    whatsAppSource="automaticos_landing"
                    delay={index}
                  />
                ))}
              </div>
            </>
          )}

          {!waitingForStock &&
            !isError &&
            Array.isArray(vehicles) &&
            availableVehicles.length === 0 && (
              <p className="text-gray-500">
                Nenhum automático disponível no momento.
              </p>
            )}

          {!isLoading && (
            <div className="mt-10 flex justify-center">
              <Link
                to="/seminovos"
                search={automaticSeminovosSearch}
                data-regional-action="view_stock_more"
                className="inline-flex w-full max-w-md items-center justify-center gap-2.5 rounded-full bg-[#00283C] px-8 py-4 text-base font-black uppercase tracking-wider text-white shadow-[0_12px_32px_rgba(0,40,60,0.28)] transition-all hover:bg-[#00435a] hover:shadow-[0_16px_40px_rgba(0,40,60,0.34)] active:scale-[0.98] sm:w-auto"
              >
                <span className="button-text-shimmer-on-dark">
                  Ver todos os automáticos
                </span>
                <ArrowRight className="h-5 w-5" />
              </Link>
            </div>
          )}
          <p className="mt-8 text-sm leading-relaxed text-gray-600">
            Avaliamos seu usado na troca por qualquer carro do estoque, inclusive financiado e com{" "}
            <Link to="/troca-com-troco" className="font-semibold underline underline-offset-2">possibilidade de troco</Link>.
            A proposta considera o modelo, o estado e a documentação.
          </p>
        </div>
      </section>

      <div className="w-full font-sans antialiased text-muted-foreground bg-muted py-12 px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 space-y-8">
        <div className="container-main space-y-8">
          <LazyLocalizacao />
          <IanBot />
        </div>
      </div>
    </main>
  );
}
