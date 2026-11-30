import logoNetcar from "@/assets/images/logo-netcar.png";
import santaHatNetcar from "@/assets/images/natal-santa-hat.webp";
import { useNatalCampaign } from "./NatalContext";

interface NatalLogoProps {
  alt?: string;
  className?: string;
  loading?: "eager" | "lazy";
  /** Força exibição do gorro mesmo fora do provider (ex.: previews/banners natalinos). */
  forceFestive?: boolean;
  /** Deixa as letras brancas (preservando o ponto ciano) sobre fundos escuros #00283C. */
  variant?: "default" | "onDark";
}

/**
 * Logo oficial da Netcar com o gorro de Papai Noel posicionado sobre "tcar"
 * preservando o ponto ciano visível — fiel à identidade de Natal do Instagram.
 */
export function NatalLogo({
  alt = "Netcar Multimarcas",
  className = "h-8 w-auto",
  loading,
  forceFestive = false,
  variant = "default",
}: NatalLogoProps) {
  const { active } = useNatalCampaign();
  const showHat = forceFestive || active;

  return (
    <span
      className={`relative inline-flex items-center select-none ${
        showHat ? "translate-y-[6px] pr-2" : ""
      }`}
    >
      <img
        src={logoNetcar}
        alt={alt}
        className={`${className} ${
          variant === "onDark" ? "brightness-0 invert" : ""
        }`}
        width={149}
        height={38}
        loading={loading}
        decoding="async"
      />
      {showHat ? (
        <img
          src={santaHatNetcar}
          alt=""
          aria-hidden="true"
          width={320}
          height={197}
          decoding="async"
          className="natal-logo-hat natal-decorative pointer-events-none absolute right-[-4%] top-[-58%] z-10 w-[46%] max-w-none drop-shadow-[0_2px_4px_rgba(0,32,50,0.28)]"
        />
      ) : null}
    </span>
  );
}
