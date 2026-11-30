import santaHatNetcar from "@/assets/images/natal-santa-hat.webp";
import { useNatalCampaign } from "./NatalContext";

interface NatalLightsGarlandProps {
  /** "header": festão de pinheiro com pisca-pisca de alto contraste sob o topo. "card": topo dos painéis escuros. */
  variant?: "header" | "card";
  className?: string;
}

type FairyLightBulb = {
  x: number;
  y: number;
  angle: number;
  /** Cor rica para fundos claros (Header) */
  lightSurfaceColor: string;
  /** Cor luminosa para fundos escuros (#00283C) */
  darkSurfaceColor: string;
  channel: 1 | 2 | 3 | 4;
  delay: string;
};

/**
 * Módulo contínuo de 240px (dois arcos suaves de 120px):
 * Festão de pinheiro verde-escuro com agulhas + micro-frutinhas de azevinho +
 * 10 mini-lâmpadas cônicas pontiagudas de pisca-pisca de árvore de Natal.
 */
const TREE_LIGHT_SEGMENT: FairyLightBulb[] = [
  { x: 14, y: 10.5, angle: -22, lightSurfaceColor: "#DC2626", darkSurfaceColor: "#FF3B30", channel: 1, delay: "0s" },
  { x: 38, y: 13.8, angle: 18, lightSurfaceColor: "#D97706", darkSurfaceColor: "#FFD60A", channel: 2, delay: "0.25s" },
  { x: 60, y: 14.8, angle: -10, lightSurfaceColor: "#059669", darkSurfaceColor: "#22C55E", channel: 3, delay: "0.55s" },
  { x: 84, y: 13.6, angle: 22, lightSurfaceColor: "#0284C7", darkSurfaceColor: "#38BDF8", channel: 4, delay: "0.15s" },
  { x: 108, y: 10.2, angle: -20, lightSurfaceColor: "#E11D48", darkSurfaceColor: "#FFE8A3", channel: 1, delay: "0.75s" },
  { x: 134, y: 10.5, angle: 22, lightSurfaceColor: "#DC2626", darkSurfaceColor: "#FF3B30", channel: 2, delay: "0.4s" },
  { x: 158, y: 13.8, angle: -18, lightSurfaceColor: "#CA8A04", darkSurfaceColor: "#FFD60A", channel: 3, delay: "0.9s" },
  { x: 180, y: 14.8, angle: 12, lightSurfaceColor: "#0284C7", darkSurfaceColor: "#38BDF8", channel: 4, delay: "0.3s" },
  { x: 204, y: 13.6, angle: -22, lightSurfaceColor: "#059669", darkSurfaceColor: "#22C55E", channel: 1, delay: "0.65s" },
  { x: 228, y: 10.2, angle: 20, lightSurfaceColor: "#EA580C", darkSurfaceColor: "#FB923C", channel: 2, delay: "0.1s" },
];

const PINE_CLUSTERS = [8, 24, 40, 56, 72, 88, 104, 120, 136, 152, 168, 184, 200, 216, 232];
const HOLLY_BERRIES = [28, 92, 148, 212];
const SEGMENT_COUNT = 10;

function pineArcY(x: number): number {
  const local = x % 120;
  const t = local / 120;
  return 6 + 4 * t * (1 - t) * 7.5;
}

