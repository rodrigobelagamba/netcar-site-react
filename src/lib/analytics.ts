/**
 * Analytics helpers — dataLayer alimenta GTM/Ads e eventos comerciais também
 * seguem diretamente ao GA4 quando o container publicado não possui tag GA4.
 */

import {
  GA4_MEASUREMENT_ID,
  appendWaRefToUrl,
  captureTrafficSource,
  createWhatsAppClickIdentity,
  getAutomaticSelectionVehicleId,
  setAutomaticSelectionVehicleId,
  getTrafficSource,
  getPrivacyConsentState,
  getRegionalInterestContext,
  setRegionalInterestContext,
  logWaClick,
  type WhatsAppClickIdentity,
} from "@/lib/waTracking";

export { GA4_MEASUREMENT_ID } from "@/lib/waTracking";

export type WhatsAppClickSource =
  | "hero"
  | "sidebar_primary"
  | "sidebar_action"
  | "ian_floater"
  | "header"
  | "footer"
  | "form"
  | "service"
  | "landing"
  | "contato"
  | "link"
  | "other"
  | string;

export interface WhatsAppClickParams {
  source: WhatsAppClickSource;
  intent?: string;
  vehicleId?: string | number;
  vehicleName?: string;
  pagePath?: string;
  /** `support` nunca é conversão comercial, Ads ou Meta Contact. */
  conversion?: "commercial" | "support";
  /** Uso interno para manter a identidade única no mesmo gesto. */
  clickIdentity?: WhatsAppClickIdentity;
}

export type AnalyticsPageType =
  | "home"
  | "contact"
  | "city_buy"
  | "city_sell"
  | "regional_hub"
  | "event_landing"
  | "brand_landing"
  | "comparison"
  | "selection_process"
  | "vehicle_detail"
  | "vehicle_report"
  | "inventory"
  | "sell"
  | "financing"
  | "service"
  | "blog"
  | "blog_post"
  | "about"
  | "legal"
  | "other";

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    __netcarAnalyticsInit?: boolean;
    __netcarMetaLastPagePath?: string;
    __netcarDirectGaLoaded?: boolean;
    __netcarPrivacyConsent?: string;
    __netcarMetaLoaded?: boolean;
  }
}

function getPagePath(): string {
  return typeof window !== "undefined"
    ? `${window.location.pathname}${window.location.search}`
    : "/";
}

/** Meta não possui o Consent Mode nativo do Google. Só enviamos após opt-in e
 * depois de o loader marcar o Pixel como pronto, evitando eventos na fila. */
function canSendMetaEvent(): boolean {
  return (
    typeof window !== "undefined" &&
    window.__netcarPrivacyConsent === "accepted" &&
    window.__netcarMetaLoaded === true
  );
}

export function inferPageType(pagePath: string): AnalyticsPageType {
  const pathname = pagePath.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
  if (pathname === "/expointer-esteio") return "event_landing";
  if (pathname.startsWith("/veiculo/")) return "vehicle_detail";
  if (pathname.startsWith("/laudo/")) return "vehicle_report";
  if (
    pathname.includes("regiao-metropolitana") ||
    pathname === "/regioes-atendidas" ||
    pathname.startsWith("/regiao-") ||
    pathname.startsWith("/grande-porto-alegre")
  ) {
    return "regional_hub";
  }
  if (pathname.startsWith("/vender-carro-")) return "city_sell";
  if (
    pathname.startsWith("/seminovos-") &&
    pathname !== "/seminovos-automaticos"
  ) {
    return "city_buy";
  }
  if (pathname.startsWith("/comprar-")) return "brand_landing";
  if (pathname === "/comparar") return "comparison";
  if (pathname === "/como-selecionamos-nossos-carros") {
    return "selection_process";
  }
  if (pathname === "/") return "home";
  if (pathname.startsWith("/contato")) return "contact";
  if (pathname === "/seminovos" || pathname === "/seminovos-automaticos") {
    return "inventory";
  }
  if (
    ["/compra", "/troca-com-troco", "/compramos-seu-usado", "/vender-meu-carro"].includes(pathname)
  ) {
    return "sell";
  }
  if (pathname === "/financiamento") return "financing";
  if (["/atendimento-24h", "/move-brasil"].includes(pathname)) {
    return "service";
  }
  if (pathname === "/blog") return "blog";
  if (pathname.startsWith("/blog/")) return "blog_post";
  if (pathname.startsWith("/sobre")) return "about";
  if (pathname === "/privacidade") return "legal";
  return "other";
}

const AUTOMATIC_SELECTION_PATH = "/comprar-automaticos-ate-80-mil";

