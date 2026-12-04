import { useMemo, useRef, useState, type FormEvent } from "react";
import { Calculator, MessageCircle } from "lucide-react";
import type { Vehicle } from "@/catalog/endpoints/vehicles";
import { useVehiclesQuery } from "@/catalog/queries/useVehiclesQuery";
import { useWhatsAppQuery } from "@/catalog/queries/useSiteQuery";
import { useDefaultMetaTags } from "@/hooks/useDefaultMetaTags";
import { openWhatsApp } from "@/lib/analytics";
import { formatPrice } from "@/lib/formatters";
import {
  buildWhatsAppUrl,
  DEFAULT_SALES_WHATSAPP,
  quickSellWhatsAppMessage,
} from "@/lib/whatsappMessages";
import { TrocaStockResults } from "../components/TrocaStockResults";
import {
  getTradeCategories,
  netEquityCents,
  parseBRLMoney,
  selectTradeVehicles,
  TRADE_PRICE_BANDS,
  type TradePriceBandId,
} from "../lib/trocaComTroco";

const selectClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base font-normal text-fg";

export default function TrocaComTrocoPage() {
  useDefaultMetaTags(
    "Troca com troco: simule a diferença",
    "Estime quanto pode sobrar na troca do seu carro após a quitação e compare seminovos do estoque da Netcar em Esteio. A proposta depende da avaliação.",
    { canonicalPath: "/troca-com-troco" },
  );
  const resultsAnchor = useRef<HTMLElement>(null);
  const stock = useVehiclesQuery(
    { fetchAll: true },
    { refreshImmediately: true },
  );
  // O HTML inicial pode conter veículos de uma publicação anterior.
  const currentStock =
    stock.isFetchedAfterMount && !stock.isError ? stock.data : undefined;
  const { data: whatsApp } = useWhatsAppQuery();
  const [estimate, setEstimate] = useState("");
  const [debt, setDebt] = useState("");
  const [errorField, setErrorField] = useState<"estimate" | "debt" | null>(
    null,
  );
  const [equity, setEquity] = useState<number | null>(null);
  const [band, setBand] = useState<TradePriceBandId>();
  const [category, setCategory] = useState("");
  const categories = useMemo(
    () => getTradeCategories(currentStock ?? []),
    [currentStock],
  );
  const options = useMemo(
    () =>
      selectTradeVehicles(currentStock ?? [], {
        equityCents: equity,
        band,
        category: category || undefined,
      }),
    [currentStock, equity, band, category],
  );

  function simulate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const valueCents = parseBRLMoney(estimate);
    const debtCents = debt.trim() ? parseBRLMoney(debt) : 0;
    if (valueCents === null || valueCents === 0) {
      setErrorField("estimate");
      event.currentTarget
        .querySelector<HTMLInputElement>("#trade-estimate")
        ?.focus();
      return;
    }
    if (debtCents === null) {
      setErrorField("debt");
      event.currentTarget
        .querySelector<HTMLInputElement>("#trade-debt")
        ?.focus();
      return;
    }
    setErrorField(null);
    setEquity(netEquityCents(valueCents, debtCents));
    resultsAnchor.current?.focus({ preventScroll: true });
    resultsAnchor.current?.scrollIntoView({ block: "start" });
  }

  function askIan(vehicle?: Vehicle) {
    const label = vehicle
      ? [vehicle.marca, vehicle.modelo || vehicle.name, vehicle.year]
          .filter(Boolean)
          .join(" ")
      : "";
    const lines = [
      quickSellWhatsAppMessage({ evaluationType: "trade_in" }),
      "Tenho interesse em uma troca com troco.",
    ];
    if (vehicle)
      lines.push(
        `Carro de interesse no estoque: ${label} (ref. ${vehicle.id}).`,
      );
    openWhatsApp(
      buildWhatsAppUrl(
        whatsApp?.numero?.trim() || DEFAULT_SALES_WHATSAPP,
        lines.join("\n"),
      ),
      {
        source: "troca_com_troco",
        intent: "trade_in",
        pagePath: "/troca-com-troco",
        vehicleId: vehicle?.id,
        vehicleName: label || undefined,
      },
    );
  }

  const inputClass =
    "w-full min-w-0 rounded-lg border border-slate-300 bg-white py-3 pl-11 pr-3 text-base font-medium tabular-nums text-fg placeholder:font-normal placeholder:text-slate-500";
  return (
    <main className="bg-white text-fg">
      <section className="bg-[#043344] text-white">
        <div className="mx-auto grid max-w-7xl gap-7 px-4 py-8 sm:px-7 md:grid-cols-[1fr_1.1fr] md:items-center md:gap-12 md:py-12 lg:gap-20 lg:px-12">
          <header>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              Troca com troco
            </h1>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-slate-100">
              Escolha um seminovo de menor valor e veja quanto pode receber de
              troco. Se o seu carro estiver financiado, informe também o saldo
              para quitação.
            </p>
            <button
              type="button"
              onClick={() => askIan()}
              className="mt-5 inline-flex items-center gap-2 rounded-sm text-left text-base font-semibold text-white underline decoration-white/60 underline-offset-4 hover:decoration-white"
            >
              <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />{" "}
              Pedir uma avaliação ao iAN
            </button>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-200">
              Para começar a avaliação pelo WhatsApp, tenha em mãos modelo, ano,
              quilometragem e placa do seu carro.
            </p>
          </header>
          <form
            onSubmit={simulate}
            noValidate
            className="rounded-2xl bg-white p-5 text-fg shadow-md sm:p-7"
          >
            <h2 className="flex items-center gap-2.5 text-xl font-bold">
              <Calculator
                className="h-5 w-5 text-[#00747b]"
                aria-hidden="true"
              />{" "}
              Simule a troca
            </h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="trade-estimate"
                  className="mb-1.5 block text-sm font-semibold"
                >
                  Valor estimado do seu carro
                </label>
                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-3 text-slate-500"
                  >
                    R$
                  </span>
                  <input
                    id="trade-estimate"
                    name="estimate"
                    type="text"
                    inputMode="decimal"
                    maxLength={32}
                    placeholder="Ex. 100.000"
                    className={inputClass}
                    value={estimate}
                    aria-invalid={errorField === "estimate"}
                    aria-describedby={
                      errorField === "estimate" ? "trade-error" : undefined
                    }
                    onChange={(e) => {
                      setEstimate(e.target.value);
                      setEquity(null);
                      setErrorField(null);
                    }}
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="trade-debt"
                  className="mb-1.5 block text-sm font-semibold"
                >
                  Saldo para quitação{" "}
                  <span className="font-normal">(opcional)</span>
                </label>
                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-3 text-slate-500"
                  >
                    R$
                  </span>
                  <input
                    id="trade-debt"
                    name="debt"
                    type="text"
                    inputMode="decimal"
                    maxLength={32}
                    placeholder="0,00"
                    className={inputClass}
                    value={debt}
                    aria-invalid={errorField === "debt"}
                    aria-describedby={
                      errorField === "debt" ? "trade-error" : undefined
                    }
                    onChange={(e) => {
                      setDebt(e.target.value);
                      setEquity(null);
                      setErrorField(null);
                    }}
                  />
                </div>
              </div>
            </div>
            {errorField && (
              <p
                id="trade-error"
                role="alert"
                className="mt-2 text-sm text-red-700"
              >
                {errorField === "estimate"
                  ? "Informe o valor estimado do seu carro, maior que zero."
                  : "Informe o saldo para quitação em reais ou deixe o campo vazio."}{" "}
                Use vírgula para os centavos.
              </p>
            )}
            <button
              type="submit"
              className="mt-4 w-full rounded-lg bg-[#006b70] px-5 py-3 text-base font-semibold text-white hover:bg-[#00585d]"
            >
              Ver carros com troco
            </button>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              A simulação usa o valor que você informar. A Netcar confirma a
              proposta após avaliar o veículo, a documentação e a quitação.
            </p>
          </form>
        </div>
      </section>

      <section
        ref={resultsAnchor}
        tabIndex={-1}
        aria-labelledby="trade-stock-heading"
        className="scroll-mt-24 mx-auto max-w-7xl px-4 py-8 sm:px-7 md:py-10 lg:px-12"
      >
        <div aria-live="polite" aria-atomic="true">
          {equity !== null && (
            <div className="mb-6 rounded-xl border border-[#cce0dd] bg-[#f0f7f5] p-4 sm:p-5">
              {equity > 0 ? (
                <p>
                  <strong>{formatPrice(equity / 100)}</strong> disponíveis para
                  a troca pela sua estimativa. O troco de cada opção já desconta
                  o preço do próximo carro.
                </p>
              ) : (
                <p>
                  {equity < 0
                    ? "O saldo para quitação supera o valor estimado do seu carro."
                    : "A quitação consome todo o valor estimado do seu carro."}{" "}
                  Com esses valores, não sobra saldo para trocar de carro e
                  receber troco.
                </p>
              )}
              <button
                type="button"
                className="mt-2 rounded-sm text-sm font-semibold text-[#00595f] underline underline-offset-2"
                onClick={() => {
                  setEquity(null);
                  setEstimate("");
                  setDebt("");
                }}
              >
                Limpar simulação
              </button>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2
              id="trade-stock-heading"
              className="text-2xl font-bold tracking-tight sm:text-3xl"
            >
              {equity === null
                ? "Seminovos para troca"
                : "Carros que deixam troco"}
            </h2>
            <p className="mt-1 text-base text-slate-600">
              {equity === null
                ? "Consulte o estoque das duas lojas da Netcar em Esteio."
                : "A seleção considera o preço de troca de cada veículo."}
            </p>
          </div>
          <div className="grid w-full gap-3 sm:w-auto sm:grid-cols-2">
            <label className="text-sm font-semibold">
              Preço do próximo carro
              <select
                className={`${selectClass} mt-1`}
                value={band ?? ""}
                onChange={(e) =>
                  setBand(
                    TRADE_PRICE_BANDS.find(
                      (range) => range.id === e.target.value,
                    )?.id,
                  )
                }
              >
                <option value="">Todas as faixas</option>
                {TRADE_PRICE_BANDS.map((range) => (
                  <option key={range.id} value={range.id}>
                    {range.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-semibold">
              Categoria
              <select
                className={`${selectClass} mt-1`}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">Todas as categorias</option>
                {categories.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="mt-5">
          <TrocaStockResults
            key={JSON.stringify([band, category, equity])}
            options={options}
            netEquityCents={equity}
            isLoading={!stock.isFetchedAfterMount && !stock.isError}
            isError={stock.isError}
            onRetry={() => {
              void stock.refetch();
            }}
            onEvaluate={askIan}
          />
        </div>
      </section>
    </main>
  );
}
