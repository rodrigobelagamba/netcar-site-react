import { Link } from "@tanstack/react-router";
import { RegionalDeliveries } from "./RegionalDeliveries";
import { MessageCircle } from "lucide-react";
import { useWhatsAppQuery } from "@/catalog/queries/useSiteQuery";
import {
  buildWhatsAppUrl,
  DEFAULT_SALES_WHATSAPP,
  siteWhatsAppMessage,
} from "@/lib/whatsappMessages";
import type { regionalOffer } from "@/lib/regionalOffers.mjs";

export function RegionalTradeContact({
  offer,
}: {
  offer: ReturnType<typeof regionalOffer>;
}) {
  const { data } = useWhatsAppQuery();
  const href = buildWhatsAppUrl(
    data?.numero?.trim() || DEFAULT_SALES_WHATSAPP,
    siteWhatsAppMessage(offer.tradeText),
  );

  const links = offer.links.length > 0 && (
    <nav
      className="mt-2 flex flex-wrap gap-x-5"
      aria-label="Outras opções do estoque"
    >
      {offer.links.map(({ slug, name }) => (
        <Link
          key={slug}
          to="/comprar-{$landingSlug}"
          params={{ landingSlug: slug }}
          data-regional-action={`city_inventory_${slug}`}
          className="inline-flex min-h-11 items-center font-semibold text-[#00283C] underline underline-offset-4"
        >
          {name}
        </Link>
      ))}
    </nav>
  );

  return (
    <section className="container-main px-4 pb-12 sm:px-6 lg:px-8 xl:px-12 2xl:px-16">
      <div
        className={
          offer.album
            ? "overflow-hidden rounded-2xl border border-[#cfe5e1] bg-white shadow-sm sm:rounded-3xl"
            : undefined
        }
      >
        {offer.album && (
          <RegionalDeliveries
            key={offer.album.title}
            album={offer.album}
            history={offer.history}
          />
        )}
        <div
          className={`flex flex-col gap-5 bg-[#edf6f3] md:flex-row md:items-center md:justify-between ${offer.album ? "border-t border-[#d4ebe5] px-4 py-6 sm:px-8 lg:px-10" : "rounded-2xl p-5 md:p-8"}`}
        >
          <div className="max-w-2xl">
            <h2 className="text-xl font-bold text-[#00283C] md:text-2xl">
              Quanto falta para trocar de carro?
            </h2>
            <p className="mt-2 text-base leading-relaxed text-slate-700">
              {offer.tradeDescription}
            </p>
            {!offer.album && offer.history && (
              <p className="mt-3 text-sm text-[#205c55]">{offer.history}</p>
            )}
            {!offer.album && links}
          </div>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            data-wa-source="regional_trade"
            data-wa-intent="trade_in"
            data-regional-action="trade_whatsapp"
            className={`inline-flex min-h-12 shrink-0 items-center justify-center gap-2 bg-[#087A37] px-5 py-3 font-bold text-white hover:bg-[#075e54] ${offer.album ? "rounded-xl" : "rounded-full"}`}
          >
            <MessageCircle aria-hidden="true" className="h-5 w-5" />
            Avaliar meu usado
          </a>
        </div>
      </div>
      {offer.album && links}
    </section>
  );
}
