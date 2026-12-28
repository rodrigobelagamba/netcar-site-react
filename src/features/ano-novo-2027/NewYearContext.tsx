import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  NEW_YEAR_CONFIG_URL,
  NEW_YEAR_START_MS,
  getNewYearState,
  isNewYearEnabled,
  nextNewYearCheck,
} from "./config";

const NewYearContext = createContext(getNewYearState(false, 0));

declare global {
  interface Window {
    // Injetado pelo index.php a partir de /campaigns/ano-novo-2027.json.
    __NETCAR_ANO_NOVO_ENABLED__?: boolean;
  }
}

// Estado inicial do interruptor: usa o valor que o servidor já colocou no HTML,
// para o banner sair na primeira renderização. Sem esse valor (dev, HTML
// estático), assume ligado; a janela de datas continua valendo e o JSON
// corrige depois, se responder.
function readInitialEnabled(): boolean {
  if (typeof window === "undefined") return true;
  const injected = window.__NETCAR_ANO_NOVO_ENABLED__;
  return typeof injected === "boolean" ? injected : true;
}

export function NewYearProvider({ children }: { children: ReactNode }) {
  // O banner precisa existir já na primeira renderização. Se só entrasse depois
  // do fetch de /campaigns/ano-novo-2027.json, empurraria #conteudo-principal
  // para baixo após a primeira pintura (CLS ~0,28 no mobile).
  const [state, setState] = useState(() =>
    getNewYearState(readInitialEnabled(), Date.now()),
  );

  useEffect(() => {
    let enabled = readInitialEnabled();
    let timer: number | undefined;
    let request: AbortController | undefined;

    function update(now: number) {
      const next = getNewYearState(enabled, now);
      setState((previous) =>
        previous.visitDays === next.visitDays &&
        previous.showSaturdayHours === next.showSaturdayHours &&
        previous.storesClosed === next.storesClosed &&
        previous.hasTurned === next.hasTurned &&
        previous.countdownBadge === next.countdownBadge &&
        previous.active === next.active
          ? previous
          : next,
      );
    }

    const refresh = async () => {
      window.clearTimeout(timer);
      request?.abort();

      const now = Date.now();
      update(now);
      const delay = nextNewYearCheck(now);
      if (delay === null) return;
      timer = window.setTimeout(refresh, delay);
      if (now < NEW_YEAR_START_MS) return;

      request = new AbortController();
      const { signal } = request;
      try {
        const response = await fetch(NEW_YEAR_CONFIG_URL, {
          cache: "no-store",
          signal,
        });
        if (!response.ok) return;
        const config = await response.json();
        if (signal.aborted) return;
        enabled = isNewYearEnabled(config);
      } catch {
        // Falha de rede ou JSON inválido: mantém o último estado conhecido.
        return;
      }
      update(Date.now());
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    void refresh();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearTimeout(timer);
      request?.abort();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (!state.active) return;
    document.documentElement.setAttribute("data-ano-novo-campaign", "active");
    return () =>
      document.documentElement.removeAttribute("data-ano-novo-campaign");
  }, [state.active]);

  return (
    <NewYearContext.Provider value={state}>{children}</NewYearContext.Provider>
  );
}

export function useNewYearCampaign() {
  return useContext(NewYearContext);
}