function FairyLightSegmentSvg({
  segmentIndex,
  isDarkSurface,
}: {
  segmentIndex: number;
  isDarkSurface: boolean;
}) {
  const darkPine = isDarkSurface ? "#114B2D" : "#0B3B22";
  const midPine = isDarkSurface ? "#1A6B40" : "#14532D";
  const brightPine = isDarkSurface ? "#258752" : "#1E6F43";

  return (
    <svg
      width="240"
      height="36"
      viewBox="0 0 240 36"
      preserveAspectRatio="none"
      fill="none"
      className="h-[36px] w-[240px] shrink-0 overflow-visible"
    >
      {/* Festão contínuo de pinheiro de árvore de Natal (dá contraste natural às luzinhas!) */}
      <path
        d="M0,6 Q60,21 120,6 Q180,21 240,6"
        stroke={darkPine}
        strokeWidth={isDarkSurface ? "4.2" : "5.2"}
        strokeLinecap="round"
        opacity={isDarkSurface ? 0.85 : 0.92}
      />
      <path
        d="M0,5.5 Q60,19.5 120,5.5 Q180,19.5 240,5.5"
        stroke={midPine}
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Agulhas de pinheiro estilizadas ao longo de todo o festão */}
      {PINE_CLUSTERS.map((px, idx) => {
        const py = pineArcY(px);
        const flip = idx % 2 === 0 ? 1 : -1;
        return (
          <g key={px} transform={`translate(${px}, ${py.toFixed(1)})`}>
            <path
              d={`M0,0 l-5.5,-3.2 M0,0 l5.5,-3 M0,0 l-4.5,3.8 M0,0 l4.5,3.6 M0,0 l${flip * 2},-4.8`}
              stroke={idx % 3 === 0 ? brightPine : midPine}
              strokeWidth="1.25"
              strokeLinecap="round"
              opacity={isDarkSurface ? 0.85 : 0.9}
            />
          </g>
        );
      })}

      {/* Fio dourado delicado enrolado no festão + micro-frutinhas de azevinho */}
      <path
        d="M0,7.5 Q30,15 60,13.5 T120,7.5 Q150,15 180,13.5 T240,7.5"
        stroke="#EAB308"
        strokeWidth="0.9"
        strokeDasharray="3 4"
        opacity={isDarkSurface ? 0.72 : 0.78}
      />
      {HOLLY_BERRIES.map((bx) => {
        const by = pineArcY(bx);
        return (
          <g key={bx} transform={`translate(${bx}, ${by.toFixed(1)})`}>
            <circle cx="-1.5" cy="-1.2" r="1.45" fill="#B91C1C" />
            <circle cx="1.6" cy="-0.4" r="1.35" fill="#DC2626" />
            <circle cx="-1.8" cy="-1.6" r="0.45" fill="#FCA5A5" />
          </g>
        );
      })}

      {/* Mini-lâmpadas cônicas pontiagudas clássicas de pisca-pisca de árvore de Natal */}
      {TREE_LIGHT_SEGMENT.map((bulb, index) => {
        const color = isDarkSurface ? bulb.darkSurfaceColor : bulb.lightSurfaceColor;
        const shiftDelay = `${(parseFloat(bulb.delay) + (segmentIndex % 3) * 0.22).toFixed(2)}s`;
        return (
          <g
            key={index}
            transform={`translate(${bulb.x}, ${bulb.y}) rotate(${bulb.angle})`}
          >
            {/* Soquetezinho estreito verde-escuro do pisca-pisca */}
            <rect
              x="-1.7"
              y="-1.2"
              width="3.4"
              height="4.6"
              rx="0.8"
              fill="#0B3B22"
            />
            <rect
              x="-2.2"
              y="2.7"
              width="4.4"
              height="1.4"
              rx="0.5"
              fill="#14532D"
            />

            {/* Mini bulbo cônico pontiagudo + glow + estrelinha de 4 pontas */}
            <g
              style={{ color, animationDelay: shiftDelay }}
              className={`natal-bulb-${bulb.channel}`}
            >
              {/* Halo luminoso */}
              <circle
                cx="0"
                cy="9.5"
                r={isDarkSurface ? 6.8 : 6.4}
                fill={color}
                opacity={isDarkSurface ? 0.3 : 0.26}
              />
              {/* Corpo cônico pontiagudo típico de luzinha de árvore de Natal */}
              <path
                d="M-2.5 4.0 C-2.7 7.4 -1.7 11.8 0 14.2 C1.7 11.8 2.7 7.4 2.5 4.0 Z"
                fill={color}
              />
              {/* Filamento/núcleo incandescente */}
              <path
                d="M-1.0 5.1 C-1.1 7.3 -0.6 9.9 0 11.5 C0.6 9.9 1.1 7.3 1.0 5.1 Z"
                fill="#FFFFFF"
                opacity={isDarkSurface ? 0.9 : 0.8}
              />
              {/* Brilho estrelado de 4 pontas (pisca-pisca natalino) */}
              <path
                d="M0 4.6 L0.8 8.8 L4.8 9.6 L0.8 10.4 L0 14.6 L-0.8 10.4 L-4.8 9.6 L-0.8 8.8 Z"
                fill={isDarkSurface ? "#FFFFFF" : "#FFFBEB"}
                opacity={isDarkSurface ? 0.88 : 0.85}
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
 * Cordão autêntico de festão de pinheiro + pisca-pisca de árvore de Natal
 * com alto contraste tanto no Header claro quanto nos painéis escuros #00283C.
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
