import { useVehiclesQuery } from "@/catalog/queries/useVehiclesQuery";
import { useBannersQuery, useWhatsAppQuery } from "@/catalog/queries/useSiteQuery";
import { buildWhatsAppUrl, DEFAULT_SALES_WHATSAPP } from "@/lib/whatsappMessages";
import { natalWhatsAppMessages, useNatalCampaign } from "@/features/natal-2026";
import { LazyLocalizacao } from "@/design-system/components/layout/LazyLocalizacao";
import { DeferredRender } from "@/design-system/components/layout/DeferredRender";
import { IanBot } from "@/design-system/components/layout/IanBot";
import { useMetaTags } from "@/hooks/useMetaTags";
import {
  HomeHero,
  HomeHeroVehicle,
} from "@/design-system/components/patterns/HomeHero";
import { HomeHeroCarImage } from "@/design-system/components/patterns/HomeHeroCarImage";
import { BannerHero } from "@/design-system/components/patterns/BannerHero";
import { HomeWhatsAppConversionPanel } from "../components/HomeWhatsAppConversionPanel";
import { HomeMobileWhatsAppBar } from "../components/HomeMobileWhatsAppBar";
import { HomeRegionsNav } from "../components/HomeRegionsNav";
import { lazy, useMemo, useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import {
  pickFeaturedHomeVehicle,
  pickHomeHighlightVehicles,
} from "@/lib/homeStock";
import {
  homeHeroRotationDay,
  isHomeHeroCandidate,
  selectHomeHeroVehicles,
} from "@/lib/homeHeroSelection.mjs";
import { trackHomeScrollDepth } from "@/lib/analytics";
import {
  getVehicleMerchandising,
  hasVehicleIcheck,
} from "@/lib/vehicleMerchandising";
const CAR_COVERED_PLACEHOLDER_URL = "/images/semcapa.webp";

const HomeStockGrid = lazy(() =>
  import("../components/HomeStockGrid").then((module) => ({
    default: module.HomeStockGrid,
  })),
);
const SearchBar = lazy(() =>
  import("@/design-system/components/patterns/SearchBar").then((module) => ({
    default: module.SearchBar,
  })),
);

const ServicesSection = lazy(() =>
  import("@/design-system/components/patterns/ServicesSection").then(
    (module) => ({
      default: module.ServicesSection,
    }),
  ),
);
const HomePurchaseBenefits = lazy(() =>
  import("../components/HomePurchaseBenefits").then((module) => ({
    default: module.HomePurchaseBenefits,
  })),
);
const HomeSelectionPromise = lazy(() =>
  import("../components/HomeSelectionPromise").then((module) => ({
    default: module.HomeSelectionPromise,
  })),
);
const DNASection = lazy(() =>
  import("@/design-system/components/patterns/DNASection").then((module) => ({
    default: module.DNASection,
  })),
);
const NetcarSocialSection = lazy(() =>
  import("@/design-system/components/patterns/social/NetcarSocialSection").then(
    (module) => ({ default: module.NetcarSocialSection }),
  ),
);
const HomeCustomerDeliveries = lazy(() =>
  import("../components/HomeCustomerDeliveries").then((module) => ({
    default: module.HomeCustomerDeliveries,
  })),
);

type InitialHomeLcpImage = {
  src: string;
  srcSet?: string;
  sizes?: string;
};

type HomeBootstrapWindow = Window & {
  __NETCAR_HOME_HERO__?: HomeHeroVehicle;
  __NETCAR_HOME_HAS_ACTIVE_BANNER__?: boolean;
  __NETCAR_HOME_LCP_ID__?: string;
  __NETCAR_HOME_ROTATION_DAY__?: number;
};

function readInitialHomeLcpImage(): InitialHomeLcpImage | null {
  if (typeof document === "undefined") return null;

  const preload = document.querySelector<HTMLLinkElement>(
    'link[data-netcar-home-lcp][rel="preload"][as="image"][fetchpriority="high"]',
  );
  if (!preload?.href) return null;

  return {
    src: preload.href,
    srcSet: preload.getAttribute("imagesrcset") || undefined,
    sizes: preload.getAttribute("imagesizes") || "100vw",
  };
}

function readInitialHomeHeroVehicle(): HomeHeroVehicle | null {
  if (typeof window === "undefined") return null;
  const vehicle = (window as HomeBootstrapWindow).__NETCAR_HOME_HERO__;
  if (
    !vehicle ||
    !isHomeHeroCandidate({
      id: vehicle.id,
      marca: vehicle.brand,
      modelo: vehicle.model,
      price: vehicle.price,
      year: vehicle.year,
      km: vehicle.km,
      imagens_site: { capa: vehicle.image, tem_fotos: vehicle.tem_fotos },
    })
  ) {
    return null;
  }

  return {
    ...vehicle,
    id: String(vehicle.id),
    year: Number(vehicle.year),
    price: Number(vehicle.price),
  };
}

function readInitialBannerState(): boolean | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as HomeBootstrapWindow).__NETCAR_HOME_HAS_ACTIVE_BANNER__;
}

