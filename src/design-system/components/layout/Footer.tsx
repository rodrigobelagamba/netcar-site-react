import { Headphones, Instagram, Facebook } from "lucide-react";
import { Link } from "@tanstack/react-router";
import {
  useBannersLoja1Query,
  useBannersLoja2Query,
  usePhoneQuery,
  useAddressQuery,
  useWhatsAppQuery,
  useScheduleQuery,
} from "@/catalog";
import { formatWhatsAppNumber, buildLojaMapsUrl } from "@/lib/formatters";
import { priorityCityPages, priorityLandingPages } from "@/data/seo/navigation";
import { emptySeminovosSearch } from "@/lib/seminovos-search";
import logoNetcar from "@/assets/images/logo-netcar.png";
import { NewYearHoursNote } from "@/features/ano-novo-2027";
import { optimizeStockImage, stockImageSrcSet } from "@/lib/images";
import { openPrivacyPreferences } from "@/components/PrivacyConsent";
import { FACTORY_WARRANTY_NOTE, FACTORY_TRACTION_BATTERY_NOTE } from "@/design-system/components/patterns/FactoryWarrantyBadge";
import { VehicleFipeReference } from "@/design-system/components/patterns/VehicleFipeOfferNote";

const menuLinks = [
  { to: "/como-selecionamos-nossos-carros", label: "Por que Netcar" },
  { to: "/sobre", label: "Sobre" },
  { to: "/seminovos", label: "Estoque", search: emptySeminovosSearch },
  { to: "/entregas", label: "Entregas" },
  { to: "/comparar", label: "Comparar seminovos" },
  { to: "/carro-de-locadora-vale-a-pena", label: "Carro de locadora vale a pena?" },
  { to: "/carro-de-leilao-vale-a-pena", label: "Carro de leilão vale a pena?" },
  { to: "/carro-de-enchente-como-identificar-rs", label: "Carro de enchente no RS" },
  { to: "/indice-seminovos-rs", label: "Panorama de seminovos RS" },
  { to: "/financiamento", label: "Financiamento" },
  { to: "/move-brasil", label: "Move Brasil" },
  { to: "/compra", label: "Netcar compra" },
  { to: "/regioes-atendidas", label: "Regiões atendidas" },
  { to: "/atendimento-24h", label: "Atendimento 24h" },
  { to: "/blog", label: "Atualidades" },
  { to: "/contato", label: "Contato" },
  {
    to: buildLojaMapsUrl("Loja1"),
    label: "Localização",
    external: true,
  },
];

const essentialMenuPaths = new Set([
  "/como-selecionamos-nossos-carros",
  "/seminovos",
  "/comparar",
  "/entregas",
  "/financiamento",
  "/compra",
  "/contato",
]);

