import { withFactoryEquipment } from "../lib/factoryEquipment";
import type { FactoryEquipmentRule } from "@/lib/vehicleEquipment";
import { axiosInstance } from "../axios-instance";
import { config } from "../config";
import { extractVehicleIdFromSlug } from "@/lib/slug";
import { resolveIcheckAttachment } from "@/lib/icheckMetadata";
import { sanitizeVehicleImages } from "@/lib/vehicleImagePolicy.mjs";
import type { WarrantyCatalogVehicle } from "@/lib/factoryWarranty";
import { factoryWarrantyCatalogFromApi } from "@/lib/factoryWarrantyCatalog.js";
import {
  mapVehicleOptional,
  type RawVehicleOptional,
} from "../lib/mapVehicleOptional";

export interface VehicleImagesSite {
  capa: string | null;
  capa_thumb: string | null;
  capa_opengraph: string | null;
  galeria: string[];
  tem_fotos?: number; // Flag indicando se o carro possui fotos na base (0 = não possui, usa fotos do banner, 1 = possui fotos na base)
}

export interface Vehicle {
  id: string;
  name: string;
  slug: string;
  price: number;
  preco_com_troca?: number;
  year: number; // Ano modelo
  anoFabricacao?: number; // Ano de fabricação
  /** Preserve an explicit source market; never infer BR from missing data. */
  market?: string;
  km: number;
  /** Dados originais do gate; nunca incluem identificadores administrativos. */
  factoryWarrantyVehicle?: WarrantyCatalogVehicle | null;
  images: string[]; // Thumbnails (para cards e miniaturas)
  fullImages?: string[]; // Imagens em alta resolução (para galeria)
  imagens_site?: VehicleImagesSite; // Imagens organizadas para uso no site
  marca?: string;
  modelo?: string;
  // Campos adicionais da API
  cor?: string;
  motor?: string;
  combustivel?: string;
  cambio?: string;
  potencia?: string;
  placa?: string;
  portas?: number;
  lugares?: number;
  valor_formatado?: string;
  preco_com_troca_formatado?: string;
  categoria?: string;
  opcionais?: Array<{ tag: string; descricao: string }>;
  factoryEquipmentRules?: FactoryEquipmentRule[];
  diferenciais?: Array<{ tag: string; descricao: string }>; // Opcionais do tipo Piado (diferenciais)
  pdf?: string; // Nome do arquivo PDF
  pdf_url?: string; // URL relativa do PDF
  icheckAttachmentInvalid?: boolean; // Anexo rejeitado: não anunciar como certificado
  fotos?: string[]; // Deprecated - usar fullImages ao invés
  destaque?: number;
  promocao?: number;
}

export interface ApiVehicleResponse {
  success: boolean;
  message: string;
  data: Array<{
    id: string;
    marca: string;
    modelo: string;
    ano: number; // Ano modelo
    ano_fabricacao?: number | null; // Ano de fabricação
    market?: string;
    valor: number;
    valor_formatado: string;
    preco_com_troca: number;
    preco_com_troca_formatado: string;
    tem_desconto: number;
    valor_sem_desconto: number | null;
    cor: string;
    motor: string;
    combustivel: string;
    cambio: string;
    potencia: string;
    km: number;
    placa: string;
    chassi: string | null;
    renavam: string | null;
    portas: number;
    lugares: number;
    direcao: string | null;
    ar_condicionado: string | null;
    vidros_eletricos: string | null;
    travas_eletricas: string | null;
    airbag: string | null;
    abs: string | null;
    alarme: string | null;
    som: string | null;
    rodas: string | null;
    pneus: string | null;
    freios: string | null;
    suspensao: string | null;
    motor_status: string | null;
    cambio_status: string | null;
    pintura_status: string | null;
    lataria_status: string | null;
    interior_status: string | null;
    pneus_status: string | null;
    documentacao: string | null;
    observacoes: string | null;
    link: string;
    have_galery: number;
    opcionais: Array<string | RawVehicleOptional>;
    imagens: {
      thumb: string[];
      full: string[];
    };
    imagens_site?: {
      capa: string | null;
      capa_thumb: string | null;
      capa_opengraph: string | null;
      galeria: string[];
      tem_fotos?: number; // Flag indicando se o carro possui fotos na base (0 = não possui, usa fotos do banner, 1 = possui fotos na base)
    };
    pdf?: string; // Nome do arquivo PDF
    pdf_url?: string; // URL relativa do PDF
    data_cadastro: string | null;
    data_atualizacao: string | null;
    status: string | null;
    destaque: number;
    promocao: number;
    categoria?: string;
    diferenciais?: Array<{
      tag: string;
      descricao: string;
    }>; // Opcionais do tipo Piado (diferenciais)
  }>;
  total_results: number;
  limit?: number;
  offset?: number;
}

