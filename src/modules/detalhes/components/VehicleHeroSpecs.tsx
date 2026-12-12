import { CalendarDays, CarFront, Cog, Fuel, Gauge, Zap } from "lucide-react";

interface VehicleHeroSpecsProps {
  year: string;
  mileage: string;
  cambio: string;
  combustivel: string;
  motor: string;
  potencia: string;
}

function formatHeroSpecValue(raw?: string): string {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  const map: Record<string, string> = {
    AUTOMATICO: "Automático",
    AUTOMÁTICO: "Automático",
    MANUAL: "Manual",
    AUTOMATIZADO: "Automatizado",
    CVT: "CVT",
    FLEX: "Flex",
    GASOLINA: "Gasolina",
    DIESEL: "Diesel",
    ETANOL: "Etanol",
    HIBRIDO: "Híbrido",
    HÍBRIDO: "Híbrido",
    ELETRICO: "Elétrico",
    ELÉTRICO: "Elétrico",
  };
  const upper = value.toUpperCase();
  if (map[upper]) return map[upper];
  return value.replace(/\bTURBO\b/g, "Turbo");
}

export function VehicleHeroSpecs({
  year,
  mileage,
  cambio,
  combustivel,
  motor,
  potencia,
}: VehicleHeroSpecsProps) {
  const power = String(potencia || "").trim();
  const specs = [
    { label: "Modelo", icon: CalendarDays, value: year },
    { label: "Km", icon: Gauge, value: mileage, highlighted: true },
    { label: "Câmbio", icon: Cog, value: formatHeroSpecValue(cambio) },
    { label: "Combustível", icon: Fuel, value: formatHeroSpecValue(combustivel) },
    { label: "Motor", icon: CarFront, value: formatHeroSpecValue(motor) },
    { label: "Potência", icon: Zap, value: power && `${power} cv` },
  ].filter((spec) => spec.value);

  if (!specs.length) return null;

  const columns =
    specs.length === 1
      ? "grid-cols-1"
      : specs.length === 2 || specs.length === 4
        ? "grid-cols-2"
        : "grid-cols-3";

  return (
    <dl
      aria-label="Características do veículo"
      className={`order-4 mb-3.5 grid gap-px overflow-hidden sm:order-none ${columns}`}
    >
      {/* O recorte da grade deixa a sombra de 1 px só nos espaços entre células. */}
      {specs.map(({ label, icon: Icon, value, highlighted }, index) => (
        <div
          key={label}
          className={`flex min-w-0 flex-col items-center justify-center gap-1 px-1 py-2.5 text-center shadow-[0_0_0_1px_#D9E3E7] ${
            specs.length === 5 && index === 1 ? "col-span-2" : ""
          }`}
        >
          <dt className="flex items-center justify-center gap-1 text-[11px] font-semibold leading-4 text-[#506976] xl:text-xs">
            <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#23747C]" />
            {label}
          </dt>
          <dd
            className={`max-w-full text-[14px] font-bold leading-tight tabular-nums [overflow-wrap:anywhere] xl:text-[15px] ${
              highlighted ? "text-[#075E54]" : "text-[#00283C]"
            }`}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
