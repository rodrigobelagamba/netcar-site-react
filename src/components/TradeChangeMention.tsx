import { Link } from "@tanstack/react-router";
import { splitTradeChangeMention } from "../lib/tradeChangeMention.mjs";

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