function detailVehicleId(pagePath: string): string | undefined {
  const path = pagePath.split(/[?#]/, 1)[0].replace(/\/+$/, "");
  return /^\/veiculo\/(?:[^/]+-)?(\d+)$/.exec(path)?.[1];
}

function getLocalRegionalDimensions(pagePath: string): Record<string, string> {
  const pathname = pagePath.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
  const pageType = inferPageType(pathname);

  if (pageType === "event_landing") {
    return { regional_city_slug: "esteio", landing_slug: "expointer-esteio" };
  }
  if (pageType === "city_buy") {
    return { regional_city_slug: pathname.replace("/seminovos-", "") };
  }
  if (pageType === "city_sell") {
    return { regional_city_slug: pathname.replace("/vender-carro-", "") };
  }
  if (pageType === "brand_landing") {
    const landingSlug = pathname.replace("/comprar-", "");
    const landingType =
      landingSlug === "hibridos"
        ? "hybrid"
        : /^(carros-|automaticos-|suv-ate-)/.test(landingSlug)
          ? "price"
          : /^(jeep-compass|honda-hr-v|volkswagen-t-cross|chevrolet-tracker|volkswagen-nivus|hyundai-creta|nissan-kicks|jeep-renegade)$/.test(
                landingSlug,
              )
            ? "model"
            : "brand_or_category";
    return { landing_slug: landingSlug, landing_type: landingType };
  }
  return {};
}

/**
 * Conserva a cidade de interesse no caminho região → estoque → ficha → contato.
 * Não usa a atribuição de aquisição (30 dias) para inferir interesse atual.
 * A memória acaba no reload/aba nova ou na revogação do consentimento.
 */
function getRegionalDimensions(
  pagePath: string,
  vehicleId?: string | number,
): Record<string, string> {
  const local = getLocalRegionalDimensions(pagePath);
  if (local.regional_city_slug) {
    setRegionalInterestContext({
      citySlug: local.regional_city_slug,
      pagePath: pagePath.split(/[?#]/, 1)[0].replace(/\/+$/, ""),
    });
  }
  const interest = getRegionalInterestContext();
  const selectedId = getAutomaticSelectionVehicleId();
  const fromSelection =
    selectedId !== null &&
    selectedId === String(vehicleId) &&
    selectedId === detailVehicleId(pagePath);
  return {
    // Valores vazios limpam a cidade e a seleção anteriores em gtag/dataLayer.
    regional_city_slug: interest?.citySlug ?? "",
    regional_origin_path: interest?.pagePath ?? "",
    landing_slug: "",
    landing_type: "",
    ...(fromSelection ? getLocalRegionalDimensions(AUTOMATIC_SELECTION_PATH) : local),
  };
}

export function getTrafficDimensions(): Record<string, string> {
  const traffic = getTrafficSource();
  const campaign = traffic.campaign ?? "";
  const content = traffic.utmContent ?? "";
  let gbpProfile = "";

  if (/^gbp(?:-|$)/.test(campaign)) {
    if (/(?:^|[_-])loja[_-]?1(?:[_-]|$)/i.test(content)) {
      gbpProfile = "loja_1";
    } else if (/(?:^|[_-])loja[_-]?2(?:[_-]|$)/i.test(content)) {
      gbpProfile = "loja_2";
    }
  }

  return {
    traffic_source: traffic.src,
    traffic_campaign: campaign,
    traffic_utm_source: traffic.utmSource ?? "",
    traffic_medium: traffic.utmMedium ?? "",
    traffic_content: content,
    traffic_utm_term: traffic.utmTerm ?? "",
    traffic_landing_page: traffic.landingPage ?? "",
    traffic_referrer: traffic.referrer ?? "",
    traffic_gclid: traffic.gclid ?? "",
    traffic_gbraid: traffic.gbraid ?? "",
    traffic_wbraid: traffic.wbraid ?? "",
    traffic_fbclid: traffic.fbclid ?? "",
    privacy_consent: getPrivacyConsentState(),
    gbp_profile: gbpProfile,
  };
}

export function pushDataLayer(payload: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(payload);
}

/**
 * Mantém o evento disponível no Data Layer e também o envia ao GA4.
 * O container atual não encaminha automaticamente os eventos comerciais
 * personalizados; sem este envio eles existem no site, mas não nos relatórios.
 */
function trackBusinessEvent(
  eventName: string,
  payload: Record<string, unknown>,
  options: { includeContext?: boolean } = {},
): void {
  const pagePath =
    typeof payload.page_path === "string"
      ? payload.page_path
      : getPagePath().split(/[?#]/, 1)[0];
  // Um efeito do filho pode rodar antes do pageview do router. O aceite
  // também pode mudar sem navegação: não depender dos defaults do último
  // config para página, cidade de interesse ou atribuição consentida.
  const eventPayload =
    options.includeContext === false
      ? payload
      : {
          page_path: pagePath,
          // Não ampliar a coleta com queries/fragmentos digitados na URL. A
          // atribuição de campanha continua nos campos consentidos já existentes.
          page_location:
            typeof window !== "undefined"
              ? window.location.href.split(/[?#]/, 1)[0]
              : "",
          page_title: typeof document !== "undefined" ? document.title : "",
          page_type: inferPageType(pagePath),
          ...getRegionalDimensions(pagePath),
          ...getTrafficDimensions(),
          ...payload,
        };
  pushDataLayer({ event: eventName, ...eventPayload });

  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    // GTM lê ecommerce.items; gtag exige items/currency/value na raiz.
    // Preservar o contrato do Data Layer sem enviar o envelope ao GA4.
    const { ecommerce, ...eventParameters } = eventPayload as Record<
      string,
      unknown
    >;
    window.gtag("event", eventName, {
      send_to: GA4_MEASUREMENT_ID,
      ...eventParameters,
      ...(ecommerce && typeof ecommerce === "object" ? ecommerce : {}),
    });
  }
}

/** Evento GA4: visualização de página de veículo (funil Browse → Detalhe → WA). */
export function trackViewItem(params: {
  vehicleId: string | number;
  vehicleName: string;
  price?: number;
  currency?: string;
}): void {
  const pagePath = getPagePath().split(/[?#]/, 1)[0];
  trackBusinessEvent("view_item", {
    page_path: pagePath,
    page_type: inferPageType(pagePath),
    ...getRegionalDimensions(pagePath, params.vehicleId),
    ...getTrafficDimensions(),
    ecommerce: {
      currency: params.currency ?? "BRL",
      value: params.price,
      items: [
        {
          item_id: String(params.vehicleId),
          item_name: params.vehicleName,
          price: params.price,
          currency: params.currency ?? "BRL",
          quantity: 1,
        },
      ],
    },
  });
  // O dataLayer v2 mantém valores entre pushes. Limpar só depois do evento
  // permite que a tag de view_item leia os itens, sem vazá-los ao próximo CTA.
  pushDataLayer({ ecommerce: null });
}

/** Evento GA4: usuário aplicou filtro no estoque. */
export function trackStockFilterApply(params: {
  filters: Record<string, string | undefined>;
  resultCount: number;
}): void {
  const pagePath = getPagePath();
  trackBusinessEvent("stock_filter_apply", {
    page_path: pagePath,
    page_type: inferPageType(pagePath),
    ...getRegionalDimensions(pagePath),
    ...getTrafficDimensions(),
    filters: params.filters,
    result_count: params.resultCount,
  });
}

/** Caminhos usados para continuar a pesquisa a partir da ficha do carro. */
export function trackVehicleDiscoveryClick(params: {
  source: "comparison_block" | "breadcrumb";
  targetType:
    | "inventory"
    | "marca"
    | "modelo"
    | "categoria"
    | "faixa"
    | "combustivel";
  targetSlug: string;
  targetName: string;
  vehicleId: string | number;
  vehicleName: string;
}): void {
  trackBusinessEvent("vehicle_discovery_click", {
    discovery_source: params.source,
    discovery_target_type: params.targetType,
    discovery_target_slug: params.targetSlug,
    discovery_target_name: params.targetName,
    vehicle_id: String(params.vehicleId),
    vehicle_name: params.vehicleName,
  });
}

/** Abertura da ficha a partir do card: botão "Ver carro" vs clique na foto/card. */
export function trackVehicleCardOpen(params: {
  via: "button" | "card";
  vehicleId: string | number;
  vehicleName: string;
  source: string;
  articleContext?: BlogDiscoveryContext;
}): void {
  const pagePath = getPagePath().split(/[?#]/, 1)[0];
  setAutomaticSelectionVehicleId(
    params.source === "estoque_landing" &&
      pagePath.replace(/\/+$/, "") === AUTOMATIC_SELECTION_PATH
      ? String(params.vehicleId)
      : null,
  );
  trackBusinessEvent("vehicle_card_open", {
    page_path: pagePath,
    page_type: inferPageType(pagePath),
    ...getRegionalDimensions(pagePath),
    ...getTrafficDimensions(),
    open_via: params.via,
    card_source: params.source,
    vehicle_id: String(params.vehicleId),
    vehicle_name: params.vehicleName,
    ...(params.articleContext
      ? getBlogDiscoveryDimensions(params.articleContext)
      : {}),
  });
}

interface BlogDiscoveryContext {
  articleSlug: string;
  placement: "vehicle_card" | "article_cta";
  targetPath: string;
}

function getBlogDiscoveryDimensions(
  context: BlogDiscoveryContext,
): Record<string, string> {
  return {
    ...getTrafficDimensions(),
    article_slug: context.articleSlug,
    article_placement: context.placement,
    target_path: context.targetPath,
    page_path: `/blog/${context.articleSlug}`,
    page_type: "blog_post",
  };
}

/** Navegação editorial é consideração, não contato ou conversão comercial. */
export function trackBlogDiscoveryClick(params: {
  articleSlug: string;
  placement: BlogDiscoveryContext["placement"];
  targetHref: string;
  vehicleName?: string;
}): void {
  if (getPrivacyConsentState() !== "accepted") return;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(params.articleSlug)) return;

  let target: URL;
  try {
    const current = new URL(window.location.href);
    target = new URL(params.targetHref, current);
    if (
      !["http:", "https:"].includes(target.protocol) ||
      target.username ||
      target.password ||
      (target.origin !== current.origin &&
        !["netcarmultimarcas.com.br", "www.netcarmultimarcas.com.br"].includes(
          target.hostname,
        ))
    ) {
      return;
    }
  } catch {
    return;
  }

  // Só rotas públicas; não enviar buscas, fragmentos ou dados digitados na URL.
  const targetPath = target.pathname.replace(/\/+$/, "") || "/";
  if (!/^\/[a-z0-9/-]*$/.test(targetPath)) return;
  const pageType = inferPageType(targetPath);
  const articleContext: BlogDiscoveryContext = {
    articleSlug: params.articleSlug,
    placement: params.placement,
    targetPath,
  };

  if (pageType === "vehicle_detail") {
    const vehicleId = targetPath.match(
      /^\/veiculo\/(?:[a-z0-9]+-)*([1-9]\d*)$/,
    )?.[1];
    if (!vehicleId) return;
    // O artigo usa um card próprio: manter uma única abertura no evento comum.
    trackVehicleCardOpen({
      via: "card",
      vehicleId,
      vehicleName: params.vehicleName ?? "",
      source: "blog_article",
      articleContext,
    });
    return;
  }

  if (
    [
      "inventory",
      "brand_landing",
      "comparison",
      "city_buy",
      "regional_hub",
      "sell",
      "city_sell",
      "financing",
      "selection_process",
    ].includes(pageType)
  ) {
    trackBusinessEvent(
      "blog_discovery_click",
      getBlogDiscoveryDimensions(articleContext),
    );
  }
}

/** Clique para abrir um vídeo externo; não equivale a reprodução nem a lead. */
export function trackVehicleVideoClick(vehicleId: string): void {
  if (getPrivacyConsentState() !== "accepted") return;
  // Manter o contrato mínimo de vídeo: opt-in, ID do carro e posição do link,
  // sem ampliar esse evento com atribuição, cookies ou contato comercial.
  trackBusinessEvent(
    "vehicle_video_click",
    {
      vehicle_id: vehicleId,
      video_provider: "instagram",
      video_placement: "vehicle_gallery",
      page_type: "vehicle_detail",
    },
    { includeContext: false },
  );
}

let comparisonIsReady = false;

/** Reinicia o marco quando uma nova tela do comparador e aberta. */
export function resetComparisonTracking(): void {
  comparisonIsReady = false;
}

/** Interações do comparador são sinais de consideração, nunca conversões Ads. */
export function trackCompareInteraction(params: {
  action:
    | "select"
    | "remove"
    | "preset"
    | "view_details"
    | "whatsapp"
    | "share_whatsapp"
    | "copy_link"
    | "from_vehicle"
    | "preselect";
  vehicleIds: Array<string | number>;
  vehicleNames?: string[];
  preset?: string;
}): void {
  trackBusinessEvent(`compare_vehicle_${params.action}`, {
    compare_action: params.action,
    vehicle_ids: params.vehicleIds.map(String),
    vehicle_names: params.vehicleNames,
    comparison_preset: params.preset,
    compare_count: params.vehicleIds.length,
  });

  // "Pronto" é um marco de funil, não cada interação após haver dois carros.
  // Só ações que alteram a seleção podem mudar esse estado.
  if (["select", "remove", "preset", "preselect"].includes(params.action)) {
    const isReady = params.vehicleIds.length >= 2;
    if (isReady && !comparisonIsReady) {
      trackBusinessEvent("comparison_ready", {
        vehicle_ids: params.vehicleIds.map(String),
        vehicle_names: params.vehicleNames,
        compare_count: params.vehicleIds.length,
      });
    }
    comparisonIsReady = isReady;
  }
}

/** Evento GA4: scroll 50% na Home (engajamento). */
export function trackHomeScrollDepth(depthPercent: number): void {
  trackBusinessEvent("scroll_depth_home", {
    scroll_depth_percent: depthPercent,
  });
}

export function trackPageView(path?: string, title?: string): void {
  const pagePath = path ?? getPagePath();
  const vehicleId = detailVehicleId(pagePath);
  if (vehicleId !== getAutomaticSelectionVehicleId()) {
    setAutomaticSelectionVehicleId(null);
  }
  const pageTitle =
    title ?? (typeof document !== "undefined" ? document.title : "");
  const pageLocation =
    typeof window !== "undefined" ? window.location.href : "";
  const pageType = inferPageType(pagePath);
  const regionalDimensions = getRegionalDimensions(pagePath, vehicleId);
  const trafficDimensions = getTrafficDimensions();

  // Configura a página antes dos eventos que dependem do contexto dessa rota.
  if (typeof window.gtag === "function") {
    window.gtag("config", GA4_MEASUREMENT_ID, {
      page_path: pagePath,
      page_title: pageTitle,
      page_location: pageLocation,
      page_type: pageType,
      ...regionalDimensions,
      ...trafficDimensions,
    });
  }

  pushDataLayer({
    event: "virtual_page_view",
    page_path: pagePath,
    page_title: pageTitle,
    page_location: pageLocation,
    page_type: pageType,
    ...regionalDimensions,
    ...trafficDimensions,
  });

  if (
    ["city_buy", "city_sell", "regional_hub", "event_landing"].includes(
      pageType,
    )
  ) {
    trackBusinessEvent("regional_landing_view", {
      page_type: pageType,
      page_path: pagePath,
      ...regionalDimensions,
      ...trafficDimensions,
    });
  }

  // O Pixel base registra a Home no HTML. Em navegação SPA, registra só a rota nova.
  if (
    canSendMetaEvent() &&
    typeof window.fbq === "function" &&
    window.__netcarMetaLastPagePath !== pagePath
  ) {
    window.fbq("track", "PageView");
    window.__netcarMetaLastPagePath = pagePath;
  }
}

/** Evento para CTAs de páginas regionais e landings de estoque. */
export function trackRegionalCtaClick(
  action: string,
  pagePath = getPagePath(),
): void {
  const pageType = inferPageType(pagePath);
  if (
    ![
      "city_buy",
      "city_sell",
      "regional_hub",
      "brand_landing",
      "event_landing",
    ].includes(pageType)
  ) {
    return;
  }

  trackBusinessEvent("regional_cta_click", {
    regional_action: action,
    page_type: pageType,
    page_path: pagePath,
    ...getRegionalDimensions(pagePath),
    ...getTrafficDimensions(),
  });

  if (action.includes("stock") || action.startsWith("city_buy_")) {
    trackBusinessEvent("regional_stock_click", {
      regional_action: action,
      page_type: pageType,
      page_path: pagePath,
      ...getRegionalDimensions(pagePath),
      ...getTrafficDimensions(),
    });
  }
}

export function trackTrustSectionView(
  section: string,
  pagePath = getPagePath(),
): void {
  trackBusinessEvent("trust_section_view", {
    trust_section: section,
    page_type: inferPageType(pagePath),
    page_path: pagePath,
    ...getRegionalDimensions(pagePath),
    ...getTrafficDimensions(),
  });
}

/** Mede se a nova proposta de confiança leva o cliente ao estoque ou contato. */
export function trackSelectionCampaignCta(
  action: "learn_process" | "view_stock" | "whatsapp",
  placement: "home" | "campaign_hero" | "campaign_final",
  pagePath = getPagePath(),
): void {
  trackBusinessEvent("selection_campaign_cta", {
    selection_action: action,
    selection_placement: placement,
    page_type: inferPageType(pagePath),
    page_path: pagePath,
    ...getTrafficDimensions(),
  });
}

export function trackSellEvaluation(
  stage: "start" | "completed",
  cityName?: string,
  evaluationType?: "direct_purchase" | "trade_in",
  pagePath = getPagePath(),
): void {
  trackBusinessEvent(`sell_evaluation_${stage}`, {
    city_name: cityName,
    evaluation_type: evaluationType,
    page_type: inferPageType(pagePath),
    page_path: pagePath,
    ...getRegionalDimensions(pagePath),
    ...getTrafficDimensions(),
  });

  if (stage === "completed") {
    trackBusinessEvent("form_submit", {
      form_name: "sell_evaluation",
      form_destination: "whatsapp",
      city_name: cityName,
      evaluation_type: evaluationType,
      page_type: inferPageType(pagePath),
      page_path: pagePath,
      ...getRegionalDimensions(pagePath),
      ...getTrafficDimensions(),
    });
    trackBusinessEvent("lead_intent", {
      lead_type: "sell_evaluation",
      city_name: cityName,
      evaluation_type: evaluationType,
      page_path: pagePath,
      ...getRegionalDimensions(pagePath),
      ...getTrafficDimensions(),
    });
  }
}

export function trackPhoneClick(params: {
  phoneNumber: string;
  source?: string;
  pagePath?: string;
}): void {
  const pagePath = params.pagePath ?? getPagePath();
  trackBusinessEvent("phone_click", {
    phone_number: params.phoneNumber,
    phone_source: params.source ?? "link",
    page_type: inferPageType(pagePath),
    page_path: pagePath,
    ...getRegionalDimensions(pagePath),
    ...getTrafficDimensions(),
  });
  if (canSendMetaEvent() && typeof window.fbq === "function") {
    window.fbq("track", "Contact", { content_name: "phone_call" });
  }
}

export function trackContactFormSubmit(pagePath = getPagePath()): void {
  trackBusinessEvent("contact_form_submit", {
    form_destination: "whatsapp",
    page_type: inferPageType(pagePath),
    page_path: pagePath,
    ...getTrafficDimensions(),
  });
  trackBusinessEvent("form_submit", {
    form_name: "contact",
    form_destination: "whatsapp",
    page_type: inferPageType(pagePath),
    page_path: pagePath,
    ...getTrafficDimensions(),
  });
  trackBusinessEvent("lead_intent", {
    lead_type: "contact_form",
    form_destination: "whatsapp",
    page_type: inferPageType(pagePath),
    page_path: pagePath,
    ...getTrafficDimensions(),
  });
}

/**
 * `generate_lead` é reservado a um lead confirmado pelo CRM/backend. O
 * front-end não deve inferi-lo apenas porque abriu uma conversa no WhatsApp.
 */
export function trackConfirmedLead(params: {
  leadId: string;
  leadType: string;
  pagePath?: string;
  clickId?: string;
  waRef?: string;
}): void {
  const pagePath = params.pagePath ?? getPagePath();
  trackBusinessEvent("generate_lead", {
    lead_id: params.leadId,
    lead_type: params.leadType,
    click_id: params.clickId,
    wa_ref: params.waRef,
    page_type: inferPageType(pagePath),
    page_path: pagePath,
    ...getRegionalDimensions(pagePath),
    ...getTrafficDimensions(),
  });
}

function normalizeAnalyticsToken(value: string, fallback: string): string {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return normalized || fallback;
}

function normalizeWhatsAppSource(source: string): string {
  const raw = normalizeAnalyticsToken(source, "content_link");
  if (raw === "hero") return "vehicle_hero";
  if (raw.startsWith("detalhe_vendido")) return "vehicle_unavailable";
  if (raw.startsWith("detalhe_trade")) return "vehicle_trade";
  if (raw.startsWith("sidebar_")) return "vehicle_sidebar";
  if (raw.startsWith("seminovos_")) return "inventory";
  if (raw === "link") return "content_link";
  return raw;
}

function getWhatsAppPayload(
  params: WhatsAppClickParams,
  identity: WhatsAppClickIdentity | undefined,
  conversion: "commercial" | "support",
): Record<string, unknown> {
  // Nunca transporte a query da página dentro do evento de WhatsApp.
  const pagePath = (params.pagePath ?? getPagePath()).split(/[?#]/, 1)[0];
  const sourceRaw = params.source || "link";
  const intentRaw = params.intent ?? "general";
  return {
    ...(identity
      ? {
          click_id: identity.clickId,
          wa_ref: identity.waRef,
          wa_event_id: `wa_${identity.clickId}`,
        }
      : {}),
    wa_source: normalizeWhatsAppSource(sourceRaw),
    wa_source_raw: sourceRaw,
    wa_intent: normalizeAnalyticsToken(intentRaw, "general"),
    wa_intent_raw: intentRaw,
    wa_conversion: conversion,
    wa_vehicle_id:
      params.vehicleId != null ? String(params.vehicleId) : undefined,
    wa_vehicle_name: params.vehicleName,
    wa_page_type: inferPageType(pagePath),
    page_path: pagePath,
    page_location:
      typeof window !== "undefined" ? window.location.href.split(/[?#]/, 1)[0] : "",
    ...getRegionalDimensions(pagePath, conversion === "commercial" ? params.vehicleId : undefined),
    ...(identity
      ? getTrafficDimensions()
      : { privacy_consent: getPrivacyConsentState() }),
  };
}

const emittedClickIds = new Set<string>();

/**
 * Um mesmo handler pode passar pelo componente e pela delegação global. A
 * identidade pertence ao gesto. Esta proteção cobre o mesmo click_id dentro
 * de um turno de execução, independentemente da proteção contra rajadas.
 */
function reserveClickIdentity(clickId: string): boolean {
  if (emittedClickIds.has(clickId)) return false;
  emittedClickIds.add(clickId);
  const release = () => emittedClickIds.delete(clickId);
  if (typeof queueMicrotask === "function") queueMicrotask(release);
  else setTimeout(release, 0);
  return true;
}

/**
 * Mede uma abertura de WhatsApp. O dataLayer comercial mantém o contrato do
 * Google Ads/GTM; a chamada direta de GA4 conserva a medição quando o container
 * não tiver tag de evento GA4. Ambos compartilham o mesmo event_id/click_id.
 */
export function trackWhatsAppClick(params: WhatsAppClickParams): void {
  const hasMeasurementConsent = getPrivacyConsentState() === "accepted";
  const clickIdentity = params.clickIdentity ?? createWhatsAppClickIdentity();
  if (!reserveClickIdentity(clickIdentity.clickId)) return;
  // Sem consentimento, GA4/GTM/Meta ficam anônimos (Consent Mode). O log
  // próprio recebe só a referência do gesto para ligar a conversa ao carro.
  const identity = hasMeasurementConsent ? clickIdentity : undefined;
  const conversion = params.conversion ?? "commercial";
  const payload = getWhatsAppPayload(params, identity, conversion);

  logWaClick(clickIdentity, {
    event_name:
      conversion === "support" ? "whatsapp_support_click" : "whatsapp_click",
    ...payload,
  });

  if (conversion === "support") {
    pushDataLayer({ event: "whatsapp_support_click", ...payload });
    if (typeof window.gtag === "function") {
      window.gtag("event", "whatsapp_support_click", {
        send_to: GA4_MEASUREMENT_ID,
        ...payload,
      });
    }
    return;
  }

  pushDataLayer({
    event: "whatsapp_click",
    ...payload,
    wa_ads_conversion: true,
  });
  // Evita que o flag de conversão Ads vaze para o próximo evento GTM.
  pushDataLayer({ wa_ads_conversion: false });

  if (typeof window.gtag === "function") {
    window.gtag("event", "whatsapp_click", {
      send_to: GA4_MEASUREMENT_ID,
      ...payload,
      wa_ads_conversion: false,
    });
  }

  if (identity && canSendMetaEvent() && typeof window.fbq === "function") {
    const metaParams = {
      content_name: "whatsapp",
      content_category: payload.wa_intent,
      content_ids:
        params.vehicleId != null ? [String(params.vehicleId)] : undefined,
      content_type: params.vehicleId != null ? "vehicle" : undefined,
      source: payload.wa_source,
      wa_ref: identity.waRef,
      click_id: identity.clickId,
    };
    window.fbq("track", "Contact", metaParams, {
      eventID: `wa_${identity.clickId}`,
    });
    window.fbq("trackCustom", "WhatsAppClick", {
      source: payload.wa_source,
      intent: payload.wa_intent,
      vehicle_id:
        params.vehicleId != null ? String(params.vehicleId) : undefined,
      wa_ref: identity.waRef,
      click_id: identity.clickId,
    });
  }
}

// Só nesta aba. Nenhum identificador de anúncio, texto ou telefone na chave.
const recentOpenings = new Map<
  string,
  {
    times: number[];
    lastAttempt: number;
    burst: boolean;
    identity: WhatsAppClickIdentity;
  }
>();
const burstWindowMs = 10_000;
const maxPerSecond = 5;
const maxPerWindow = 12;

/** Tentativas rápidas continuam abrindo o WhatsApp com uma referência válida.
 * Em uma rajada anormal, só voltamos a medir após 10 s de pausa neste CTA.
 */
function measureWhatsAppOpening(
  params: WhatsAppClickParams,
  regionalAction?: string | null,
): WhatsAppClickIdentity {
  const now = performance.now();
  const key = JSON.stringify([
    (params.pagePath ?? getPagePath()).split(/[?#]/, 1)[0],
    params.source,
    params.intent,
    params.vehicleId,
    params.conversion ?? "commercial",
    getPrivacyConsentState(),
  ]);
  for (const [id, entry] of recentOpenings) {
    if (now - entry.lastAttempt >= burstWindowMs) recentOpenings.delete(id);
  }
  const previous = recentOpenings.get(key);
  const times = previous?.times.filter((t) => now - t < burstWindowMs) ?? [];
  const rapid = times.length >= maxPerSecond &&
    now - times[times.length - maxPerSecond] < 1_000;
  if (previous && (previous.burst || times.length >= maxPerWindow || rapid)) {
    previous.lastAttempt = now;
    previous.burst = true;
    return previous.identity;
  }
  if (regionalAction) {
    trackRegionalCtaClick(regionalAction, window.location.pathname);
  }
  const clickIdentity = createWhatsAppClickIdentity();
  recentOpenings.set(key, {
    times: [...times, now],
    lastAttempt: now,
    burst: false,
    identity: clickIdentity,
  });
  trackWhatsAppClick({ ...params, clickIdentity });
  return clickIdentity;
}

export function openWhatsApp(url: string, params: WhatsAppClickParams): void {
  if (!url || url === "#") return;
  const clickIdentity = measureWhatsAppOpening(params);
  window.open(
    appendWaRefToUrl(url, clickIdentity),
    "_blank",
    "noopener,noreferrer",
  );
}

function inferSourceFromElement(el: HTMLElement): WhatsAppClickSource {
  const tagged = el.closest("[data-wa-source]");
  if (tagged) {
    return (
      (tagged.getAttribute("data-wa-source") as WhatsAppClickSource) || "link"
    );
  }
  if (el.closest("header")) return "header";
  if (el.closest("footer")) return "footer";
  if (el.closest("#conteudo-principal")) return "link";
  return "link";
}

/**
 * Contrato para CTAs não comerciais: `data-wa-conversion="support"`.
 * Também protege o Nethelp existente até que seus componentes recebam o
 * atributo. Esses cliques continuam observáveis, mas nunca chegam a Ads ou
 * Meta Contact.
 */
function inferWhatsAppConversionFromElement(
  el: HTMLAnchorElement,
): "commercial" | "support" {
  const explicit = el
    .closest("[data-wa-conversion]")
    ?.getAttribute("data-wa-conversion")
    ?.trim()
    .toLowerCase();
  if (["support", "non_commercial", "false", "0"].includes(explicit ?? "")) {
    return "support";
  }

  const href = el.href || "";
  const intent = el.getAttribute("data-wa-intent") ?? "";
  const label = el.textContent ?? "";
  if (
    /5551995109169/.test(href.replace(/\D/g, "")) ||
    /support|suporte|nethelp/i.test(`${intent} ${label}`)
  ) {
    return "support";
  }
  return "commercial";
}

/** Delegação global: captura cliques em links wa.me (GTM link trigger falha no SPA). */
export function initAnalytics(): void {
  if (typeof window === "undefined" || window.__netcarAnalyticsInit) return;
  window.__netcarAnalyticsInit = true;

  captureTrafficSource();

  document.addEventListener(
    "click",
    (event) => {
      // A navegação segue nativa. Scripts não produzem conversões comerciais.
      if (!event.isTrusted) return;
      const anchor = (event.target as Element | null)?.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      const regionalAction = anchor.getAttribute("data-regional-action");
      const href = anchor.href || "";
      const isWhatsApp = /^https?:\/\/(wa\.me|api\.whatsapp\.com)(?:\/|$)/i.test(href);
      if (regionalAction && !isWhatsApp) trackRegionalCtaClick(regionalAction);
      if (href.startsWith("tel:")) {
        trackPhoneClick({
          phoneNumber: href.replace(/^tel:/, ""),
          source:
            anchor.getAttribute("data-phone-source") ??
            (anchor.closest("header")
              ? "header"
              : anchor.closest("footer")
                ? "footer"
                : "content"),
        });
        return;
      }
      if (!isWhatsApp) return;
      const clickIdentity = measureWhatsAppOpening({
        source: inferSourceFromElement(anchor),
        intent: anchor.getAttribute("data-wa-intent") ?? "link_click",
        vehicleId: anchor.getAttribute("data-wa-vehicle-id") ?? undefined,
        vehicleName: anchor.getAttribute("data-wa-vehicle-name") ?? undefined,
        conversion: inferWhatsAppConversionFromElement(anchor),
      }, regionalAction);
      // Anexa a referência curta da mesma identidade antes da navegação.
      anchor.href = appendWaRefToUrl(href, clickIdentity);
    },
    true,
  );
}