function HomeHeroSkeleton() {
  // O PHP já iniciou o download desta imagem no HTML. Mantê-la visível enquanto
  // o estoque carrega evita trocar o LCP por um bloco cinza e pintá-lo novamente
  // apenas depois da consulta à API.
  const initialLcpImage = readInitialHomeLcpImage();

  return (
    <div className="home-hero-stage relative w-full bg-[#F6F6F6] overflow-hidden flex flex-col items-center justify-center">
      <div className="container-main px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 relative z-10 flex h-full min-h-0 flex-col items-center w-full">
        <div className="h-8 md:h-6 mb-1 shrink-0 overflow-visible relative w-full flex justify-center z-20">
          <div className="flex items-center gap-3">
            <div className="h-[1px] w-8 md:w-12 bg-gray-300 animate-pulse" />
            <div className="h-4 w-24 bg-gray-300 rounded animate-pulse" />
            <div className="h-[1px] w-8 md:w-12 bg-gray-300 animate-pulse" />
          </div>
        </div>

        <div className="relative w-full container-main flex flex-1 min-h-0 items-center justify-center">
          {initialLcpImage ? (
            <HomeHeroCarImage
              sourceKey={
                readInitialHomeHeroVehicle()?.image || initialLcpImage.src
              }
              src={initialLcpImage.src}
              srcSet={initialLcpImage.srcSet}
              sizes={initialLcpImage.sizes}
              alt="Carro seminovo em destaque"
              width={1280}
              height={960}
              loading="eager"
              decoding="sync"
              fetchPriority="high"
            />
          ) : (
            <div className="w-full h-full bg-gray-200 rounded-lg animate-pulse" />
          )}
        </div>

        <div className="relative w-full max-w-5xl h-32 md:h-24 shrink-0 mt-1 md:mt-2 z-20">
          <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 md:grid-cols-3 md:grid-rows-1 w-full bg-white/70 backdrop-blur-2xl rounded-2xl overflow-hidden border border-white/50 shadow-lg">
            <div className="col-span-2 md:col-span-1 bg-gray-200 animate-pulse" />
            <div className="border-r md:border-x border-gray-200 bg-gray-100 animate-pulse" />
            <div className="bg-gray-100 animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function HomePage() {
  const {
    data: vehicles,
    isLoading: isLoadingVehicles,
    isFetching: isFetchingVehicles,
    isError: isVehiclesError,
    refetch: refetchVehicles,
  } = useVehiclesQuery();
  const { data: banners, isLoading: isLoadingBanners } = useBannersQuery();
  const { data: whatsapp } = useWhatsAppQuery();
  const { active: isNatalActive } = useNatalCampaign();
  const navigate = useNavigate();
  const initialHeroVehicle = useMemo(readInitialHomeHeroVehicle, []);
  const initialBannerState = useMemo(readInitialBannerState, []);
  const rotationDay = useMemo(() => {
    const serverDay =
      typeof window !== "undefined"
        ? (window as HomeBootstrapWindow).__NETCAR_HOME_ROTATION_DAY__
        : undefined;
    return Number.isInteger(serverDay) ? serverDay! : homeHeroRotationDay();
  }, []);

  const hasBanners = Boolean(banners && banners.length > 0);
  const showBanners = hasBanners;
  const showVehiclesHero = !showBanners && !isLoadingBanners;
  const canRenderInitialVehicle =
    initialBannerState === false && initialHeroVehicle !== null;
  const isLoadingHero = isLoadingBanners
    ? !canRenderInitialVehicle
    : showVehiclesHero && isLoadingVehicles && initialHeroVehicle === null;

  const [columnsPerRow, setColumnsPerRow] = useState(4);

  useEffect(() => {
    const updateColumns = () => {
      const width = window.innerWidth;
      if (width >= 3360) {
        setColumnsPerRow(5);
      } else if (width >= 1920) {
        setColumnsPerRow(5);
      } else if (width >= 1280) {
        setColumnsPerRow(4);
      } else if (width >= 1024) {
        setColumnsPerRow(4);
      } else if (width >= 768) {
        setColumnsPerRow(2);
      } else {
        setColumnsPerRow(1);
      }
    };

    updateColumns();
    window.addEventListener("resize", updateColumns);
    return () => window.removeEventListener("resize", updateColumns);
  }, []);

  useMetaTags({
    title: "Seminovos na Grande Porto Alegre | Netcar Multimarcas",
    description:
      "Carros seminovos na Grande Porto Alegre com estoque nas 2 lojas da Netcar em Esteio/RS. Fotos, preços, garantia, financiamento e pós-venda Nethelp.",
    url: "https://www.netcarmultimarcas.com.br/",
  });

  const featuredVehicle = useMemo(
    () => (vehicles ? pickFeaturedHomeVehicle(vehicles) : undefined),
    [vehicles],
  );

  const heroVehicles: HomeHeroVehicle[] = useMemo(() => {
    if (!vehicles) return [];

    const preferredHeroId =
      initialHeroVehicle?.id ||
      (typeof window !== "undefined"
        ? (window as HomeBootstrapWindow).__NETCAR_HOME_LCP_ID__
        : undefined);
    const selected = selectHomeHeroVehicles(vehicles, {
      day: rotationDay,
      preferredId: preferredHeroId,
    });

    return selected.map((vehicle) => {
      const mainImage = vehicle.imagens_site?.capa
        ? vehicle.imagens_site.capa
        : CAR_COVERED_PLACEHOLDER_URL;

      const merchandising = getVehicleMerchandising(vehicle);
      const tagParts = [];
      if (vehicle.combustivel) tagParts.push(vehicle.combustivel);
      if (vehicle.motor) tagParts.push(vehicle.motor);
      const tag = tagParts.join(" ");

      return {
        id: vehicle.id,
        brand: vehicle.marca || vehicle.name?.split(" ")[0] || "",
        model: vehicle.modelo || vehicle.name || "",
        year: vehicle.year,
        km: vehicle.km,
        tem_fotos: vehicle.imagens_site?.tem_fotos,
        price: vehicle.price,
        valor_formatado: vehicle.valor_formatado,
        preco_com_troca: vehicle.preco_com_troca,
        preco_com_troca_formatado: vehicle.preco_com_troca_formatado,
        image: mainImage,
        tag: merchandising?.heroLabel || tag || undefined,
        proofLabel: hasVehicleIcheck(vehicle)
          ? "i-CHECK disponível"
          : "Critérios Netcar",
        marca: vehicle.marca,
        modelo: vehicle.modelo,
        placa: vehicle.placa,
        combustivel: vehicle.combustivel,
        cambio: vehicle.cambio,
        warrantyVehicle: vehicle,
      };
    });
  }, [vehicles, initialHeroVehicle, rotationDay]);

  const displayedHeroVehicles = useMemo(
    () =>
      heroVehicles.length > 0
        ? heroVehicles
        : vehicles === undefined && initialHeroVehicle
          ? [initialHeroVehicle]
          : [],
    [heroVehicles, initialHeroVehicle, vehicles],
  );

  const HOME_HIGHLIGHTS_MOBILE = 6;
  const HOME_HIGHLIGHTS_DESKTOP_ROWS = 3;

  const vehiclesWithPhotos = useMemo(() => {
    if (!vehicles) return [];

    const limit =
      columnsPerRow === 1
        ? HOME_HIGHLIGHTS_MOBILE
        : columnsPerRow * HOME_HIGHLIGHTS_DESKTOP_ROWS;

    return pickHomeHighlightVehicles(
      vehicles,
      limit,
      featuredVehicle ? [featuredVehicle.id] : [],
    ).map((vehicle) => ({ ...vehicle, warrantyVehicle: vehicle }));
  }, [vehicles, columnsPerRow, featuredVehicle]);

  const goToStock = () =>
    navigate({
      to: "/seminovos",
      search: {
        marca: undefined,
        modelo: undefined,
        precoMin: undefined,
        precoMax: undefined,
        anoMin: undefined,
        anoMax: undefined,
        cambio: undefined,
        cor: undefined,
        categoria: undefined,
      },
    });

  // GA4: scroll 50% na Home (engajamento)
  useEffect(() => {
    if (typeof window === "undefined") return;
    let fired50 = false;
    const onScroll = () => {
      if (fired50) return;
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight > 0 && scrollTop / docHeight >= 0.5) {
        fired50 = true;
        trackHomeScrollDepth(50);
        window.removeEventListener("scroll", onScroll);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <main className="flex-1 overflow-x-hidden max-w-full">
      <div data-home-conversion-cta>
        {isLoadingHero ? (
          <HomeHeroSkeleton />
        ) : showBanners ? (
          <BannerHero banners={banners!} />
        ) : displayedHeroVehicles.length > 0 ? (
          <HomeHero vehicles={displayedHeroVehicles} />
        ) : null}
      </div>

      <div>
        <HomeWhatsAppConversionPanel
          featuredVehicle={featuredVehicle}
          onViewStock={goToStock}
        />
      </div>

      <DeferredRender minHeight={96} rootMargin="100px">
        <SearchBar />
      </DeferredRender>

      {/* Estoque sobe na rolagem: prioridade no mobile */}
      <section className="container-main px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 py-8 md:py-12">
        <div className="mb-6 md:mb-8">
          <h2 className="text-2xl font-bold text-fg md:text-3xl">
            Destaques do estoque
          </h2>
          <p className="mt-2 max-w-2xl text-sm font-medium text-gray-600 md:text-lg">
            <span className="md:hidden">
              Escolha um carro e fale no WhatsApp.
            </span>
            <span className="hidden md:inline">
              Veja fotos, preços e os principais dados de cada carro.
            </span>
          </p>
        </div>
        <DeferredRender minHeight={900} rootMargin="0px">
          <HomeStockGrid
            vehicles={vehiclesWithPhotos}
            isLoading={isLoadingVehicles}
            isFetching={isFetchingVehicles}
            isError={isVehiclesError}
            onRetry={() => { void refetchVehicles(); }}
            onViewStock={goToStock}
          />
        </DeferredRender>
        <div className="mt-8 flex justify-center md:mt-10">
          <button
            type="button"
            onClick={goToStock}
            className="inline-flex w-full max-w-md shrink-0 items-center justify-center gap-2.5 rounded-full bg-[#00283C] px-8 py-4 text-base font-black uppercase tracking-wider text-white shadow-[0_12px_32px_rgba(0,40,60,0.28)] transition-all hover:bg-[#00435a] hover:shadow-[0_16px_40px_rgba(0,40,60,0.34)] active:scale-[0.98] sm:w-auto"
          >
            <span className="button-text-shimmer-on-dark">
              Ver estoque completo
            </span>
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </section>

      <DeferredRender minHeight={520} rootMargin="300px">
        <HomeSelectionPromise />
      </DeferredRender>

      <DeferredRender minHeight={480}>
        <ServicesSection />
      </DeferredRender>

      <HomeRegionsNav />

      {/* Desktop only: evita repetir benefícios e DNA longos no mobile */}
      <div className="hidden md:block">
        <DeferredRender minHeight={900}>
          <HomePurchaseBenefits />
          <DNASection />
        </DeferredRender>
      </div>

      <DeferredRender minHeight={360} rootMargin="300px">
        <HomeCustomerDeliveries />
      </DeferredRender>

      <DeferredRender minHeight={800}>
        <NetcarSocialSection />
      </DeferredRender>

      <div className="w-full space-y-8 bg-muted px-4 py-8 font-sans text-muted-foreground antialiased sm:px-6 md:py-8 lg:px-8 xl:px-12 2xl:px-16">
        <div className="container-main space-y-8">
          <LazyLocalizacao />
          <div className={isNatalActive ? "block" : "hidden md:block"}>
            <IanBot />
          </div>
        </div>
      </div>

      <HomeMobileWhatsAppBar
        visible
        sourceCold={isNatalActive ? "home_natal_sticky" : "home_sticky_cold"}
        coldHref={
          isNatalActive
            ? buildWhatsAppUrl(
                whatsapp?.numero?.trim() || DEFAULT_SALES_WHATSAPP,
                natalWhatsAppMessages().homeIan,
              )
            : undefined
        }
        coldCtaLabel={isNatalActive ? "Falar com o Ian" : undefined}
        coldHint={
          isNatalActive
            ? "Especial de Natal Netcar — atendimento rápido com o Ian no WhatsApp"
            : undefined
        }
      />
    </main>
  );
}
