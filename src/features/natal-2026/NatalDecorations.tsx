import santaHatNetcar from "@/assets/images/natal-santa-hat.webp";
import { useNatalCampaign } from "./NatalContext";

interface NatalLightsGarlandProps {
  /** "header": fio fino dourado com micro-luzes champanhe sob o topo. "card": topo dos painéis escuros. */
  variant?: "header" | "card";
  className?: string;
}

type FairyLightBulb = {
  x: number;
  y: number;
  angle: number;
  /** Cor elegante para fundos claros (Header) */
  lightSurfaceColor: string;
  /** Cor luminosa para fundos escuros (#00283C) */
  darkSurfaceColor: string;
  channel: 1 | 2 | 3 | 4;
  delay: string;
};

/**
 * Módulo amplo e arejado de 260px (1 curva catenária suave):
 * Fio fino metálico champanhe + 6 micro-luzes delicadas de árvore de Natal
 * com predominância branco-quente/dourado e toques discretos de rubi e verde Netcar.
 */
const TREE_LIGHT_SEGMENT: FairyLightBulb[] = [
  { x: 22, y: 4.5, angle: -10, lightSurfaceColor: "#D49B1A", darkSurfaceColor: "#FDE68A", channel: 1, delay: "0s" },
  { x: 66, y: 7.4, angle: 6, lightSurfaceColor: "#C81E2B", darkSurfaceColor: "#FB7185", channel: 2, delay: "0.45s" },
  { x: 110, y: 8.8, angle: -5, lightSurfaceColor: "#E2A822", darkSurfaceColor: "#FEF08A", channel: 3, delay: "0.9s" },
  { x: 152, y: 8.8, angle: 5, lightSurfaceColor: "#D49B1A", darkSurfaceColor: "#FDE68A", channel: 4, delay: "0.25s" },
  { x: 196, y: 7.4, angle: -6, lightSurfaceColor: "#0D9488", darkSurfaceColor: "#5EEAD4", channel: 1, delay: "0.7s" },
  { x: 238, y: 4.5, angle: 10, lightSurfaceColor: "#E2A822", darkSurfaceColor: "#FEF08A", channel: 2, delay: "1.15s" },
];

const SEGMENT_COUNT = 9;

