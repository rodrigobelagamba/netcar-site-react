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

export function NewYearProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(() => getNewYearState(false, Date.now()));

  useEffect(() => {
    let enabled = false;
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
        const config = response.ok ? await response.json() : null;
        if (signal.aborted) return;
        enabled = isNewYearEnabled(config);
      } catch {
        if (signal.aborted) return;
        enabled = false;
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
