import { Link } from "@tanstack/react-router";
import { nearbyPriorityCityPages, regionalInventoryPages } from "@/data/seo/navigation";
import regionalFocus from "@/data/seo/regional-focus.json";

const introInventorySlugs = new Set(regionalFocus.inventorySlugs.slice(0, 4));

export function RegionalInventoryNav({
  cityName,
  position = "after-stock",
}: {
  cityName: string;
  position?: "intro" | "after-stock";
}) {
  const isIntro = position === "intro";
  const pages = regionalInventoryPages.filter(
    (landing) => introInventorySlugs.has(landing.slug) === isIntro,
  );
  if (pages.length === 0) return null;

  const links = pages.map((landing) => (
    <Link
      key={landing.slug}
      to="/comprar-{$landingSlug}"
      params={{ landingSlug: landing.slug }}
      data-regional-action={`city_inventory_${landing.slug}`}
      className={`inline-flex min-h-11 items-center rounded-full border border-[#00283C]/15 bg-[#F3F5F6] text-sm font-bold text-[#00283C] transition-colors hover:bg-white hover:text-primary ${isIntro ? "px-3 py-2" : "px-5 py-3"}`}
    >
      {landing.name}
    </Link>
  ));

  if (isIntro) {
    return (
      <nav
        aria-label={`Atalhos por preço e categoria para ${cityName}`}
        className="mt-5 flex flex-wrap gap-2"
      >
        {links}
      </nav>
    );
  }

  return (
    <section className="pb-16">
      <div className="container-main px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16">
        <h2 className="text-2xl font-bold text-fg">
          Escolha o tipo de carro antes de sair de {cityName}
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-gray-600">
          Estas seleções usam o estoque atual da Netcar. Compare categoria,
          faixa de preço ou modelo e confirme a disponibilidade antes da visita
          às lojas de Esteio.
        </p>
        <nav
          aria-label={`Seleções de seminovos para ${cityName}`}
          className="mt-5 flex flex-wrap gap-3"
        >
          {links}
        </nav>
      </div>
    </section>
  );
}

export function NearbyMarketsNav({ selectionName }: { selectionName: string }) {
  if (nearbyPriorityCityPages.length === 0) return null;

  return (
    <section className="pb-16">
      <div className="container-main px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16">
        <h2 className="text-2xl font-bold text-fg">
          {selectionName} para quem busca na Região Metropolitana
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-gray-600">
          As duas lojas ficam em Esteio. Escolha sua cidade para consultar o caminho
          até a Netcar e fale com a equipe sobre o carro que quer conhecer.
        </p>
        <nav
          aria-label={`Atendimento regional para ${selectionName}`}
          className="mt-5 flex flex-wrap gap-x-5 gap-y-3"
        >
          {nearbyPriorityCityPages.map((city) => (
            <Link
              key={city.slug}
              to="/seminovos-{$citySlug}"
              params={{ citySlug: city.slug }}
              data-regional-action={`inventory_city_${city.slug}`}
              className="text-sm font-semibold text-primary hover:underline"
            >
              Rota e atendimento para {city.name}
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