export interface VehiclesQuery {
  montadora?: string; // Alias para marca (conforme API)
  marca?: string; // Mantido para compatibilidade
  modelo?: string;
  valor_min?: string | number; // Alias para precoMin (conforme API)
  valor_max?: string | number; // Alias para precoMax (conforme API)
  precoMin?: string | number; // Mantido para compatibilidade
  precoMax?: string | number; // Mantido para compatibilidade
  ano_min?: string | number; // Alias para anoMin (conforme API)
  ano_max?: string | number; // Alias para anoMax (conforme API)
  anoMin?: string | number; // Mantido para compatibilidade
  anoMax?: string | number; // Mantido para compatibilidade
  cambio?: string;
  combustivel?: string;
  motor?: string;
  cor?: string;
  categoria?: string;
  opcional?: string; // Tag de um único opcional
  opcionais?: string; // Múltiplas tags separadas por vírgula
  limit?: number; // Número máximo de resultados
  offset?: number; // Número de registros para pular
  fetchAll?: boolean; // Percorre todas as páginas até obter o estoque completo
  /** Inclui registros vendidos (valor <= 0). Uso exclusivo da vitrine /seminovos. */
  includeSold?: boolean;
}

/**
 * Normaliza URLs de imagens que podem vir com caminhos relativos
 */
function normalizeImageUrl(url: string): string {
  if (!url) return "";

  // Remove prefixos relativos como .\/ ou ./
  let normalized = url.replace(/^\.\\?\/+/, "").replace(/\\/g, "/");

  // Se já é uma URL completa, retorna como está
  if (normalized.startsWith("http://") || normalized.startsWith("https://")) {
    return normalized;
  }

  // Remove espaços e caracteres especiais do nome do arquivo
  normalized = normalized.trim();

  // Se começa com /, adiciona o domínio base
  if (normalized.startsWith("/")) {
    const baseDomain = config.apiBaseUrl.replace("/api/v1", "");
    return `${baseDomain}${normalized}`;
  }

  // Caso contrário, adiciona o caminho base completo
  const baseDomain = config.apiBaseUrl.replace("/api/v1", "");
  return `${baseDomain}/${normalized}`;
}

/** A document CTA requires an actual PDF URL from the catalog's attachment area. */
function resolveVehiclePdf(apiVehicle: {
  pdf?: string | null;
  pdf_url?: string | null;
}): { pdf?: string; pdf_url?: string; icheckAttachmentInvalid?: boolean } {
  if (!apiVehicle.pdf && !apiVehicle.pdf_url) return {};
  const attachment = resolveIcheckAttachment({
    pdf: apiVehicle.pdf || undefined,
    pdf_url: apiVehicle.pdf_url || undefined,
  });
  if (!attachment) return { icheckAttachmentInvalid: true };
  return { pdf: attachment.filename, pdf_url: attachment.url };
}

