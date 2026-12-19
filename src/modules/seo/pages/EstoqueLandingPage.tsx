import { TradeChangeMention } from "@/components/TradeChangeMention";
import { Link, useParams } from "@tanstack/react-router";
import { ArrowRight, MessageCircle } from "lucide-react";
import { useEffect, useMemo } from "react";
import {
  getLandingPage,
  getRelatedLandingPages,
  matchesLandingFilters,
} from "@/data/seo";
import { useMetaTags } from "@/hooks/useMetaTags";
import { useVehiclesQuery } from "@/catalog/queries/useVehiclesQuery";
import { useWhatsAppQuery } from "@/catalog/queries/useSiteQuery";
import { VehicleCard } from "@/design-system/components/patterns/VehicleCard";
import { LazyLocalizacao } from "@/design-system/components/layout/LazyLocalizacao";
import { IanBot } from "@/design-system/components/layout/IanBot";
import { NotFoundRedirect } from "@/components/NotFoundRedirect";
import { emptySeminovosSearch } from "@/lib/seminovos-search";
import {
  compareGalleryThenPrice,
  isGalleryFirstLanding,
  isPriceSelection,
  priceSelectionSearch,
  verifiedStock,
} from "@/lib/stockPriceSelection.mjs";
import { RegionalActionCtas } from "@/modules/seo/components/RegionalActionCtas";
import { RegionalTrustSignals } from "@/modules/seo/components/RegionalTrustSignals";
import { GoogleReviewsHighlight } from "@/modules/seo/components/GoogleReviewsHighlight";
import { RegionalSeoHero } from "@/modules/seo/components/RegionalSeoHero";
import { NearbyMarketsNav } from "@/modules/seo/components/RegionalCrossLinks";
import { generateVehicleSlug } from "@/lib/slug";
import { sortShowroomVehicles } from "@/lib/showroomStock";
import {
  buildWhatsAppUrl,
  DEFAULT_SALES_WHATSAPP,
  siteWhatsAppMessage,
} from "@/lib/whatsappMessages";
import {
  resolveLandingFaq,
  resolveLandingParagraphs,
  resolveModelSearchContact,
} from "@/lib/landingStockCopy.mjs";

