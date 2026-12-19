import { memo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useWhatsAppQuery } from "@/catalog/queries/useSiteQuery";
import { formatPrice, formatYear, formatCatalogMileage } from "@/lib/formatters";
import { generateVehicleSlug } from "@/lib/slug";
import {
  buildWhatsAppUrl,
  DEFAULT_SALES_WHATSAPP,
  vehicleWhatsAppMessages,
} from "@/lib/whatsappMessages";
import { vehicleWhatsAppRef } from "@/lib/vehicleWhatsAppRef";
import { trackVehicleCardOpen } from "@/lib/analytics";
import { CardsHero } from "./CardsHero";
import { useFactoryWarrantyStamps } from "@/lib/useFactoryWarrantyStamps";
import { useVehicleFipeOffer } from "@/lib/useVehicleFipeOffer";
import type { FipeOfferVehicle } from "@/lib/vehicleFipeOffer";
import type { WarrantyCatalogVehicle } from "@/lib/factoryWarranty";
import type { VehicleImagesSite } from "@/catalog/endpoints/vehicles";
import { resolveVehicleCoverImage, VEHICLE_COVER_PLACEHOLDER } from "@/lib/vehicleCoverImage";
import { stockGalleryPreviewSource } from "@/lib/images";
import { SHOW_CAMPAIGN_STAMP } from "@/config/features";
import {
  getVehicleMerchandising,
  getVehicleLowMileageCardLabel,
  hasVehicleIcheck,
  hasVehicleLowAnnualMileage,
  LOW_ANNUAL_MILEAGE_CARD_LABEL,
  LOW_ANNUAL_MILEAGE_CARD_LABEL_COMPACT,
} from "@/lib/vehicleMerchandising";

export type VehicleFocusPayload = {
  id: string;
  label: string;
  priceLabel: string;
  image: string;
};

export interface VehicleCardProps {
  id: string;
  name: string;
  price: number;
  year: number;
  /** Ano de fabricação: base do cálculo de km/ano (o `year` é o ano-modelo). */
  anoFabricacao?: number;
  km: number;
  images: string[];
  imagens_site?: VehicleImagesSite;
  badges?: string[];
  valor_formatado?: string;
  preco_com_troca?: number;
  preco_com_troca_formatado?: string;
  marca?: string;
  modelo?: string;
  placa?: string;
  combustivel?: string;
  cambio?: string;
  potencia?: string;
  pdf?: string;
  pdf_url?: string;
  diferenciais?: Array<{ tag: string; descricao: string }>;
  /** Dados originais do catálogo, sem fallbacks de apresentação para a garantia. */
  warrantyVehicle?: WarrantyCatalogVehicle & Partial<FipeOfferVehicle>;
  delay?: number;
  fastAnimation?: boolean;
  eagerImage?: boolean;
  showWhatsAppInterest?: boolean;
  showDetailsLink?: boolean;
  /** Valores já calculados pela simulação, em centavos. */
  tradeEvaluation?: {
    priceCents: number;
    changeCents: number | null;
    onEvaluate: () => void;
  };
  whatsAppSource?: string;
  /** Número já resolvido pelo componente da lista, evitando uma query por card. */
  whatsAppNumber?: string;
  compact?: boolean;
  /** Preserva o ponto exato do showroom ao abrir a ficha do veículo. */
  preserveShowroomPosition?: boolean;
  /** Marca o card pra sticky contextual (scroll / visibilidade). */
  enableFocusTracking?: boolean;
  onVehicleFocus?: (
    vehicle: VehicleFocusPayload,
    source: "scroll" | "click",
  ) => void;
}

