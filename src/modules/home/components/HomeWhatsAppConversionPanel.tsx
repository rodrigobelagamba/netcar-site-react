import {
  ArrowRight,
  Calculator,
  CarFront,
  MessageCircle,
  Repeat2,
  Sparkles,
} from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import type { Vehicle } from "@/catalog/endpoints/vehicles";
import { useWhatsAppQuery } from "@/catalog/queries/useSiteQuery";
import { formatKm, formatPrice, formatYear } from "@/lib/formatters";
import { generateVehicleSlug } from "@/lib/slug";
import { optimizeStockImage, stockImageSrcSet } from "@/lib/images";
import {
  buildWhatsAppUrl,
  DEFAULT_SALES_WHATSAPP,
} from "@/lib/whatsappMessages";
import { VehicleWarrantySummary } from "@/design-system/components/patterns/VehicleWarrantySummary";
import {
  NatalGoldTreeIcon,
  NatalLightsGarland,
  natalWhatsAppMessages,
  useNatalCampaign,
} from "@/features/natal-2026";

const CAR_COVERED_PLACEHOLDER_URL = "/images/semcapa.webp";

interface HomeWhatsAppConversionPanelProps {
  featuredVehicle?: Vehicle;
  onViewStock: () => void;
}

function vehicleImage(vehicle?: Vehicle): string {
  return (
    vehicle?.imagens_site?.capa ||
    vehicle?.imagens_site?.capa_thumb ||
    vehicle?.images?.[0] ||
    CAR_COVERED_PLACEHOLDER_URL
  );
}

function vehicleLabel(vehicle?: Vehicle): string {
  if (!vehicle) return "seminovo";
  return [vehicle.marca, vehicle.modelo, vehicle.year]
    .filter(Boolean)
    .join(" ");
}

function vehiclePrice(vehicle?: Vehicle): string {
  if (!vehicle) return "";
  const formatted = vehicle.valor_formatado?.replace(/<[^>]*>/g, "");
  return formatted || formatPrice(vehicle.price);
}

