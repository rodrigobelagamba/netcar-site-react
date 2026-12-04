import { useMemo, useRef, useState, type FormEvent } from "react";
import { Calculator, ChevronDown, MessageCircle } from "lucide-react";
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
  "w-full appearance-none rounded-lg border border-slate-300 bg-white py-3 pl-3 pr-9 text-base font-normal text-fg";
const categoryLabels: Record<string, string> = {
  HATCH: "Hatch",
  SEDAN: "Sedã",
  SUV: "SUV",
  PICAPE: "Picape",
};

function AmountField({
  id,
  label,
  hint,
  value,
  placeholder,
  onChange,
  error,
}: {
  id: string;
  label: string;
  hint: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-base font-semibold">
        {label}
      </label>
      <p id={id + "-hint"} className="mt-1 text-sm text-slate-600">
        {hint}
      </p>
      <div className="relative mt-2">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-slate-500"
        >
          R$
        </span>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          maxLength={32}
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? id + "-hint " + id + "-error" : id + "-hint"
          }
          onChange={(event) => onChange(event.target.value)}
          className="w-full min-w-0 rounded-lg border border-slate-300 bg-white py-3 pl-12 pr-4 text-lg font-semibold tabular-nums text-fg placeholder:font-normal placeholder:text-slate-400 focus:border-teal-700 focus:outline-teal-700 aria-[invalid=true]:border-red-700"
        />
      </div>
      {error && (
        <p
          id={id + "-error"}
          role="alert"
          className="mt-2 text-sm text-red-700"
        >
          {error}
        </p>
      )}
    </div>
  );
}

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
  const [financed, setFinanced] = useState(false);
  const [simulation, setSimulation] = useState<{
    valueCents: number;
    debtCents: number;
  } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const equity = simulation
    ? netEquityCents(simulation.valueCents, simulation.debtCents)
    : null;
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
    const debtCents = financed ? parseBRLMoney(debt) : 0;
    if (valueCents === null || valueCents === 0) {
      setErrorField("estimate");
      event.currentTarget
        .querySelector<HTMLInputElement>("#trade-estimate")
        ?.focus();
      return;
    }
    if (debtCents === null || (financed && debtCents === 0)) {
      setErrorField("debt");
      event.currentTarget
        .querySelector<HTMLInputElement>("#trade-debt")
        ?.focus();
      return;
    }
    setErrorField(null);
    setSimulation({ valueCents, debtCents });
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

  function editValues() {
    formRef.current?.scrollIntoView({ block: "start" });
    formRef.current
      ?.querySelector<HTMLInputElement>("#trade-estimate")
      ?.focus({ preventScroll: true });
  }

  return (
    <main className="bg-white text-fg">
      <section className="border-b border-slate-200 bg-slate-50">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-7 sm:px-7 md:grid-cols-[0.95fr_1.05fr] md:items-center md:gap-12 md:py-12 lg:gap-20 lg:px-12">
          <header>
            <h1 className="text-4xl font-bold tracking-tight text-green-dark sm:text-5xl lg:text-6xl">
              Troca com troco
            </h1>
            <p className="mt-3 max-w-lg text-lg leading-relaxed text-slate-700">
              Troque seu carro por um seminovo de menor valor e veja quanto pode
              receber de volta.
            </p>
            <details className="group mt-5 max-w-lg rounded-xl border border-slate-200 bg-white open:pb-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-semibold text-green-dark [&::-webkit-details-marker]:hidden">
                Como o troco é calculado?
                <ChevronDown
                  className="h-5 w-5 shrink-0 group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="px-4 text-base leading-relaxed text-slate-700">
                Por exemplo, se seu carro vale <strong>R$ 100 mil</strong> e
                faltam <strong>R$ 20 mil</strong> para quitá-lo, sobram R$ 80
                mil para a troca. Escolhendo um carro de{" "}
                <strong>R$ 60 mil</strong>, o troco estimado é de{" "}
                <strong>R$ 20 mil</strong>.
              </p>
            </details>
            <button
              type="button"
              onClick={() => askIan()}
              className="mt-5 inline-flex items-center gap-2 rounded-sm text-left font-semibold text-green-dark underline decoration-teal-500/60 underline-offset-4 hover:decoration-green-dark"
            >
              <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />{" "}
              Pedir uma avaliação ao iAN
            </button>
            <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-slate-600">
              Tenha modelo, ano, quilometragem e placa em mãos para o
              atendimento pelo WhatsApp.
            </p>
          </header>
          <form
            ref={formRef}
            onSubmit={simulate}
            noValidate
            className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 text-fg shadow-sm sm:p-7"
          >
            <h2 className="mb-4 flex items-center gap-2.5 text-2xl font-bold">
              <Calculator
                className="h-6 w-6 text-teal-700"
                aria-hidden="true"
              />{" "}
              Simule sua troca
            </h2>
            <AmountField
              id="trade-estimate"
              label="Quanto vale o seu carro hoje?"
              hint="Use o valor que você estima receber por ele na troca."
              value={estimate}
              placeholder="Ex. 100.000"
              onChange={(value) => {
                setEstimate(value);
                setSimulation(null);
                setErrorField(null);
              }}
              error={
                errorField === "estimate"
                  ? "Informe um valor maior que zero. Use vírgula para os centavos."
                  : undefined
              }
            />
            <fieldset className="mt-4">
              <legend className="font-semibold">Seu carro está quitado?</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {[
                  { value: false, label: "Sim, está quitado" },
                  { value: true, label: "Ainda estou pagando" },
                ].map((choice) => (
                  <label
                    key={choice.label}
                    className={`flex min-w-fit flex-1 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-semibold ${financed === choice.value ? "border-teal-700 bg-teal-50 text-teal-950" : "border-slate-300 text-slate-700"}`}
                  >
                    <input
                      type="radio"
                      name="trade-financing"
                      checked={financed === choice.value}
                      onChange={() => {
                        setFinanced(choice.value);
                        setErrorField(null);
                        setSimulation(null);
                      }}
                      className="h-4 w-4 shrink-0 accent-teal-700"
                    />
                    {choice.label}
                  </label>
                ))}
              </div>
            </fieldset>
            {financed && (
              <div className="mt-4">
                <AmountField
                  id="trade-debt"
                  label="Quanto falta para quitar?"
                  hint="Use o saldo para quitar o financiamento hoje, informado pelo seu banco."
                  value={debt}
                  placeholder="Ex. 20.000"
                  onChange={(value) => {
                    setDebt(value);
                    setSimulation(null);
                    setErrorField(null);
                  }}
                  error={
                    errorField === "debt"
                      ? "Informe o saldo para quitação. Se já quitou o carro, selecione a primeira opção."
                      : undefined
                  }
                />
              </div>
            )}
            <button
              type="submit"
              className="mt-5 w-full rounded-lg bg-green-dark px-5 py-3 text-base font-semibold text-white hover:bg-teal-900"
            >
              Ver carros e calcular meu troco
            </button>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              A Netcar confirma a proposta após a vistoria do usado e a
              conferência da documentação.
            </p>
          </form>
        </div>
      </section>

      <section
        ref={resultsAnchor}
        tabIndex={-1}
        aria-labelledby={
          simulation ? "trade-summary-heading" : "trade-stock-heading"
        }
        className="scroll-mt-24 mx-auto max-w-7xl px-4 py-8 sm:px-7 md:py-10 lg:px-12"
      >
        <div aria-live="polite" aria-atomic="true">
          {simulation && equity !== null && (
            <div className="mb-6 rounded-2xl border border-teal-200 bg-teal-50 p-4 sm:p-6">
              <h2
                id="trade-summary-heading"
                className="text-lg font-bold text-green-dark"
              >
                Sua simulação
              </h2>
              <dl className="mt-3 grid gap-2 sm:grid-cols-3 sm:gap-6">
                {[
                  ["Seu carro", formatPrice(simulation.valueCents / 100)],
                  [
                    "Saldo para quitação",
                    formatPrice(simulation.debtCents / 100),
                  ],
                  [
                    "Disponível para a troca",
                    formatPrice(Math.max(equity, 0) / 100),
                  ],
                ].map(([label, amount]) => (
                  <div
                    key={label}
                    className="flex items-baseline justify-between gap-2 border-b border-teal-900/10 pb-1.5 sm:block"
                  >
                    <dt className="text-sm text-slate-700">{label}</dt>
                    <dd className="font-bold tabular-nums text-green-dark sm:text-xl">
                      {amount}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-slate-700">
                {equity > 0
                  ? "Para calcular o troco, descontamos desse saldo o preço do carro escolhido. Veja a diferença em cada anúncio."
                  : equity < 0
                    ? `Pela sua estimativa, ainda faltam ${formatPrice(-equity / 100)} para quitar o financiamento do seu carro.`
                    : "O valor estimado do seu carro cobre exatamente a quitação. Com esses valores, não sobra dinheiro para a troca."}
              </p>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-green-dark">
                {equity <= 0 && (
                  <button
                    type="button"
                    onClick={() => askIan()}
                    className="underline underline-offset-4"
                  >
                    Pedir uma avaliação ao iAN
                  </button>
                )}
                <button
                  type="button"
                  onClick={editValues}
                  className="underline underline-offset-4"
                >
                  Editar valores
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSimulation(null);
                    setEstimate("");
                    setDebt("");
                    setFinanced(false);
                    setErrorField(null);
                    editValues();
                  }}
                  className="underline underline-offset-4"
                >
                  Limpar simulação
                </button>
              </div>
            </div>
          )}
        </div>
        {(equity === null || equity > 0) && (
          <>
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
                    ? "Veja o estoque das duas lojas de Esteio, do menor para o maior preço de troca."
                    : "Estes são os seminovos com preço de troca abaixo do seu saldo disponível."}
                </p>
              </div>
              <div className="grid w-full gap-3 sm:w-auto sm:grid-cols-2">
                <label className="text-sm font-semibold">
                  Preço do próximo carro
                  <span className="relative mt-1 block">
                    <select
                      className={selectClass}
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
                    <ChevronDown
                      className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </span>
                </label>
                <label className="text-sm font-semibold">
                  Categoria
                  <span className="relative mt-1 block">
                    <select
                      className={selectClass}
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      <option value="">Todas as categorias</option>
                      {categories.map((name) => (
                        <option key={name} value={name}>
                          {categoryLabels[name] ?? name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </span>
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
                onClearFilters={
                  band || category
                    ? () => {
                        setBand(undefined);
                        setCategory("");
                      }
                    : undefined
                }
                onEvaluate={askIan}
              />
            </div>
          </>
        )}
      </section>
    </main>
  );
}