export const VehicleCardStatic = memo(function VehicleCardStatic({
  id,
  name,
  price,
  year,
  anoFabricacao,
  km,
  images,
  imagens_site,
  valor_formatado,
  preco_com_troca,
  preco_com_troca_formatado,
  marca,
  modelo,
  placa,
  combustivel,
  cambio,
  potencia,
  pdf,
  pdf_url,
  warrantyVehicle,
  delay = 0,
  fastAnimation = false,
  eagerImage = false,
  showWhatsAppInterest = false,
  showDetailsLink = false,
  tradeEvaluation,
  whatsAppSource = "home_destaques",
  whatsAppNumber = DEFAULT_SALES_WHATSAPP,
  compact = false,
  preserveShowroomPosition = false,
  enableFocusTracking = false,
  onVehicleFocus,
}: VehicleCardProps) {
  const navigate = useNavigate();

  const cover = resolveVehicleCoverImage({ images, imagens_site }, compact);
  const galleryPhoto = imagens_site?.tem_fotos && imagens_site.galeria?.[0];
  const mainImage = tradeEvaluation && cover === VEHICLE_COVER_PLACEHOLDER && galleryPhoto
    ? stockGalleryPreviewSource(galleryPhoto)
    : cover;

  const sanitizeFormattedPrice = (formatted?: string) =>
    formatted ? formatted.replace(/<[^>]*>/g, "") : "";

  // Preço base (valor)
  const priceFormatted =
    sanitizeFormattedPrice(valor_formatado) || formatPrice(price);

  const tradePriceValue =
    typeof preco_com_troca === "number" && Number.isFinite(preco_com_troca)
      ? preco_com_troca
      : undefined;
  const basePriceValue =
    typeof price === "number" && Number.isFinite(price) ? price : 0;

  const shouldShowPriceComparison =
    !tradeEvaluation &&
    SHOW_CAMPAIGN_STAMP &&
    tradePriceValue !== undefined &&
    tradePriceValue > basePriceValue;

  // Quando houver diferença, mostra:
  // De: preço com troca (riscado)
  // Para: preço normal
  const previousPriceFormatted = shouldShowPriceComparison
    ? sanitizeFormattedPrice(preco_com_troca_formatado) ||
      formatPrice(tradePriceValue!)
    : undefined;

  // Adapta dados para o formato do CardsHero
  const brand = marca || "";
  const model = modelo || name;
  const yearFormatted = formatYear(year);
  // Km no card só até 90 mil: acima disso não é argumento de venda.
  const mileageFormatted = formatCatalogMileage(km);
  // Acima de 90 mil, o chamariz é o uso por ano (pelo ano de fabricação),
  // em pílula ao lado dos specs, sem expor a km total.
  const mileageBadge =
    !mileageFormatted && hasVehicleLowAnnualMileage({ km, anoFabricacao, year })
      ? compact
        ? LOW_ANNUAL_MILEAGE_CARD_LABEL_COMPACT
        : LOW_ANNUAL_MILEAGE_CARD_LABEL
      : undefined;
  const fuel = combustivel || "";
  const transmission = cambio || "";
  const vehicleLabel = [brand, model, year].filter(Boolean).join(" ");
  const isSold = !price || price <= 0;
  const { warrantyStamp, tractionBatteryStamp, powertrainStamp } =
    useFactoryWarrantyStamps(!isSold && warrantyVehicle?.id === id ? warrantyVehicle : undefined);
  const fipePriceApplies = !tradeEvaluation || tradeEvaluation.priceCents === Math.round(price * 100);
  const fipeOffer = useVehicleFipeOffer(fipePriceApplies && !isSold && warrantyVehicle?.id === id ? {
    ...warrantyVehicle,
    id, price, marca, modelo, year, anoFabricacao,
    // Hub cards already carry the canonical vehicle but may omit these
    // presentation props. An omitted prop must not erase observed source data.
    ...(combustivel !== undefined ? { combustivel } : {}),
    ...(cambio !== undefined ? { cambio } : {}),
  } : undefined);
  const merchandising = getVehicleMerchandising({
    id,
    km,
    year,
    potencia,
  });
  const hasIcheck = hasVehicleIcheck({ pdf, pdf_url });
  const cardMarketingBadge =
    merchandising?.cardLabel || getVehicleLowMileageCardLabel({ km });

  const emitFocus = () => {
    if (!onVehicleFocus || isSold) return;
    onVehicleFocus(
      {
        id,
        label: vehicleLabel,
        priceLabel: priceFormatted || "Consulte",
        image: mainImage,
      },
      "click",
    );
  };

  const detailsHref = `/veiculo/${generateVehicleSlug({ modelo: modelo || name, marca, year, placa, id })}`;
  const openVehicle = (via: "button" | "card") => {
    emitFocus();
    trackVehicleCardOpen({
      via,
      vehicleId: id,
      vehicleName: vehicleLabel,
      source: whatsAppSource,
    });
    if (preserveShowroomPosition) {
      try {
        const selector = `[data-showroom-vehicle-id="${CSS.escape(String(id))}"]`;
        const card = document.querySelector<HTMLElement>(selector);
        sessionStorage.setItem(
          "showroom-return",
          JSON.stringify({
            vehicleId: String(id),
            scrollY: window.scrollY,
            cardViewportTop: card?.getBoundingClientRect().top ?? 0,
            savedAt: Date.now(),
          }),
        );
      } catch {
        // A navegação não pode falhar quando o Safari bloquear o storage.
      }
    }
    window.scrollTo({ top: 0, behavior: "instant" });

    navigate({ to: detailsHref });
  };
  const handleClick = () => openVehicle("card");

  const tradeModelLabel = model || name;
  const waMessages =
    showWhatsAppInterest && !isSold && !tradeEvaluation
      ? vehicleWhatsAppMessages(
          vehicleLabel,
          tradeModelLabel,
          vehicleWhatsAppRef({ placa }),
        )
      : undefined;
  const whatsAppHref = waMessages
    ? buildWhatsAppUrl(whatsAppNumber, waMessages.info)
    : undefined;
  const tradeInHref = waMessages
    ? buildWhatsAppUrl(whatsAppNumber, waMessages.trade)
    : undefined;
  const financeHref = waMessages
    ? buildWhatsAppUrl(whatsAppNumber, waMessages.finance)
    : undefined;

  let displayPrice = priceFormatted;
  if (tradeEvaluation) displayPrice = formatPrice(tradeEvaluation.priceCents / 100);

  const card = (
    <CardsHero
      vehicleId={id}
      image={mainImage}
      photosPending={imagens_site?.tem_fotos === 0}
      brand={brand}
      model={model}
      year={yearFormatted}
      fuel={fuel}
      transmission={transmission}
      mileage={mileageFormatted}
      mileageBadge={isSold ? undefined : mileageBadge}
      marketingBadge={isSold ? undefined : cardMarketingBadge}
      warrantyStamp={warrantyStamp}
      tractionBatteryStamp={tractionBatteryStamp}
      powertrainStamp={powertrainStamp}
      proofBadge={isSold || !hasIcheck ? undefined : "i-CHECK"}
      price={displayPrice}
      tradeEvaluation={tradeEvaluation && {
        detailsHref,
        changeLabel: tradeEvaluation.changeCents === null ? undefined : formatPrice(tradeEvaluation.changeCents / 100),
        onEvaluate: tradeEvaluation.onEvaluate,
      }}
      previousPrice={previousPriceFormatted}
      showPriceComparison={shouldShowPriceComparison}
      fipeOffer={fipeOffer}
      delay={delay}
      fastAnimation={fastAnimation}
      eagerImage={eagerImage}
      onClick={handleClick}
      detailsHref={showDetailsLink ? detailsHref : undefined}
      whatsAppHref={whatsAppHref}
      tradeInHref={tradeInHref}
      financeHref={financeHref}
      whatsAppVehicleId={id}
      whatsAppVehicleName={vehicleLabel}
      whatsAppSource={whatsAppSource}
      compact={compact}
      isSold={isSold}
      photoCount={imagens_site?.galeria?.length || images.length}
      onOpen={openVehicle}
    />
  );

  if (!enableFocusTracking || isSold) {
    return card;
  }

  return (
    <div
      className="h-full"
      data-stock-focus-card=""
      data-vehicle-id={id}
      data-vehicle-label={vehicleLabel}
      data-vehicle-price={priceFormatted || "Consulte"}
      data-vehicle-image={mainImage}
    >
      {card}
    </div>
  );
});

/**
 * Compatibilidade para usos isolados do card. Listas devem resolver o número
 * uma vez e usar `VehicleCardStatic`, evitando dezenas de observers e renders.
 */
export function VehicleCard(props: VehicleCardProps) {
  const { data: whatsapp } = useWhatsAppQuery();
  return (
    <VehicleCardStatic
      {...props}
      whatsAppNumber={
        props.whatsAppNumber || whatsapp?.numero || DEFAULT_SALES_WHATSAPP
      }
    />
  );
}
