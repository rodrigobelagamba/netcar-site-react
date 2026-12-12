import { ArrowUpRight, Camera } from "lucide-react";
import { useState } from "react";
import type { regionalOffer } from "@/lib/regionalOffers.mjs";

type Album = NonNullable<ReturnType<typeof regionalOffer>["album"]>;

export function RegionalDeliveries({
  album,
  history,
}: {
  album: Album;
  history: string;
}) {
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const photos = album.photos.filter(({ src }) => !unavailable.includes(src));
  const columns =
    photos.length === 3
      ? "lg:grid-cols-[1fr_1.95fr]"
      : photos.length === 2
        ? "lg:grid-cols-[1fr_1.56fr]"
        : photos.length === 1
          ? "lg:grid-cols-[1.4fr_1fr]"
          : "";

  return (
    <div
      role="region"
      aria-labelledby="regional-deliveries-title"
      className={`grid grid-cols-1 items-center gap-4 p-4 pt-6 sm:gap-6 sm:p-8 lg:gap-10 lg:p-10 ${columns}`}
    >
      <div className={photos.length === 1 ? "lg:justify-self-center" : ""}>
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#007A83]">
          <Camera aria-hidden="true" className="h-[18px] w-[18px]" /> Entregas
          Netcar
        </p>
        <h2
          id="regional-deliveries-title"
          className="mt-3 text-[27px] font-extrabold leading-tight tracking-tight text-[#00283C] lg:max-w-[420px] lg:text-[32px] xl:text-[34px] 2xl:text-[38px]"
        >
          {album.title}
        </h2>
        {history && (
          <p className="mt-4 text-[15px] leading-relaxed text-slate-700 sm:text-base lg:max-w-[455px]">
            {history
              .split(/(\d+ carros|\d+ dessas vendas)/)
              .map((part, i) =>
                i % 2 ? <strong key={i}>{part}</strong> : part,
              )}
          </p>
        )}
        <a
          href={album.href}
          className="mt-3 inline-flex items-center gap-2 text-[15px] font-bold text-[#00655C] underline underline-offset-4 sm:mt-5"
        >
          Ver álbum de entregas{" "}
          <ArrowUpRight aria-hidden="true" className="h-[18px] w-[18px]" />
        </a>
      </div>
      {photos.length > 0 && (
        <div className="-mx-4 flex min-w-0 snap-x snap-mandatory scroll-pl-4 gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:gap-4 sm:px-0 lg:justify-center">
          {photos.map(({ href, src, style, date, label }) => (
            <a
              key={href}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Ver foto de ${label} no álbum da Netcar`}
              className="group min-w-[58%] max-w-[340px] flex-1 snap-start rounded-xl focus-visible:outline-offset-[-2px] sm:min-w-0"
            >
              <span className="relative block aspect-square overflow-clip rounded-xl bg-[#e4f4f1] sm:rounded-2xl">
                <span className="absolute" style={style}>
                  <img
                    src={src}
                    alt="Entrega na Netcar"
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-fill"
                    onError={() => setUnavailable((items) => [...items, src])}
                  />
                </span>
                <span className="absolute bottom-2 right-2 grid h-8 w-8 place-items-center rounded-full bg-[#00283c]/75 text-white group-hover:bg-[#007A83]">
                  <ArrowUpRight
                    aria-hidden="true"
                    className="h-[18px] w-[18px]"
                  />
                </span>
              </span>
              <time
                dateTime={date}
                className="ml-0.5 mt-2 block text-[13px] text-slate-600"
              >
                {label}
              </time>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
