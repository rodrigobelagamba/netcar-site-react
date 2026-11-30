import santaHatNetcar from "@/assets/images/natal-santa-hat.webp";
import { useNatalCampaign } from "./NatalContext";

interface NatalLightsGarlandProps {
  /** "header": pisca-pisca delicado de árvore de Natal sob o topo. "card": topo dos painéis escuros. */
  variant?: "header" | "card";
  className?: string;
}

type FairyLightBulb = {
  /** Posição X dentro do módulo repetível de 240px */
  x: number;
  /** Posição Y no fio de pinheiro */
  y: number;
  /** Ângulo natural da mini-lâmpada cônica de pisca-pisca de árvore */
  angle: number;
  /** Cor viva da mini-lâmpada LED/incandescente de árvore de Natal */
  color: string;
  /** Canal de pisca-pisca (1..4) */
  channel: 1 | 2 | 3 | 4;
  delay: string;
};

/**
 * Módulo contínuo de 240px (dois arcos suaves de 120px): fio verde-pinheiro
 * trançado sem emendas com 10 mini-lâmpadas cônicas pontiagudas de pisca-pisca
 * de árvore de Natal (inclinadas em ângulos naturais + brilho estrelado).
 */
const TREE_LIGHT_SEGMENT: FairyLightBulb[] = [
  { x: 14, y: 7.5, angle: -24, color: "#FF3B30", channel: 1, delay: "0s" },
  { x: 38, y: 10.6, angle: 18, color: "#FFD60A", channel: 2, delay: "0.25s" },
  { x: 60, y: 11.4, angle: -10, color: "#22C55E", channel: 3, delay: "0.55s" },
  { x: 84, y: 10.4, angle: 22, color: "#38BDF8", channel: 4, delay: "0.15s" },
  { x: 108, y: 7.2, angle: -20, color: "#FFE8A3", channel: 1, delay: "0.75s" },
  { x: 134, y: 7.5, angle: 24, color: "#FF3B30", channel: 2, delay: "0.4s" },
  { x: 158, y: 10.6, angle: -18, color: "#FFD60A", channel: 3, delay: "0.9s" },
  { x: 180, y: 11.4, angle: 12, color: "#38BDF8", channel: 4, delay: "0.3s" },
  { x: 204, y: 10.4, angle: -22, color: "#22C55E", channel: 1, delay: "0.65s" },
  { x: 228, y: 7.2, angle: 20, color: "#FB923C", channel: 2, delay: "0.1s" },
];

const SEGMENT_COUNT = 10;