export function HomeWhatsAppConversionPanel({
  featuredVehicle,
  onViewStock,
}: HomeWhatsAppConversionPanelProps) {
  const navigate = useNavigate();
  const { data: whatsapp } = useWhatsAppQuery();
  const { active: isNatalActive, countdownBadge } = useNatalCampaign();
  const whatsappNumber = whatsapp?.numero?.trim() || DEFAULT_SALES_WHATSAPP;
  const label = vehicleLabel(featuredVehicle);
  const title = featuredVehicle
    ? [featuredVehicle.marca, featuredVehicle.modelo || featuredVehicle.name]
        .filter(Boolean)
        .join(" ")
    : "Destaque do estoque";
  const image = vehicleImage(featuredVehicle);
  const price = vehiclePrice(featuredVehicle);

  const natalMessages = natalWhatsAppMessages({
    vehicleLabel: label,
    ref: { placa: featuredVehicle?.placa },
  });
  const natalIanHref = buildWhatsAppUrl(whatsappNumber, natalMessages.homeIan);
  const natalTradeHref = buildWhatsAppUrl(
    whatsappNumber,
    natalMessages.homeTradeIn,
  );
  const natalFinanceHref = buildWhatsAppUrl(
    whatsappNumber,
    natalMessages.homeFinance,
  );
  const natalTravelHref = buildWhatsAppUrl(
    whatsappNumber,
    natalMessages.homeTravel,
  );
  const natalFeaturedHref = buildWhatsAppUrl(
    whatsappNumber,
    natalMessages.vehicleInquiry,
  );

  const goToFeaturedVehicle = () => {
    if (!featuredVehicle) {
      onViewStock();
      return;
    }

    const slug = generateVehicleSlug({
      modelo: featuredVehicle.modelo || featuredVehicle.name,
      marca: featuredVehicle.marca,
      year: featuredVehicle.year,
      placa: featuredVehicle.placa,
      id: featuredVehicle.id,
    });
    navigate({ to: "/veiculo/$slug", params: { slug } });
  };

  return (
    <section
      className={`relative overflow-hidden ${
        isNatalActive
          ? "bg-gradient-to-b from-[#00283C] via-[#013248] to-[#00283C] px-4 pb-6 pt-0 sm:px-6 lg:px-8 xl:px-12 2xl:px-16"
          : "bg-[#00283C] px-4 py-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16"
      }`}
    >
      {isNatalActive ? (
        <>
          <div className="-mx-4 sm:-mx-6 lg:-mx-8 xl:-mx-12 2xl:-mx-16">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#B91C1C] via-[#F5D061] to-[#B91C1C]" />
            <NatalLightsGarland variant="card" className="-mt-0.5 mb-2" />
          </div>
          <div className="pointer-events-none absolute -left-16 top-6 hidden h-64 w-64 rounded-full bg-[#B91C1C]/25 blur-3xl md:block" />
          <div className="pointer-events-none absolute -right-16 bottom-0 hidden h-64 w-64 rounded-full bg-[#F5D061]/18 blur-3xl md:block" />
        </>
      ) : (
        <>
          <div className="pointer-events-none absolute -left-20 top-0 hidden h-56 w-56 rounded-full bg-[#5CD29D]/20 blur-3xl md:block" />
          <div className="pointer-events-none absolute -right-16 bottom-0 hidden h-64 w-64 rounded-full bg-white/10 blur-3xl md:block" />
        </>
      )}

      <div className="container-main relative grid gap-4 md:grid-cols-2 md:items-stretch">
        <div
          className={`rounded-3xl p-3.5 text-white shadow-sm md:flex md:flex-col md:justify-between md:p-5 md:backdrop-blur ${
            isNatalActive
              ? "border border-[#F5D061]/35 bg-white/[0.08]"
              : "border border-white/10 bg-white/[0.07]"
          }`}
        >
          <div>
            {isNatalActive ? (
              <div className="mb-2.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5D061]/45 bg-[#B91C1C]/90 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.13em] text-[#FEF3C7] shadow-sm">
                  <Sparkles className="h-3.5 w-3.5 text-[#FDE047]" aria-hidden="true" />
                  {countdownBadge}
                </span>
                <NatalGoldTreeIcon className="h-6 w-6" />
              </div>
            ) : null}

            <h1 className="text-xl font-black leading-tight [text-wrap:balance] md:text-[30px] xl:text-[32px]">
              {isNatalActive
                ? "Passe o Natal de carro novo, com o cuidado Netcar."
                : "Seu próximo carro, com o cuidado Netcar."}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-white/82 md:text-base">
              {isNatalActive
                ? "Seminovos selecionados no RS, prontos para viajar no fim de ano. Avalie sua troca ou simule parcelas direto com o Ian no WhatsApp."
                : "Seminovos selecionados no RS e preparados na Fábrica de Valor."}
            </p>
          </div>

          {isNatalActive ? (
            <>
              <div
                data-home-conversion-cta
                className="mt-3.5 flex flex-col gap-2 sm:flex-row sm:flex-wrap"
              >
                <a
                  href={natalIanHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-wa-source="home_natal_hero"
                  data-wa-intent="talk_to_ian"
                  className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#16A34A] px-4 py-2.5 text-sm font-black text-white shadow-[0_10px_24px_rgba(22,163,74,0.38)] transition-all hover:-translate-y-0.5 hover:bg-[#15803D] sm:flex-initial sm:px-5"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Chamar o Ian no WhatsApp</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={onViewStock}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-[#F5D061]/45 bg-white/10 px-4 py-2 text-sm font-black text-[#FEF9C3] transition-colors hover:bg-white/18"
                >
                  Ver estoque
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </div>

              {/* Atalhos rápidos de intenção: lead já chega qualificado pro Ian */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                <a
                  href={natalTradeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-wa-source="home_natal_chip_trade"
                  data-wa-intent="trade_in"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:border-[#F5D061]/60 hover:bg-white/16 sm:text-xs"
                >
                  <Repeat2 className="h-3.5 w-3.5 text-[#F5D061]" aria-hidden="true" />
                  Trocar antes do Natal
                </a>
                <a
                  href={natalFinanceHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-wa-source="home_natal_chip_finance"
                  data-wa-intent="simulate_finance"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:border-[#F5D061]/60 hover:bg-white/16 sm:text-xs"
                >
                  <Calculator className="h-3.5 w-3.5 text-[#F5D061]" aria-hidden="true" />
                  Simular parcelas
                </a>
                <a
                  href={natalTravelHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-wa-source="home_natal_chip_travel"
                  data-wa-intent="vehicle_interest"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:border-[#F5D061]/60 hover:bg-white/16 sm:text-xs"
                >
                  <CarFront className="h-3.5 w-3.5 text-[#F5D061]" aria-hidden="true" />
                  Carro pra viajar no fim de ano
                </a>
              </div>
            </>
          ) : (
            <div
              data-home-conversion-cta
              className="mt-3 grid grid-cols-2 gap-2 md:mt-4 md:flex md:flex-wrap"
            >
              <button
                type="button"
                onClick={onViewStock}
                className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl bg-[#087A37] px-3 py-2 text-sm font-black text-white transition-colors"
              >
                Ver estoque
                <ArrowRight className="hidden h-4 w-4 shrink-0 md:block" aria-hidden="true" />
              </button>
              <Link
                to="/sobre"
                className="inline-flex min-h-11 min-w-0 items-center justify-center rounded-2xl border border-white/20 bg-white px-3 py-2 text-center text-sm font-black leading-tight text-[#00283C] transition-colors hover:bg-white/90 md:bg-white/10 md:text-white md:hover:bg-white/18"
              >
                Conheça a Netcar
              </Link>
            </div>
          )}

          <p className="mt-3 text-xs leading-relaxed text-white/90">
            Desde 1997 · 2 lojas em Esteio · Atendimento rápido pelo WhatsApp
          </p>
        </div>

        <div
          className={`hidden min-w-0 rounded-3xl bg-white p-4 shadow-sm md:block ${
            isNatalActive
              ? "border-2 border-[#F5D061]/55"
              : "border border-white/12"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-lg font-black leading-snug text-[#00283C]" title={label}>
              {title}
            </h2>
            {isNatalActive ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#B91C1C] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FEF3C7]">
                <Sparkles className="h-3 w-3 text-[#FDE047]" aria-hidden="true" />
                Destaque de Natal
              </span>
            ) : null}
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-gray-600">
            <span>{featuredVehicle ? formatYear(featuredVehicle.year) : "—"}</span>
            <span aria-hidden="true">·</span>
            <span>{featuredVehicle ? formatKm(featuredVehicle.km) : "—"}</span>
            <span aria-hidden="true">·</span>
            <span>{featuredVehicle?.cambio || "—"}</span>
          </p>

          <div className="mt-1 flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={goToFeaturedVehicle}
              className="block h-[168px] min-w-0 flex-1 overflow-hidden rounded-2xl bg-transparent p-0"
            >
              <img
                src={optimizeStockImage(image, 768)}
                srcSet={stockImageSrcSet(image, [480, 640, 768, 960])}
                sizes="(min-width: 768px) 35vw, 100vw"
                alt={label}
                width={960}
                height={640}
                className="mx-auto h-full w-full -translate-y-3 scale-[1.6] object-contain"
                loading="eager"
                decoding="async"
              />
            </button>
            <VehicleWarrantySummary
              vehicle={featuredVehicle}
              className="shrink-0 [&>div]:flex-col [&>div>div]:w-[60px]"
              showNote={false}
            />
          </div>

          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <p className="whitespace-nowrap text-xl font-black leading-tight text-[#00283C]">
              {price || "Consulte"}
            </p>
            <div data-home-conversion-cta className="flex items-center gap-2">
              {isNatalActive && featuredVehicle ? (
                <a
                  href={natalFeaturedHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-wa-source="home_natal_featured"
                  data-wa-intent="vehicle_inquiry"
                  data-wa-vehicle-id={String(featuredVehicle.id)}
                  data-wa-vehicle-name={label}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] px-3 py-2 text-xs font-black text-white transition-colors hover:bg-[#15803D]"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Falar com o Ian
                </a>
              ) : null}
              <button
                type="button"
                onClick={goToFeaturedVehicle}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#00283C] px-3 py-2 text-sm font-black text-white transition-colors hover:bg-[#00435a]"
              >
                Ver carro
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