function FairyLightSegmentSvg({
  segmentIndex,
  isDarkSurface,
}: {
  segmentIndex: number;
  isDarkSurface: boolean;
}) {
  const wireColor = isDarkSurface ? "rgba(245, 208, 97, 0.5)" : "rgba(180, 140, 56, 0.52)";
  const socketColor = isDarkSurface ? "#D4AF37" : "#9A7B2C";

  return (
    <svg
      width="260"
      height="24"
      viewBox="0 0 260 24"
      preserveAspectRatio="none"
      fill="none"
      className="h-[24px] w-[260px] shrink-0 overflow-visible"
    >
      {/* Fio ultrafino metálico em catenária suave */}
      <path
        d="M0,2 Q130,16 260,2"
        stroke={wireColor}
        strokeWidth="1.05"
        strokeLinecap="round"
      />

      {/* Micro-luzes cônicas delicadas ("fairy lights" de árvore de Natal) */}
      {TREE_LIGHT_SEGMENT.map((bulb, index) => {
        const color = isDarkSurface ? bulb.darkSurfaceColor : bulb.lightSurfaceColor;
        const shiftDelay = `${(parseFloat(bulb.delay) + (segmentIndex % 3) * 0.35).toFixed(2)}s`;
        return (
          <g
            key={index}
            transform={`translate(${bulb.x}, ${bulb.y}) rotate(${bulb.angle})`}
          >
            {/* Micro-soquete metálico dourado */}
            <rect
              x="-1.1"
              y="-0.6"
              width="2.2"
              height="2.6"
              rx="0.5"
              fill={socketColor}
            />

            {/* Mini-lâmpada cônica refinada com brilho cintilante suave */}
            <g
              style={{ color, animationDelay: shiftDelay }}
              className={`natal-bulb-${bulb.channel}`}
            >
              {/* Aura suave e contida */}
              <circle
                cx="0"
                cy="6.2"
                r={isDarkSurface ? 4.4 : 3.8}
                fill={color}
                opacity={isDarkSurface ? 0.22 : 0.16}
              />
              {/* Corpo cônico fino de micro-luzinha de árvore */}
              <path
                d="M-1.7 2.0 C-1.8 4.4 -1.1 7.2 0 9.0 C1.1 7.2 1.8 4.4 1.7 2.0 Z"
                fill={color}
              />
              {/* Núcleo quente translúcido */}
              <path
                d="M-0.7 2.8 C-0.75 4.4 -0.4 6.1 0 7.2 C0.4 6.1 0.75 4.4 0.7 2.8 Z"
                fill="#FFFFFF"
                opacity={isDarkSurface ? 0.92 : 0.85}
              />
              {/* Micro-cintilação de 4 pontas */}
              <path
                d="M0 3.0 L0.45 5.6 L2.9 6.0 L0.45 6.4 L0 9.0 L-0.45 6.4 L-2.9 6.0 L-0.45 5.6 Z"
                fill="#FFFDF5"
                opacity={isDarkSurface ? 0.82 : 0.75}
                style={{ animationDelay: shiftDelay }}
                className="natal-flare"
              />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Cordão fino e elegante de micro-luzes champanhe de árvore de Natal.
 */
export function NatalLightsGarland({
  variant = "header",
  className = "",
}: NatalLightsGarlandProps) {
  const isDarkSurface = variant === "card";

  return (
    <div
      aria-hidden="true"
      className={`natal-decorative pointer-events-none flex w-full overflow-hidden select-none ${className}`}
    >
      {Array.from({ length: SEGMENT_COUNT }).map((_, index) => (
        <FairyLightSegmentSvg
          key={`${variant}-${index}`}
          segmentIndex={index}
          isDarkSurface={isDarkSurface}
        />
      ))}
    </div>
  );
}

/**
 * Árvore minimalista dourada inspirada na arte de Natal do Instagram da Netcar,
 * com estrelinha no topo e 4 micro-luzinhas natalinas piscando nos galhos.
 */
export function NatalGoldTreeIcon({
  className = "h-6 w-6",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 40 48"
      fill="none"
      aria-hidden="true"
      className={`natal-decorative shrink-0 ${className}`}
    >
      <path
        d="M20 2.5L22.1 7.6L27.5 8.1L23.4 11.7L24.6 17L20 14.2L15.4 17L16.6 11.7L12.5 8.1L17.9 7.6L20 2.5Z"
        fill="#F6D365"
        className="natal-sparkle"
      />
      <path
        d="M20 17.5C15.5 21 12.5 23.8 14 25.4C15.4 26.8 25.5 24.4 26.6 26.4C27.6 28.2 11.5 31.4 10.6 34.1C9.8 36.4 28.8 34.4 30.2 37.3C31.3 39.6 14.5 41.2 9.5 43.2"
        stroke="#F5D061"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="15" cy="24.5" r="2" fill="#FF3B30" style={{ color: "#FF3B30" }} className="natal-bulb-1" />
      <circle cx="25.5" cy="27.2" r="2" fill="#38BDF8" style={{ color: "#38BDF8" }} className="natal-bulb-2" />
      <circle cx="12.5" cy="34.2" r="2" fill="#22C55E" style={{ color: "#22C55E" }} className="natal-bulb-3" />
      <circle cx="28.5" cy="37.2" r="2" fill="#FFD60A" style={{ color: "#FFD60A" }} className="natal-bulb-4" />
    </svg>
  );
}

type SnowflakeItem = {
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  drift: string;
  tone: "ice" | "gold";
  desktopOnly: boolean;
};

/**
 * Flocos cristalinos em azul-gelo Netcar (#38BDF8 / #5CC5CA) e brilho dourado (#D4AF37):
 * visíveis com suavidade tanto no fundo claro (#F6F6F6) quanto nos painéis escuros (#00283C).
 */
const SNOWFLAKES: SnowflakeItem[] = [
  { left: "4%", size: 14, duration: "14s", delay: "-2s", opacity: 0.44, drift: "26px", tone: "ice", desktopOnly: false },
  { left: "11%", size: 10, duration: "17s", delay: "-9s", opacity: 0.36, drift: "-18px", tone: "gold", desktopOnly: true },
  { left: "18%", size: 16, duration: "15.5s", delay: "-5s", opacity: 0.48, drift: "30px", tone: "ice", desktopOnly: false },
  { left: "26%", size: 11, duration: "19s", delay: "-12s", opacity: 0.34, drift: "-22px", tone: "ice", desktopOnly: true },
  { left: "34%", size: 13, duration: "14.5s", delay: "-1s", opacity: 0.4, drift: "20px", tone: "gold", desktopOnly: false },
  { left: "44%", size: 10, duration: "18s", delay: "-10s", opacity: 0.32, drift: "-16px", tone: "ice", desktopOnly: true },
  { left: "53%", size: 15, duration: "16s", delay: "-4s", opacity: 0.46, drift: "26px", tone: "ice", desktopOnly: false },
  { left: "62%", size: 11, duration: "20s", delay: "-14s", opacity: 0.36, drift: "-28px", tone: "gold", desktopOnly: true },
  { left: "70%", size: 14, duration: "15s", delay: "-6s", opacity: 0.42, drift: "22px", tone: "ice", desktopOnly: false },
  { left: "78%", size: 11, duration: "17.5s", delay: "-11s", opacity: 0.36, drift: "-20px", tone: "ice", desktopOnly: true },
  { left: "86%", size: 16, duration: "14.2s", delay: "-3s", opacity: 0.48, drift: "18px", tone: "gold", desktopOnly: false },
  { left: "94%", size: 13, duration: "18.5s", delay: "-7s", opacity: 0.42, drift: "-24px", tone: "ice", desktopOnly: false },
];

function SnowflakeCrystalSvg({ tone }: { tone: "ice" | "gold" }) {
  if (tone === "gold") {
    return (
      <svg viewBox="0 0 16 16" fill="none" className="h-full w-full">
        <path
          d="M8 1L9.5 6.5L15 8L9.5 9.5L8 15L6.5 9.5L1 8L6.5 6.5L8 1Z"
          fill="#EAB308"
          stroke="#FEF08A"
          strokeWidth="0.6"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" fill="none" className="h-full w-full">
      <g stroke="#38BDF8" strokeWidth="1.25" strokeLinecap="round">
        <path d="M8 1.5V14.5M1.5 8H14.5M3.4 3.4L12.6 12.6M12.6 3.4L3.4 12.6" />
      </g>
      <circle cx="8" cy="8" r="1.5" fill="#FFFFFF" />
    </svg>
  );
}

/**
 * Flocos cristalinos e estrelinhas douradas sutis caindo pela tela sem bloquear cliques.
 */
export function NatalSnowOverlay() {
  const { active } = useNatalCampaign();
  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="natal-snow-layer pointer-events-none fixed inset-0 z-40 overflow-hidden"
    >
      {SNOWFLAKES.map((flake, index) => (
        <span
          key={index}
          className={`natal-snow-flake drop-shadow-[0_1px_2px_rgba(0,40,60,0.18)] ${
            flake.desktopOnly ? "hidden md:block" : "block"
          }`}
          style={{
            left: flake.left,
            width: `${flake.size}px`,
            height: `${flake.size}px`,
            animationDuration: flake.duration,
            animationDelay: flake.delay,
            ["--snow-opacity" as string]: String(flake.opacity),
            ["--snow-drift" as string]: flake.drift,
          }}
        >
          <SnowflakeCrystalSvg tone={flake.tone} />
        </span>
      ))}
    </div>
  );
}

/**
 * Mini gorro real do Instagram para enfeitar avatares (ex.: IanBot e botão flutuante).
 */
export function NatalSantaHatAccent({
  className = "w-14 -top-4 -right-2",
}: {
  className?: string;
}) {
  return (
    <img
      src={santaHatNetcar}
      alt=""
      aria-hidden="true"
      width={320}
      height={197}
      loading="lazy"
      decoding="async"
      className={`natal-decorative pointer-events-none absolute z-20 max-w-none select-none drop-shadow-[0_3px_5px_rgba(0,32,50,0.35)] ${className}`}
    />
  );
}