function FairyLightSegmentSvg({
  segmentIndex,
  isDarkSurface,
}: {
  segmentIndex: number;
  isDarkSurface: boolean;
}) {
  const wireColor = isDarkSurface ? "#1F6F43" : "#14532D";
  const pineNeedleColor = isDarkSurface ? "#288451" : "#166534";

  return (
    <svg
      width="240"
      height="32"
      viewBox="0 0 240 32"
      preserveAspectRatio="none"
      fill="none"
      className="h-[32px] w-[240px] shrink-0 overflow-visible"
    >
      {/* Fio duplo contínuo em dois arcos suaves (conecta 100% no x=0 e x=240 em y=5) */}
      <path
        d="M0,5 Q60,17 120,5 Q180,17 240,5"
        stroke={wireColor}
        strokeWidth="1.7"
        strokeLinecap="round"
        opacity={isDarkSurface ? 0.92 : 0.78}
      />
      <path
        d="M0,6.5 Q60,15.5 120,6.5 Q180,15.5 240,6.5"
        stroke={pineNeedleColor}
        strokeWidth="1"
        strokeDasharray="4 3"
        opacity={isDarkSurface ? 0.78 : 0.55}
      />

      {/* Micro galhinhos de pinheiro ao longo do fio */}
      {[26, 72, 120, 168, 214].map((px, idx) => (
        <path
          key={idx}
          d={`M${px},${idx === 2 ? 6 : 10} l-4,-3.5 m4,3.5 l4,-3 m-4,3 l-2,4`}
          stroke={pineNeedleColor}
          strokeWidth="1.15"
          strokeLinecap="round"
          opacity={isDarkSurface ? 0.7 : 0.45}
        />
      ))}

      {/* Mini-lâmpadas cônicas pontiagudas clássicas de árvore de Natal */}
      {TREE_LIGHT_SEGMENT.map((bulb, index) => {
        const shiftDelay = `${(parseFloat(bulb.delay) + (segmentIndex % 3) * 0.22).toFixed(2)}s`;
        return (
          <g
            key={index}
            transform={`translate(${bulb.x}, ${bulb.y}) rotate(${bulb.angle})`}
          >
            {/* Soquetezinho estreito verde-escuro do pisca-pisca */}
            <rect
              x="-1.6"
              y="-1"
              width="3.2"
              height="4.4"
              rx="0.8"
              fill="#14532D"
            />
            <rect
              x="-2.1"
              y="2.6"
              width="4.2"
              height="1.4"
              rx="0.5"
              fill="#166534"
            />

            {/* Mini bulbo cônico pontiagudo + glow + estrelinha de 4 pontas */}
            <g
              style={{ color: bulb.color, animationDelay: shiftDelay }}
              className={`natal-bulb-${bulb.channel}`}
            >
              {/* Halo suave ao redor da mini-lâmpada */}
              <circle
                cx="0"
                cy="9.2"
                r="6.2"
                fill={bulb.color}
                opacity={isDarkSurface ? 0.28 : 0.18}
              />
              {/* Corpo cônico pontiagudo típico de luzinha de árvore de Natal */}
              <path
                d="M-2.2 4.0 C-2.4 7.0 -1.5 11.2 0 13.4 C1.5 11.2 2.4 7.0 2.2 4.0 Z"
                fill={bulb.color}
              />
              {/* Filamento/núcleo incandescente branco */}
              <path
                d="M-0.9 5.0 C-1.0 7.1 -0.6 9.6 0 11.1 C0.6 9.6 1.0 7.1 0.9 5.0 Z"
                fill="#FFFFFF"
                opacity="0.88"
              />
              {/* Brilho estrelado de 4 pontas (pisca-pisca natalino) */}
              <path
                d="M0 4.5 L0.7 8.4 L4.4 9.1 L0.7 9.8 L0 13.7 L-0.7 9.8 L-4.4 9.1 L-0.7 8.4 Z"
                fill="#FFFFFF"
                opacity={isDarkSurface ? 0.85 : 0.72}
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
 * Cordão autêntico de pisca-pisca de árvore de Natal (fio verde trançado com
 * mini-lâmpadas cônicas pontiagudas, sem distorção de aspecto em nenhuma tela).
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
 * com estrelinha no topo e 3 micro-luzinhas natalinas piscando nos galhos.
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
      {/* Estrela no topo */}
      <path
        d="M20 2.5L22.1 7.6L27.5 8.1L23.4 11.7L24.6 17L20 14.2L15.4 17L16.6 11.7L12.5 8.1L17.9 7.6L20 2.5Z"
        fill="#F6D365"
        className="natal-sparkle"
      />
      {/* Traço fluido dourado da árvore */}
      <path
        d="M20 17.5C15.5 21 12.5 23.8 14 25.4C15.4 26.8 25.5 24.4 26.6 26.4C27.6 28.2 11.5 31.4 10.6 34.1C9.8 36.4 28.8 34.4 30.2 37.3C31.3 39.6 14.5 41.2 9.5 43.2"
        stroke="#F5D061"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Micro-luzinhas de árvore piscando nos galhos */}
      <circle cx="15" cy="24.5" r="2" fill="#FF3B30" style={{ color: "#FF3B30" }} className="natal-bulb-1" />
      <circle cx="25.5" cy="27.2" r="2" fill="#38BDF8" style={{ color: "#38BDF8" }} className="natal-bulb-2" />
      <circle cx="12.5" cy="34.2" r="2" fill="#22C55E" style={{ color: "#22C55E" }} className="natal-bulb-3" />
      <circle cx="28.5" cy="37.2" r="2" fill="#FFD60A" style={{ color: "#FFD60A" }} className="natal-bulb-4" />
    </svg>
  );
}

const SNOWFLAKES = [
  { left: "4%", size: 5, duration: "13s", delay: "-2s", opacity: 0.42, drift: "24px", desktopOnly: false },
  { left: "11%", size: 3.5, duration: "16s", delay: "-8s", opacity: 0.34, drift: "-18px", desktopOnly: true },
  { left: "18%", size: 6, duration: "14.5s", delay: "-5s", opacity: 0.48, drift: "30px", desktopOnly: false },
  { left: "26%", size: 4, duration: "18s", delay: "-11s", opacity: 0.32, drift: "-22px", desktopOnly: true },
  { left: "34%", size: 5.5, duration: "13.5s", delay: "-1s", opacity: 0.44, drift: "20px", desktopOnly: false },
  { left: "43%", size: 3.5, duration: "17s", delay: "-9s", opacity: 0.3, drift: "-16px", desktopOnly: true },
  { left: "52%", size: 6, duration: "15s", delay: "-4s", opacity: 0.45, drift: "26px", desktopOnly: false },
  { left: "61%", size: 4.5, duration: "19s", delay: "-13s", opacity: 0.34, drift: "-28px", desktopOnly: true },
  { left: "69%", size: 5, duration: "14s", delay: "-6s", opacity: 0.42, drift: "22px", desktopOnly: false },
  { left: "77%", size: 4, duration: "16.5s", delay: "-10s", opacity: 0.34, drift: "-20px", desktopOnly: true },
  { left: "85%", size: 6, duration: "13.2s", delay: "-3s", opacity: 0.46, drift: "18px", desktopOnly: false },
  { left: "93%", size: 4.5, duration: "17.5s", delay: "-7s", opacity: 0.38, drift: "-24px", desktopOnly: false },
];

/**
 * Flocos de neve sutis caindo pela tela sem bloquear cliques nem pesar CPU.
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
          className={`natal-snow-flake bg-white shadow-[0_0_8px_rgba(186,230,253,0.75)] ${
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
        />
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