export function EstoqueLandingPage() {
  const { landingSlug } = useParams({ from: "/comprar-{$landingSlug}" });
  const landing = getLandingPage(landingSlug);
  const byPrice = Boolean(landing && isPriceSelection(landing.type));
  const selectionCta = landing?.selectionCta;
  const galleryFirst = isGalleryFirstLanding(landing?.slug);
  const selectionSearch = byPrice && landing
    ? { ...emptySeminovosSearch, ...priceSelectionSearch(landing.filters) }
    : emptySeminovosSearch;
  const selectionLabel = byPrice ? "Ver todos desta seleção" : "Ver todo o estoque";
  const { data: whatsapp } = useWhatsAppQuery();
  const modelSearch = resolveModelSearchContact(landing);
  const modelSearchHref = modelSearch
    ? buildWhatsAppUrl(
        whatsapp?.numero?.trim() || DEFAULT_SALES_WHATSAPP,
        siteWhatsAppMessage(modelSearch.messageBody),
      )
    : undefined;

  const stock = useVehiclesQuery(
    { fetchAll: true },
    {
      enabled: !!landing,
      refreshImmediately: true,
    },
  );
  const { isLoading, isError, isFetching, refetch } = stock;
  const vehicles = byPrice ? verifiedStock(stock) : stock.data;
  const availableVehicles = useMemo(() => {
    if (!landing) return [];
    const matches = (vehicles ?? []).filter(
      (vehicle) => Number(vehicle.price || 0) > 0 && matchesLandingFilters(vehicle, landing.filters),
    );
    return galleryFirst
      ? matches.sort(compareGalleryThenPrice)
      : sortShowroomVehicles(matches, byPrice ? "preco-asc" : "az");
  }, [landing, vehicles, byPrice, galleryFirst]);
  const visibleVehicles = useMemo(
    () => availableVehicles.slice(0, 12),
    [availableVehicles],
  );
  const relatedLandings = useMemo(
    () => (landing ? getRelatedLandingPages(landing.slug) : []),
    [landing],
  );
  const brandModels = useMemo(
    () =>
      (landing?.modelSlugs || [])
        .map(getLandingPage)
        .filter((model) => model?.indexable),
    [landing],
  );
  const hasStockData = Array.isArray(vehicles);
  const waitingForStock =
    !isError && (isLoading || (byPrice && vehicles === undefined) || (isFetching && availableVehicles.length === 0));
  const currentStock =
    hasStockData && !isError && !waitingForStock ? availableVehicles : null;
  const paragraphs = useMemo(
    () => (landing ? resolveLandingParagraphs(landing, currentStock) : []),
    [landing, currentStock],
  );
  const faq = useMemo(
    () => (landing ? resolveLandingFaq(landing, currentStock) : []),
    [landing, currentStock],
  );

  useMetaTags({
    title: landing?.title,
    description: landing?.description,
    url: landing
      ? `https://www.netcarmultimarcas.com.br/comprar-${landing.slug}`
      : undefined,
    robots: landing?.indexable ? undefined : "noindex, follow",
  });

  useEffect(() => {
    if (!landing) return;

    const faqSchema = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    };

    const pageSchema = {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      "@id": `https://www.netcarmultimarcas.com.br/comprar-${landing.slug}#webpage`,
      url: `https://www.netcarmultimarcas.com.br/comprar-${landing.slug}`,
      name: landing.h1,
      description: landing.description,
      mainEntity:
        hasStockData && !isError && !waitingForStock
          ? {
              "@type": "ItemList",
              numberOfItems: availableVehicles.length,
              itemListElement: visibleVehicles.map((vehicle, index) => ({
                "@type": "ListItem",
                position: index + 1,
                url: `https://www.netcarmultimarcas.com.br/veiculo/${generateVehicleSlug(vehicle)}`,
                name: `${vehicle.marca || ""} ${vehicle.modelo || vehicle.name}`.trim(),
              })),
            }
          : undefined,
    };

    for (const [key, schema] of [
      ["landing-page", pageSchema],
      ["landing-faq", faqSchema],
    ] as const) {
      document.querySelector(`script[data-schema="${key}"]`)?.remove();
      const script = document.createElement("script");
      script.type = "application/ld+json";
      script.setAttribute("data-schema", key);
      script.textContent = JSON.stringify(schema);
      document.head.appendChild(script);
    }

    return () => {
      document.querySelector('script[data-schema="landing-faq"]')?.remove();
      document.querySelector('script[data-schema="landing-page"]')?.remove();
    };
  }, [
    availableVehicles,
    hasStockData,
    isError,
    landing,
    faq,
    visibleVehicles,
    waitingForStock,
  ]);

  if (!landing) {
    return <NotFoundRedirect />;
  }

  return (
    <main className="flex-1 overflow-x-hidden max-w-full bg-white pt-16 sm:pt-0">
      <RegionalSeoHero
        eyebrow="Esteio · Região Metropolitana de Porto Alegre"
        title={landing.h1}
        intro={landing.intro}
        className="!py-8 md:!py-12"
      >
        <RegionalActionCtas
          className="mt-6"
          waText={selectionCta?.messageBody ?? `estou procurando ${landing.name.toLowerCase()} em Esteio.`}
          stockAnchor={selectionCta ? "estoque-selecao" : undefined}
          stockSearch={selectionSearch}
          stockLabel={selectionCta?.label ?? selectionLabel}
          stockSubtitle={selectionCta ? "Abra a ficha do carro que preferir" : galleryFirst ? "Compare os preços no estoque" : byPrice ? "Do menor para o maior preço" : "Confira todos os carros da Netcar"}
          waLabel={selectionCta ? "Falar no WhatsApp" : undefined}
          waSubtitle={selectionCta ? "Confirme a disponibilidade" : "Consulte troca ou financiamento"}
          primary="stock"
        />
      </RegionalSeoHero>

      {(landing.type === "marca" || landing.type === "modelo") && (
        <div className="container-main px-4 pb-7 sm:px-6 lg:px-8 xl:px-12 2xl:px-16">
          <GoogleReviewsHighlight />
        </div>
      )}

      {brandModels.length > 0 && (
        <nav
          aria-label={`Modelos da ${landing.name}`}
          className="container-main px-4 pb-6 sm:px-6 lg:px-8 xl:px-12 2xl:px-16"
        >
          <h2 className="mb-3 text-base font-bold text-fg">
            Escolha seu {landing.name}
          </h2>
          <div className="flex flex-wrap gap-2">
            {brandModels.map(
              (model) =>
                model && (
                  <Link
                    key={model.slug}
                    to="/comprar-{$landingSlug}"
                    params={{ landingSlug: model.slug }}
                    className="inline-flex min-h-11 items-center rounded-full border border-[#00283C]/20 bg-white px-4 py-2 text-sm font-bold text-[#00283C] transition-colors hover:border-[#008C95] hover:bg-[#F0F9F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008C95]"
                  >
                    {model.name}
                  </Link>
                ),
            )}
          </div>
        </nav>
      )}

      <section
        id="estoque-selecao"
        aria-labelledby="estoque-selecao-titulo"
        className="pb-12 scroll-mt-24"
      >
        <div className="container-main px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16">
          <div className="mb-6">
            <div className="flex flex-wrap items-center gap-3">
              <h2
                id="estoque-selecao-titulo"
                className="text-2xl font-bold text-fg"
              >
                Veículos desta seleção
              </h2>
              {hasStockData && !isError && !waitingForStock && (
                <span className="rounded-full bg-[#EAF7F0] px-3 py-1 text-sm font-semibold text-[#00283C]">
                  {availableVehicles.length}{" "}
                  {availableVehicles.length === 1
                    ? "veículo anunciado"
                    : "veículos anunciados"}
                </span>
              )}
              {!selectionCta && (
                <Link
                  to="/seminovos"
                  search={selectionSearch}
                  data-regional-action="view_stock_all"
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#00283C] px-4 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#00435a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008C95] focus-visible:ring-offset-2 sm:ml-auto sm:w-auto"
                >
                  {selectionLabel}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>
            <p className="mt-2 text-sm text-gray-600">
              {galleryFirst && visibleVehicles.length > 0
                ? `${availableVehicles.length > visibleVehicles.length ? `Mostrando ${visibleVehicles.length} de ${availableVehicles.length} anúncios. ` : ""}Carros com fotos primeiro, em ordem de preço.`
                : availableVehicles.length > visibleVehicles.length
                ? `Mostrando ${visibleVehicles.length} de ${availableVehicles.length} anúncios, ${byPrice ? "do menor para o maior preço" : "em ordem alfabética"}.`
                : "Confira o preço e abra a ficha do carro que chamou sua atenção."}
              {landing.type === "faixa" &&
                " O filtro considera o preço total anunciado do carro."}
            </p>
          </div>

          {waitingForStock ? (
            <p role="status" className="text-gray-500">
              Carregando estoque...
            </p>
          ) : null}

          {isError && (
            <div
              role="status"
              className="mb-6 rounded-2xl border border-gray-200 bg-gray-50 p-5"
            >
              <p className="text-gray-600">
                {visibleVehicles.length > 0
                  ? "Não foi possível atualizar o estoque. Os anúncios já carregados continuam abaixo; confirme a disponibilidade com a equipe."
                  : "Não foi possível carregar o estoque. Tente novamente ou fale com a equipe para consultar esta seleção."}
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                disabled={isFetching}
                className="mt-3 min-h-11 font-semibold text-[#00283C] underline underline-offset-4 disabled:opacity-50"
              >
                {isFetching ? "Atualizando estoque..." : "Tentar novamente"}
              </button>
            </div>
          )}

          {visibleVehicles.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {visibleVehicles.map((vehicle, index) => (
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
                  showDetailsLink={Boolean(selectionCta)}
                  cambio={selectionCta ? vehicle.cambio : undefined}
                  whatsAppSource="estoque_landing"
                  delay={index}
                />
              ))}
            </div>
          )}

          {hasStockData &&
            !isError &&
            !waitingForStock &&
            availableVehicles.length === 0 && (
              <div className="rounded-2xl border border-gray-200 bg-gray-50 p-6">
                <p className="font-semibold text-fg">
                  Nenhum veículo anunciado nesta seleção no momento.
                </p>
                <p className="mt-2 text-gray-600">
                  Veja outras opções do estoque ou fale com a equipe sobre o
                  carro e a faixa de preço que procura.
                </p>
                <Link
                  to="/seminovos"
                  search={emptySeminovosSearch}
                  data-regional-action="view_stock_empty"
                  className="mt-4 inline-flex min-h-11 items-center gap-2 font-semibold text-[#00283C] underline underline-offset-4"
                >
                  Ver estoque completo <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            )}

          {!isLoading && availableVehicles.length > 0 && (
            <div className="mt-10 flex justify-center">
              <Link
                to="/seminovos"
                search={selectionSearch}
                data-regional-action="view_stock_more"
                className="inline-flex w-full max-w-md items-center justify-center gap-2.5 rounded-full bg-[#00283C] px-8 py-4 text-base font-black uppercase tracking-wider text-white shadow-[0_12px_32px_rgba(0,40,60,0.28)] transition-all hover:bg-[#00435a] hover:shadow-[0_16px_40px_rgba(0,40,60,0.34)] active:scale-[0.98] sm:w-auto"
              >
                <span className="button-text-shimmer-on-dark">
                  {selectionLabel}
                </span>
                <ArrowRight className="h-5 w-5" />
              </Link>
            </div>
          )}

          {modelSearch && (
            <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-[#00283C]/10 bg-[#F5F8F8] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div>
                <h3 className="text-base font-bold text-[#00283C]">
                  {modelSearch.heading}
                </h3>
                <p className="mt-1 text-sm text-gray-600">
                  {modelSearch.description}
                </p>
              </div>
              <a
                href={modelSearchHref}
                target="_blank"
                rel="noopener noreferrer"
                data-wa-source="landing_model_search"
                data-wa-intent="stock_help"
                data-regional-action="whatsapp_model_search"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#087A37]/25 bg-white px-5 py-3 text-sm font-bold text-[#087A37] transition-colors hover:bg-[#EAF7F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008C95] focus-visible:ring-offset-2 sm:shrink-0"
              >
                <MessageCircle
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                {modelSearch.label}
              </a>
            </div>
          )}
        </div>
      </section>

      {(landing.type === "marca" || landing.type === "modelo") && (
        <div className="container-main px-4 pb-12 sm:px-6 lg:px-8 xl:px-12 2xl:px-16">
          <GoogleReviewsHighlight variant="reviews" />
        </div>
      )}

      {relatedLandings.length > 0 && (
        <section className="pb-16">
          <div className="container-main px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16">
            <h2 className="mb-5 text-2xl font-bold text-fg">
              Compare outras opções do estoque
            </h2>
            <nav
              aria-label="Outras seleções de seminovos"
              className="flex flex-wrap gap-3"
            >
              {relatedLandings.map((related) => (
                <Link
                  key={related.slug}
                  to="/comprar-{$landingSlug}"
                  params={{ landingSlug: related.slug }}
                  data-regional-action={`related_selection_${related.slug}`}
                  className="rounded-full border border-[#00283C]/15 bg-[#F3F5F6] px-5 py-3 text-sm font-bold text-[#00283C] transition-colors hover:bg-white hover:text-primary"
                >
                  {related.name}
                </Link>
              ))}
              <Link
                to="/comparar"
                className="rounded-full bg-[#00283C] px-5 py-3 text-sm font-bold text-white hover:bg-[#00435a]"
              >
                Comparar carros lado a lado
              </Link>
            </nav>
          </div>
        </section>
      )}

      <section className="pb-12">
        <div className="container-main px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16">
          <div className="max-w-3xl space-y-4">
            <h2 className="text-2xl font-bold text-fg">
              {landing.guideTitle || "Compare antes de escolher"}
            </h2>
            {paragraphs.map((paragraph) => (
              <p key={paragraph} className="leading-relaxed text-gray-600">
                {paragraph}
              </p>
            ))}
            {!!landing.guideLinks?.length && (
              <nav
                aria-label={`Guias para escolher ${landing.name}`}
                className="flex flex-wrap gap-x-6 gap-y-3 pt-2"
              >
                {landing.guideLinks.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    className="inline-flex min-h-11 items-center gap-2 font-semibold text-[#00283C] underline underline-offset-4"
                  >
                    {link.label} <ArrowRight className="h-4 w-4" />
                  </a>
                ))}
              </nav>
            )}
          </div>
        </div>
      </section>

      <RegionalTrustSignals
        includeGoogle={landing.type !== "marca" && landing.type !== "modelo"}
      />

      <NearbyMarketsNav selectionName={landing.name} />

      <section className="pb-16">
        <div className="container-main px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 max-w-3xl">
          <h2 className="text-2xl font-bold text-fg mb-6">
            Perguntas frequentes
          </h2>
          <div className="space-y-4">
            {faq.map((item) => (
              <div
                key={item.q}
                className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100"
              >
                <h3 className="font-semibold text-fg mb-2">{item.q}</h3>
                <p className="text-gray-600 text-sm leading-relaxed">
                  <TradeChangeMention text={item.a} />
                </p>
              </div>
            ))}
          </div>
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
