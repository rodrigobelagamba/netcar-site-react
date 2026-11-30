import { useWhatsAppQuery } from "@/catalog/queries/useSiteQuery";
import { buildWhatsAppUrl, siteWhatsAppMessage } from "@/lib/whatsappMessages";
import { optimizeStockImage } from "@/lib/images";
import {
  NatalGoldTreeIcon,
  NatalLightsGarland,
  NatalSantaHatAccent,
  natalWhatsAppMessages,
  useNatalCampaign,
} from "@/features/natal-2026";

export function IanBot() {
  const { data: whatsapp } = useWhatsAppQuery();
  const { active: isNatalActive, countdownBadge } = useNatalCampaign();

  const getIanWhatsAppLink = () => {
    if (!whatsapp?.numero) return "#";
    return buildWhatsAppUrl(
      whatsapp.numero,
      isNatalActive
        ? natalWhatsAppMessages().ianGiftGuide
        : siteWhatsAppMessage("estou procurando um seminovo."),
    );
  };

  const getNatalTradeWhatsAppLink = () => {
    if (!whatsapp?.numero) return "#";
    return buildWhatsAppUrl(
      whatsapp.numero,
      natalWhatsAppMessages().homeTradeIn,
    );
  };

  return (
    <section
      className={`container-main w-full rounded-[32px] overflow-hidden relative ${
        isNatalActive
          ? "border-2 border-[#D4AF37]/45 bg-gradient-to-br from-[#00283C] via-[#01354D] to-[#081D2E] text-white shadow-[0_18px_46px_rgba(0,40,60,0.26)] pb-10 pt-0 px-0"
          : "bg-white shadow-sm border border-white py-10 px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16"
      }`}
    >
      {isNatalActive ? (
        <>
          <div className="h-1.5 w-full bg-gradient-to-r from-[#B91C1C] via-[#F5D061] to-[#B91C1C]" />
          <NatalLightsGarland variant="card" className="-mt-0.5 mb-4" />
          <div className="pointer-events-none absolute -left-16 bottom-0 h-56 w-56 rounded-full bg-[#B91C1C]/20 blur-3xl" />
          <div className="pointer-events-none absolute -right-12 top-8 h-56 w-56 rounded-full bg-[#F5D061]/15 blur-3xl" />
        </>
      ) : (
        /* Background Pattern - Pontos Sutis */
        <div className="absolute inset-0 opacity-[0.4] pointer-events-none">
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: "radial-gradient(#d1d5db 1px, transparent 1px)",
              backgroundSize: "32px 32px",
            }}
          />
        </div>
      )}

      <div
        className={`relative flex flex-col lg:flex-row items-center justify-between gap-8 z-10 ${
          isNatalActive ? "px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 pt-2" : ""
        }`}
      >
        {/* Avatar + Info */}
        <div className="flex items-center gap-6">
          {/* Avatar do iAN */}
          <div className="relative flex-shrink-0">
            <div className="aspect-square shrink-0 w-24 h-24 md:w-28 md:h-28 overflow-hidden rounded-full bg-white p-1 shadow-lg border border-gray-100">
              <img
                src={optimizeStockImage("/images/ian.webp", 200)}
                alt="iAN - Assistente Virtual"
                width={112}
                height={112}
                loading="lazy"
                decoding="async"
                className="block w-full h-full rounded-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src =
                    "https://ui-avatars.com/api/?name=iAN&background=6cbe9d&color=fff&size=128&bold=true";
                }}
              />
            </div>
            {isNatalActive ? (
              <NatalSantaHatAccent className="-right-2 -top-7 w-[74px] -rotate-6 md:w-[82px]" />
            ) : null}
            {/* Badge Online */}
            <div className="absolute -bottom-1 -right-1 bg-white rounded-full p-1.5 shadow-md border border-gray-50">
              <div className="w-4 h-4 bg-secondary rounded-full animate-pulse ring-2 ring-white" />
            </div>
          </div>

          {/* Texto */}
          <div>
            {isNatalActive ? (
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full border border-[#F5D061]/45 bg-[#B91C1C]/90 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#FEF3C7]">
                  {countdownBadge}
                </span>
                <NatalGoldTreeIcon className="h-6 w-6" />
              </div>
            ) : null}
            <div className="flex items-center gap-2 mb-2">
              <h2
                className={`text-[28px] md:text-[32px] font-bold tracking-tight ${
                  isNatalActive ? "text-white" : "text-fg"
                }`}
              >
                {isNatalActive
                  ? "Olá, eu sou o Ian — vamos fechar seu carro antes do Natal?"
                  : "Olá, eu sou o iAN!"}
              </h2>
              {!isNatalActive ? <span className="text-[24px]">👋</span> : null}
            </div>
            <p
              className={`text-[16px] md:text-[18px] font-medium leading-relaxed max-w-[540px] ${
                isNatalActive ? "text-white/82" : "text-gray-500"
              }`}
            >
              {isNatalActive
                ? "Me conta no WhatsApp qual carro você procura, a faixa de preço e se tem usado na troca. Eu agilizo as melhores opções e encaminho direto para a equipe da Netcar."
                : "Me conta que tipo de carro você procura, a faixa de preço e se tem um veículo na troca. Eu organizo tudo por aqui e encaminho você para a equipe da Netcar."}
            </p>
          </div>
        </div>

        {/* CTA */}
        <div className="flex flex-col items-center lg:items-end gap-3">
          <a
            href={getIanWhatsAppLink()}
            target="_blank"
            rel="noopener noreferrer"
            data-wa-source="ian_section"
            data-wa-intent="talk_to_ian"
            className={`relative overflow-hidden group flex items-center gap-3 whitespace-nowrap text-white font-bold text-[16px] md:text-[18px] px-7 py-4 rounded-full shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all duration-300 ${
              isNatalActive
                ? "bg-[#16A34A] hover:bg-[#15803D] shadow-[0_12px_28px_rgba(22,163,74,0.38)]"
                : "bg-[#00363B] hover:bg-[#005B66]"
            }`}
          >
            {/* Efeito Espelhamento (Shimmer) */}
            <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-[100%] group-hover:translate-x-[100%] transition-transform duration-1000 ease-in-out z-10" />

            <svg
              className="w-7 h-7 text-white relative z-20"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
            </svg>
            <span className="relative z-20">
              {isNatalActive ? "Chamar o Ian no WhatsApp" : "Conversar com iAN"}
            </span>
            <span className="ml-1 group-hover:translate-x-1 transition-transform relative z-20">
              →
            </span>
          </a>

          {isNatalActive ? (
            <a
              href={getNatalTradeWhatsAppLink()}
              target="_blank"
              rel="noopener noreferrer"
              data-wa-source="ian_section_natal_trade"
              data-wa-intent="trade_in"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#F5D061]/50 bg-white/10 px-6 py-2.5 text-sm font-bold text-[#FEF9C3] transition-colors hover:bg-white/16 lg:w-auto"
            >
              Avaliar meu usado na troca de Natal →
            </a>
          ) : null}

          <p
            className={`text-[13px] font-medium flex items-center justify-end gap-2 w-full ${
              isNatalActive ? "text-white/75" : "text-gray-400"
            }`}
          >
            <span className="w-2 h-2 bg-secondary rounded-full animate-pulse"></span>
            {isNatalActive
              ? "Atendimento rápido no WhatsApp · 2 lojas em Esteio"
              : "Envie sua mensagem a qualquer hora"}
          </p>
        </div>
      </div>
    </section>
  );
}
