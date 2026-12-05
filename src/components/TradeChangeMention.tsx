import { Link } from "@tanstack/react-router";
import { regionalTradeChange, splitTradeChangeMention } from "../lib/tradeChangeMention.mjs";

/** Keep the original text and link the existing reference to the simulator. */
export function TradeChangeMention({ text }: { text: string }) {
  const parts = splitTradeChangeMention(text);
  if (!parts) return <>{text}</>;
  return (
    <>
      {parts[0]}<Link to="/troca-com-troco" className="font-semibold underline underline-offset-2">{parts[1]}</Link>{parts[2]}
    </>
  );
}

export function RegionalTradeChange({ keepFormOpen = false }: { keepFormOpen?: boolean }) {
  return (
    <div className="my-4 max-w-3xl rounded-xl border border-[#005568]/20 bg-white px-4 py-3 text-left" data-regional-trade-change>
      <Link
        to={regionalTradeChange.href}
        data-regional-action="simulate_trade_change"
        target={keepFormOpen ? "_blank" : undefined}
        rel={keepFormOpen ? "noopener noreferrer" : undefined}
        className="inline-flex min-h-11 items-center gap-1 font-bold text-[#005568] underline underline-offset-4"
      >
        {regionalTradeChange.label}
        {keepFormOpen && <span className="text-xs font-normal">(nova aba)</span>}
      </Link>
      <p className="max-w-prose text-sm leading-relaxed text-gray-600">{regionalTradeChange.text}</p>
    </div>
  );
}