function FooterMenuLinks({ links }: { links: typeof menuLinks }) {
  return (
    <ul className="space-y-2.5">
      {links.map((link) => (
        <li key={link.to}>
          {link.external ? (
            <a
              href={link.to}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              {link.label}
            </a>
          ) : (
            <Link
              to={link.to}
              search={"search" in link ? link.search : undefined}
              className="text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              {link.label}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

export function Footer() {
  const { data: bannersLoja1 } = useBannersLoja1Query();
  const { data: bannersLoja2 } = useBannersLoja2Query();
  const { data: phoneLoja1 } = usePhoneQuery("Loja1");
  const { data: phoneLoja2 } = usePhoneQuery("Loja2");
  const { data: addressLoja1 } = useAddressQuery("Loja1");
  const { data: addressLoja2 } = useAddressQuery("Loja2");
  const { data: whatsapp } = useWhatsAppQuery();
  const { data: schedule } = useScheduleQuery();
  const loja1Phone = phoneLoja1?.telefone || "5134737900";
  const loja2Phone = phoneLoja2?.telefone || "5130333900";
  const loja1Address = addressLoja1?.address || "Av. Presidente Vargas, 740 - Centro - Esteio/RS";
  const loja2Address = addressLoja2?.address || "Av. Presidente Vargas, 1106 - Centro - Esteio/RS";

  const getFachadaImage = (
    banners: Array<{ titulo?: string; imagem: string }> | undefined,
    fallback: string,
  ): string => {
    if (!banners || banners.length === 0) return fallback;
    const fachada = banners.find(
      (banner) => banner.titulo?.toLowerCase() === "fachada",
    );
    if (fachada?.imagem) return fachada.imagem;
    return banners[0]?.imagem || fallback;
  };

  const imagemLoja1 = getFachadaImage(bannersLoja1, "/images/loja1.webp");
  const imagemLoja2 = getFachadaImage(bannersLoja2, "/images/loja2.webp");

  const formatPhone = (phone?: string) => {
    if (!phone) return "";
    const cleaned = phone.replace(/\D/g, "");
    if (cleaned.length === 11) {
      return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7)}`;
    }
    if (cleaned.length === 10) {
      return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 6)}-${cleaned.slice(6)}`;
    }
    return phone;
  };

  const phoneHref = (phone?: string) => {
    const digits = phone?.replace(/\D/g, "") ?? "";
    if (!digits) return "#";
    return `tel:+${digits.startsWith("55") ? digits : `55${digits}`}`;
  };

  // Mobile: reserva no fim da página pra barra fixa de WhatsApp (home/ficha)
  // não cobrir o rodapé. Antes ficava no <main> e virava buraco antes do footer.
  return (
    <footer className="w-full font-sans antialiased text-muted-foreground bg-muted px-4 pt-0 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-8 md:pb-0">
      <section className="container-main w-full bg-white rounded-[32px] shadow-sm border border-white pt-8 pb-6 px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[220px_1fr_140px_120px] gap-x-10 gap-y-8 mb-6">
          {/* Coluna 1: Contato & Nethelp */}
          <div className="flex flex-col space-y-6 items-start">
            <div>
              <img
                src={logoNetcar}
                width={149}
                height={38}
                alt="Netcar"
                className="h-8 w-auto object-contain"
                loading="lazy"
              />
              <p className="mt-2 text-sm font-semibold tracking-tight text-[#00616A]">
                Confiança que roda com você
              </p>
            </div>

            {whatsapp?.numero && (
              <div>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">
                  WhatsApp Vendas
                </p>
                <a
                  href={
                    whatsapp.link ||
                    `https://wa.me/${formatWhatsAppNumber(whatsapp.numero)}`
                  }
                  data-wa-source="footer_sales"
                  data-wa-intent="sales_contact"
                  className="text-base text-[#00616A] font-bold hover:underline"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {formatPhone(whatsapp.numero)}
                </a>
              </div>
            )}

            <div>
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-2">
                Atendimento
              </p>
              <div className="text-sm font-semibold text-fg space-y-1">
                <NewYearHoursNote />
                <p>
                  Seg a Sex:{" "}
                  <span className="text-[#00616A]">
                    {schedule?.dias_semana || "9h às 18h"}
                  </span>
                </p>
                <p>
                  Sábado:{" "}
                  <span className="text-[#8A5200]">
                    {schedule?.sabado || "9h às 16h30"}
                  </span>
                </p>
                <p>
                  Jan-Fev (Sáb):{" "}
                  <span className="text-[#8A5200]">9h às 13h30</span>
                </p>
                <p className="text-xs text-muted-foreground font-medium pt-1">
                  Não fechamos ao meio-dia
                </p>
              </div>
            </div>

            <a
              href="https://wa.me/5551995109169?text=Olá!%20Preciso%20de%20suporte%20Nethelp."
              target="_blank"
              rel="noopener noreferrer"
              data-wa-source="footer_nethelp"
              data-wa-intent="post_sale_support"
              data-wa-conversion="support"
              className="bg-gradient-to-b from-tertiary to-blue-dark rounded-xl p-4 text-white shadow-md hover:-translate-y-0.5 transition-transform duration-300"
            >
              <div className="flex items-center gap-2 mb-1.5">
                <div className="p-1 bg-white/20 rounded-lg">
                  <Headphones className="w-4 h-4" />
                </div>
                <span className="font-bold text-sm text-primary">Nethelp</span>
              </div>
              <p className="text-xs leading-snug opacity-90">
                Canal para registrar e acompanhar demandas de pós-venda.
              </p>
            </a>
          </div>

          {/* Coluna 2: Lojas */}
          <div>
            <h2 className="text-[10px] font-bold text-muted-foreground mb-5 uppercase tracking-widest">
              Visite a Netcar
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Loja 1 */}
              <article className="group">
                <a
                  href={buildLojaMapsUrl("Loja1")}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Abrir no Google Maps"
                  className="block cursor-pointer hover:opacity-95 transition-opacity"
                >
                  <div className="aspect-[16/10] rounded-xl overflow-hidden mb-3 relative">
                    <div className="absolute top-2 left-2 bg-primary/90 backdrop-blur px-2.5 py-1 rounded text-[9px] font-bold text-white uppercase tracking-wide z-10">
                      Nº 740
                    </div>
                    <img
                      src={optimizeStockImage(imagemLoja1, 640)}
                      srcSet={stockImageSrcSet(imagemLoja1, [320, 480, 640])}
                      sizes="(max-width: 639px) 100vw, 320px"
                      width={640}
                      height={400}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      alt="Fachada da Netcar Multimarcas na Av. Presidente Vargas, 740"
                      onError={(e) => {
                        if (
                          !e.currentTarget.src.endsWith("/images/loja1.webp")
                        ) {
                          e.currentTarget.srcset = "";
                          e.currentTarget.src = "/images/loja1.webp";
                        }
                      }}
                    />
                  </div>
                  <h3 className="font-bold text-fg text-sm mb-1 group-hover:text-primary transition-colors">
                    Netcar Multimarcas
                  </h3>
                  {loja1Address && (
                    <p
                      className="text-xs text-muted-foreground leading-relaxed mb-2"
                      dangerouslySetInnerHTML={{
                        __html: loja1Address.replace(/ - /g, "<br/>"),
                      }}
                    />
                  )}
                </a>
                {loja1Phone && (
                  <a
                    href={phoneHref(loja1Phone)}
                    data-phone-source="footer_store_1"
                    className="mt-2 inline-flex text-sm font-semibold text-fg hover:text-primary hover:underline"
                  >
                    {formatPhone(loja1Phone)}
                  </a>
                )}
              </article>

              {/* Loja 2 */}
              <article className="group">
                <a
                  href={buildLojaMapsUrl("Loja2")}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Abrir no Google Maps"
                  className="block cursor-pointer hover:opacity-95 transition-opacity"
                >
                  <div className="aspect-[16/10] rounded-xl overflow-hidden mb-3 relative">
                    <div className="absolute top-2 left-2 bg-amber-500/90 backdrop-blur px-2.5 py-1 rounded text-[9px] font-bold text-white uppercase tracking-wide z-10">
                      Filial
                    </div>
                    <img
                      src={optimizeStockImage(imagemLoja2, 640)}
                      srcSet={stockImageSrcSet(imagemLoja2, [320, 480, 640])}
                      sizes="(max-width: 639px) 100vw, 320px"
                      width={640}
                      height={400}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      alt="Fachada da filial Netcar Multimarcas"
                      onError={(e) => {
                        if (
                          !e.currentTarget.src.endsWith("/images/loja2.webp")
                        ) {
                          e.currentTarget.srcset = "";
                          e.currentTarget.src = "/images/loja2.webp";
                        }
                      }}
                    />
                  </div>
                  <h3 className="font-bold text-fg text-sm mb-1 group-hover:text-primary transition-colors">
                    Filial
                  </h3>
                  {loja2Address && (
                    <p
                      className="text-xs text-muted-foreground leading-relaxed mb-2"
                      dangerouslySetInnerHTML={{
                        __html: loja2Address.replace(/ - /g, "<br/>"),
                      }}
                    />
                  )}
                </a>
                {loja2Phone && (
                  <a
                    href={phoneHref(loja2Phone)}
                    data-phone-source="footer_store_2"
                    className="mt-2 inline-flex text-sm font-semibold text-fg hover:text-primary hover:underline"
                  >
                    {formatPhone(loja2Phone)}
                  </a>
                )}
              </article>
            </div>
          </div>

          {/* Coluna 3: Menu */}
          <div>
            <h2 className="text-[10px] font-bold text-muted-foreground mb-5 uppercase tracking-widest">
              Menu
            </h2>
            <FooterMenuLinks
              links={menuLinks.filter((link) => essentialMenuPaths.has(link.to))}
            />
            <details className="mt-3">
              <summary className="cursor-pointer py-1 text-xs font-semibold text-[#00616A] hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">
                Mais páginas
              </summary>
              <div className="pt-3">
                <FooterMenuLinks
                  links={menuLinks.filter((link) => !essentialMenuPaths.has(link.to))}
                />
                <a
                  href="/vagas/consultor-vendas-seminovos/"
                  className="mt-2.5 inline-block text-sm text-muted-foreground hover:text-primary transition-colors"
                >
                  Trabalhe conosco
                </a>
              </div>
            </details>
          </div>

          {/* Coluna 4: Social */}
          <div>
            <h2 className="text-[10px] font-bold text-muted-foreground mb-5 uppercase tracking-widest">
              Conecte-se
            </h2>
            <div className="flex gap-2">
              <a
                href="https://instagram.com/netcar_rc"
                aria-label="Instagram da Netcar"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 flex items-center justify-center rounded-lg border border-border text-muted-foreground hover:border-primary hover:text-primary transition-colors"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href="https://www.facebook.com/NetcarRC"
                aria-label="Facebook da Netcar"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 flex items-center justify-center rounded-lg border border-border text-muted-foreground hover:border-primary hover:text-primary transition-colors"
              >
                <Facebook className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>

        {/* O hub concentra a arquitetura regional; o rodapé destaca só mercados próximos. */}
        <details className="border-t border-border">
          <summary className="cursor-pointer py-3.5 text-xs font-semibold text-fg hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">
            Atendimento regional
          </summary>
          <div className="pb-4">
            <div className="mb-3 flex flex-wrap gap-4 text-xs font-semibold">
              <Link
                to="/regioes-atendidas"
                className="text-[#00616A] hover:underline"
              >
                Ver todas as regiões
              </Link>
              <Link to="/compra" className="text-[#00616A] hover:underline">
                Vender meu carro
              </Link>
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              {priorityCityPages.map((city) => (
                <li key={city.slug}>
                  <Link
                    to="/seminovos-{$citySlug}"
                    params={{ citySlug: city.slug }}
                    className="text-sm text-muted-foreground hover:text-primary transition-colors"
                  >
                    Seminovos perto de {city.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </details>

        {/* Seminovos por marca/categoria (gerado do estoque real) */}
        {priorityLandingPages.length > 0 && (
          <details className="border-t border-border">
            <summary className="cursor-pointer py-3.5 text-xs font-semibold text-fg hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">
              Seminovos por modelo, perfil e orçamento
            </summary>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 pb-4">
              {priorityLandingPages.map((landing) => (
                <li key={landing.slug}>
                  <Link
                    to="/comprar-{$landingSlug}"
                    params={{ landingSlug: landing.slug }}
                    className="text-sm text-muted-foreground hover:text-primary transition-colors"
                  >
                    {landing.name}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}

        <details className="border-t border-border">
          <summary className="cursor-pointer py-3.5 text-xs font-semibold text-fg hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">
            Garantia e política de reserva
          </summary>
          <p id="condicoes-dos-carimbos" className="text-xs text-muted-foreground leading-relaxed">
            <strong>Carimbos de garantia:</strong> {FACTORY_WARRANTY_NOTE}{" "}
            {FACTORY_TRACTION_BATTERY_NOTE}{" "}
            Os carimbos de motor e câmbio ou de bateria de tração se referem
            somente à cobertura indicada. Consulte as condições e fontes na
            página de cada veículo.
          </p>
          <p className="mt-3 pb-4 text-xs text-muted-foreground leading-relaxed">
            <strong>Política de reserva:</strong> devido à grande rotatividade de nosso estoque e
            dinâmica da nossa equipe comercial, informamos que só será aceita
            reserva de veículo mediante pagamento de sinal de negócio e aceite
            do Termo de Sinal de Negócio.
          </p>
        </details>

        <VehicleFipeReference />

        {/* Texto Legal */}
        <div className="border-t border-border pt-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex-1">
            <p className="mb-2 text-xs text-muted-foreground leading-relaxed">
              Netcar Multimarcas — duas lojas na Av. Presidente Vargas, em Esteio/RS.
              Atendimento pelo site, WhatsApp e nas lojas.
            </p>
            <p className="text-[10px] text-muted-foreground leading-relaxed">
              <span className="font-bold">
                R&C VEÍCULOS LTDA - CNPJ: 02.237.969/0001-06
              </span>
            </p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold text-[#00616A]">
              <a
                href="/privacidade"
                className="underline underline-offset-2 hover:text-primary"
              >
                Privacidade e cookies
              </a>
              <button
                type="button"
                onClick={openPrivacyPreferences}
                className="underline underline-offset-2 hover:text-primary"
              >
                Alterar preferências
              </button>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <img
              src="/images/agenciauto-rs.webp"
              alt="Agenciauto Rio Grande do Sul"
              width={1210}
              height={226}
              loading="lazy"
              decoding="async"
              className="h-auto w-28 shrink-0 object-contain sm:w-32"
            />
            <a
              href="https://app.zapsign.com.br/verificar/sustentabilidade/netcar"
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 hover:opacity-80 transition-opacity"
            >
              <img
                src={optimizeStockImage(
                  "/images/selo-sustentabilidade.webp",
                  200,
                )}
                alt="Selo Sustentabilidade"
                width={160}
                height={64}
                loading="lazy"
                decoding="async"
                className="h-12 w-auto object-contain sm:h-16"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
            </a>
          </div>
        </div>
      </section>
    </footer>
  );
}