export async function fetchVehicles(query?: VehiclesQuery): Promise<Vehicle[]> {
  try {
    // Constrói os parâmetros da query string
    const params = new URLSearchParams();

    // Montadora/Marca
    if (query?.montadora) {
      params.append("montadora", query.montadora);
    } else if (query?.marca) {
      params.append("montadora", query.marca);
    }

    // Modelo
    if (query?.modelo) {
      params.append("modelo", query.modelo);
    }

    // Preço
    if (query?.valor_min !== undefined) {
      params.append("valor_min", String(query.valor_min));
    } else if (query?.precoMin !== undefined) {
      params.append("valor_min", String(query.precoMin));
    }

    if (query?.valor_max !== undefined) {
      params.append("valor_max", String(query.valor_max));
    } else if (query?.precoMax !== undefined) {
      params.append("valor_max", String(query.precoMax));
    }

    // Ano
    if (query?.ano_min !== undefined) {
      params.append("ano_min", String(query.ano_min));
    } else if (query?.anoMin !== undefined) {
      params.append("ano_min", String(query.anoMin));
    }

    if (query?.ano_max !== undefined) {
      params.append("ano_max", String(query.ano_max));
    } else if (query?.anoMax !== undefined) {
      params.append("ano_max", String(query.anoMax));
    }

    // Filtros adicionais
    if (query?.cambio) {
      params.append("cambio", query.cambio);
    }

    if (query?.combustivel) {
      params.append("combustivel", query.combustivel);
    }

    if (query?.motor) {
      params.append("motor", query.motor);
    }

    if (query?.cor) {
      params.append("cor", query.cor);
    }

    if (query?.categoria) {
      params.append("categoria", query.categoria);
    }

    // Opcionais
    if (query?.opcional) {
      params.append("opcional", query.opcional);
    }

    if (query?.opcionais) {
      params.append("opcionais", query.opcionais);
    }

    const fetchPage = async (limit: number, offset: number) => {
      const pageParams = new URLSearchParams(params);
      pageParams.set("limit", String(limit));
      pageParams.set("offset", String(offset));
      const url = `${config.apiBaseUrl}/veiculos.php?${pageParams.toString()}`;
      const page = await axiosInstance.get<ApiVehicleResponse>(url, {
        cache: "no-store",
        validateStatus: (status) => status === 200 || status === 404,
      });
      if (page.status === 404 && page.data?.success === false &&
          page.data.message === "Nenhum carro encontrado" &&
          Array.isArray(page.data.data) && page.data.data.length === 0 && page.data.total_results === 0) {
        return { ...page, data: { ...page.data, success: true } };
      }
      if (page.status !== 200) throw new Error("Falha ao carregar página do estoque");
      return page;
    };

    const requestedLimit = query?.limit !== undefined ? query.limit : 100;
    const requestedOffset = query?.offset ?? 0;
    const pageSize = query?.fetchAll ? 500 : requestedLimit;
    const response = await fetchPage(pageSize, requestedOffset);

    if (response.data?.success !== true || !Array.isArray(response.data.data)) {
      throw new Error("API de veículos retornou uma resposta inválida");
    }

    let apiVehicles = response.data.data;

    if (query?.fetchAll) {
      const seenVehicleIds = new Set(
        apiVehicles.map((vehicle) => String(vehicle.id)),
      );
      let currentPage = response.data.data;
      let reportedLimit = Number(response.data.limit);
      let nextOffset = requestedOffset + apiVehicles.length;

      // A API pode limitar internamente o tamanho de cada página. Avança pela
      // quantidade realmente recebida até a primeira página vazia. O
      // `total_results` informa apenas o tamanho da página, não o total do XML.
      while (currentPage.length > 0 && !(reportedLimit > 0 && currentPage.length < reportedLimit)) {
        const pageResponse = await fetchPage(pageSize, nextOffset);
        const pageVehicles = pageResponse.data?.data;
        if (
          pageResponse.data?.success !== true ||
          !Array.isArray(pageVehicles)
        ) {
          throw new Error("API de veículos retornou uma página inválida");
        }
        if (pageVehicles.length === 0) {
          break;
        }

        const newVehicles = pageVehicles.filter((vehicle) => {
          const id = String(vehicle.id);
          if (seenVehicleIds.has(id)) return false;
          seenVehicleIds.add(id);
          return true;
        });
        if (newVehicles.length === 0) break;

        apiVehicles = apiVehicles.concat(newVehicles);
        currentPage = pageVehicles;
        reportedLimit = Number(pageResponse.data.limit);
        nextOffset += pageVehicles.length;
      }
    }

    // A API também devolve vendidos com valor 0. Eles só entram quando a rota
    // de showroom solicita explicitamente; todos os demais consumidores
    // (Home, comparador, landings e previews) continuam disponíveis-only.
    const scopedVehicles = query?.includeSold
      ? apiVehicles
      : apiVehicles.filter((apiVehicle) => Number(apiVehicle.valor) > 0);

    const observedAt = Date.now();
    // Mapeia os dados da API para a interface Vehicle
    const vehicles: Vehicle[] = scopedVehicles.map((rawVehicle) => {
      const apiVehicle = sanitizeVehicleImages(rawVehicle);
      // Normaliza as URLs das imagens thumbnails (para cards)
      const thumbUrls = apiVehicle.imagens?.thumb?.length
        ? apiVehicle.imagens.thumb
        : apiVehicle.imagens?.full?.length
          ? apiVehicle.imagens.full
          : [];
      const normalizedThumbs = thumbUrls.map(normalizeImageUrl);

      // Normaliza as URLs das imagens em alta resolução (para galeria)
      const fullUrls = apiVehicle.imagens?.full?.length
        ? apiVehicle.imagens.full
        : apiVehicle.imagens?.thumb?.length
          ? apiVehicle.imagens.thumb
          : [];
      const normalizedFullImages = fullUrls.map(normalizeImageUrl);

      const pdfAttachment = resolveVehiclePdf(apiVehicle);

      // Normaliza imagens_site se existir
      let imagensSite: VehicleImagesSite | undefined;
      if (apiVehicle.imagens_site) {
        imagensSite = {
          capa: apiVehicle.imagens_site.capa
            ? normalizeImageUrl(apiVehicle.imagens_site.capa)
            : null,
          capa_thumb: apiVehicle.imagens_site.capa_thumb
            ? normalizeImageUrl(apiVehicle.imagens_site.capa_thumb)
            : null,
          capa_opengraph: apiVehicle.imagens_site.capa_opengraph
            ? normalizeImageUrl(apiVehicle.imagens_site.capa_opengraph)
            : null,
          galeria:
            apiVehicle.imagens_site.galeria?.map(normalizeImageUrl) || [],
          tem_fotos:
            apiVehicle.imagens_site.tem_fotos ?? apiVehicle.have_galery, // Usa tem_fotos da API ou fallback para have_galery
        };
      }

      return {
        id: apiVehicle.id,
        name: `${apiVehicle.marca} ${apiVehicle.modelo}`,
        slug: apiVehicle.link || apiVehicle.id,
        price: apiVehicle.valor || 0,
        preco_com_troca: apiVehicle.preco_com_troca,
        year: apiVehicle.ano, // Ano modelo
        anoFabricacao: apiVehicle.ano_fabricacao || undefined, // Ano de fabricação
        ...(typeof apiVehicle.market === "string" ? { market: apiVehicle.market } : {}),
        km: apiVehicle.km,
        factoryWarrantyVehicle: factoryWarrantyCatalogFromApi(rawVehicle, {
          observedAt,
        }),
        images: normalizedThumbs, // Thumbnails para cards
        fullImages: normalizedFullImages, // Imagens em alta resolução para galeria
        imagens_site: imagensSite, // Imagens organizadas para uso no site
        marca: apiVehicle.marca,
        modelo: apiVehicle.modelo,
        cor: apiVehicle.cor,
        motor: apiVehicle.motor,
        combustivel: apiVehicle.combustivel,
        cambio: apiVehicle.cambio,
        potencia: apiVehicle.potencia,
        placa: apiVehicle.placa,
        portas: apiVehicle.portas,
        lugares: apiVehicle.lugares,
        valor_formatado: apiVehicle.valor_formatado,
        preco_com_troca_formatado: apiVehicle.preco_com_troca_formatado,
        categoria: apiVehicle.categoria,
        opcionais:
          apiVehicle.opcionais?.map(mapVehicleOptional) || [],
        diferenciais:
          apiVehicle.diferenciais?.map((diff) => ({
            tag: diff.tag,
            descricao: diff.descricao,
          })) || [],
        ...pdfAttachment,
        destaque: apiVehicle.destaque,
        promocao: apiVehicle.promocao,
      };
    });

    return await withFactoryEquipment(vehicles);
  } catch (error) {
    console.error("Erro ao buscar veículos:", error);
    // React Query preserva `initialData`/último resultado bem-sucedido quando
    // um refetch falha. Resolver a falha como [] apagava o bootstrap do estoque.
    throw error;
  }
}

