import type { VehicleFipeOffer } from "@/lib/vehicleFipeOffer";

/**
 * Carimbo "Abaixo da FIPE": mesma família visual do carimbo de Garantia de
 * Fábrica (redondo, inclinado, traço duplo), em verde para se distinguir do
 * cinza/turquesa da garantia. Disco branco translúcido mantém a leitura sobre
 * fotos claras e escuras. Não mostra valores.
 */
export function BelowFipeStamp({ offer }: { offer?: VehicleFipeOffer }) {
  if (!offer) return null;
  return (
    <div className="w-full text-center" data-fipe-stamp-id={offer.vehicleId} data-fipe-stamp="below-fipe">
      <svg
        viewBox="0 0 200 200"
        className="block h-auto w-full -rotate-[6deg] overflow-visible drop-shadow-[0_2px_6px_rgba(0,0,0,0.18)]"
        role="img"
        aria-label="Abaixo da FIPE"
      >
        <circle cx="100" cy="100" r="92" fill="#FFFFFF" fillOpacity="0.9" />
        <circle cx="100" cy="100" r="92" fill="none" stroke="#164B3B" strokeWidth="3" />
        <circle cx="100" cy="100" r="84" fill="none" stroke="#377B54" strokeWidth="3.5" />
        <g fill="#164B3B" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontWeight="800">
          <text x="100" y="84" fontSize="27" letterSpacing="1.5">ABAIXO</text>
          <path d="M48 99H152" stroke="#377B54" strokeWidth="2.5" />
          <text x="100" y="124" fontSize="22" letterSpacing="3">DA</text>
          <text x="100" y="158" fontSize="34" fontWeight="900" letterSpacing="2">FIPE</text>
        </g>
      </svg>
    </div>
  );
}