export async function fetchVehicleById(id: string | number): Promise<Vehicle> {
  try {
    const response = await axiosInstance.get<ApiVehicleResponse>(
      `${config.apiBaseUrl}/veiculos/id/${id}`,
      { cache: "no-store" },
    );

    if (
      response.data?.success !== true ||
      !Array.isArray(response.data.data) ||
      response.data.data.length === 0
    ) {
      throw new Error("Vehicle not found");
    }

    if (
      response.data.data.length !== 1 ||
      String(response.data.data[0]?.id) !== String(id)
    ) {
      throw new Error("API de veículo retornou uma identidade inválida");
    }

    const rawVehicle = response.data.data[0];
    const observedAt = Date.now();
    const apiVehicle = sanitizeVehicleImages(rawVehicle);

    // Normaliza as URLs das imagens thumbnails (para cards e miniaturas)
    const thumbUrls = apiVehicle.imagens?.thumb?.length
      ? apiVehicle.imagens.thumb
      : apiVehicle.imagens?.full?.length
        ? apiVehicle.imagens.full
        : [];
    const normalizedThumbs = thumbUrls.map(normalizeImageUrl);

    // Normaliza as URLs das imagens em alta resolução (para galeria)
    const fullUrls = apiVehicle.imagens?.full?.length
      ? apiVehicle.imagens.full
      : apiVehicle.imagens?.thumb?.length
        ? apiVehicle.imagens.thumb
        : [];
    const normalizedFullImages = fullUrls.map(normalizeImageUrl);

    // Normaliza imagens_site se existir
    let imagensSite: VehicleImagesSite | undefined;
    if (apiVehicle.imagens_site) {
      imagensSite = {
        capa: apiVehicle.imagens_site.capa
          ? normalizeImageUrl(apiVehicle.imagens_site.capa)
          : null,
        capa_thumb: apiVehicle.imagens_site.capa_thumb
          ? normalizeImageUrl(apiVehicle.imagens_site.capa_thumb)
          : null,
        capa_opengraph: apiVehicle.imagens_site.capa_opengraph
          ? normalizeImageUrl(apiVehicle.imagens_site.capa_opengraph)
          : null,
        galeria: apiVehicle.imagens_site.galeria?.map(normalizeImageUrl) || [],
        tem_fotos: apiVehicle.imagens_site.tem_fotos ?? apiVehicle.have_galery, // Usa tem_fotos da API ou fallback para have_galery
      };
    }

    const pdfAttachment = resolveVehiclePdf(apiVehicle);

    // Mapeia os dados da API para a interface Vehicle
    const vehicle: Vehicle = {
      id: String(apiVehicle.id),
      name: `${apiVehicle.marca} ${apiVehicle.modelo}`,
      slug: apiVehicle.link || String(apiVehicle.id),
      price: apiVehicle.valor || 0,
      preco_com_troca: apiVehicle.preco_com_troca,
      year: apiVehicle.ano, // Ano modelo
      anoFabricacao: apiVehicle.ano_fabricacao || undefined, // Ano de fabricação
      ...(typeof apiVehicle.market === "string" ? { market: apiVehicle.market } : {}),
      km: apiVehicle.km,
      factoryWarrantyVehicle: factoryWarrantyCatalogFromApi(rawVehicle, {
        observedAt,
      }),
      images: normalizedThumbs, // Thumbnails para cards
      fullImages: normalizedFullImages, // Imagens em alta resolução para galeria
      imagens_site: imagensSite, // Imagens organizadas para uso no site
      marca: apiVehicle.marca,
      modelo: apiVehicle.modelo,
      cor: apiVehicle.cor,
      motor: apiVehicle.motor,
      combustivel: apiVehicle.combustivel,
      cambio: apiVehicle.cambio,
      potencia: apiVehicle.potencia,
      placa: apiVehicle.placa,
      portas: apiVehicle.portas,
      lugares: apiVehicle.lugares,
      valor_formatado: apiVehicle.valor_formatado,
      preco_com_troca_formatado: apiVehicle.preco_com_troca_formatado,
      categoria: apiVehicle.categoria,
      opcionais:
        apiVehicle.opcionais?.map(mapVehicleOptional) || [],
      diferenciais:
        apiVehicle.diferenciais?.map((diff) => ({
          tag: diff.tag,
          descricao: diff.descricao,
        })) || [],
      ...pdfAttachment,
      destaque: apiVehicle.destaque,
      promocao: apiVehicle.promocao,
    };
    return (await withFactoryEquipment([vehicle]))[0];
  } catch (error) {
    console.error("Error fetching vehicle by ID:", error);
    throw error;
  }
}

export async function fetchVehicleBySlug(slug: string): Promise<Vehicle> {
  // Extrai o ID do slug (suporta formato amigável ou apenas ID)
  const vehicleId = extractVehicleIdFromSlug(slug);

  if (!vehicleId) {
    throw new Error(`ID do veículo não encontrado no slug: ${slug}`);
  }

  // Busca o veículo por ID
  return fetchVehicleById(vehicleId);
}

/**
 * Interface para opcionais disponíveis
 */
export interface Optional {
  tag: string;
  descricao: string;
}

export interface ApiOpcionaisResponse {
  success: boolean;
  message?: string;
  data: Optional[];
}

/**
 * Lista todos os opcionais disponíveis para veículos
 */
export async function fetchOpcionais(): Promise<Optional[]> {
  try {
    const response = await axiosInstance.get<ApiOpcionaisResponse>(
      `${config.apiBaseUrl}/veiculos.php?action=opcionais`,
    );

    if (!response.data.success || !response.data.data) {
      console.warn("API retornou sem sucesso ou sem dados");
      return [];
    }

    return response.data.data;
  } catch (error) {
    console.error("Erro ao buscar opcionais:", error);
    return [];
  }
}
