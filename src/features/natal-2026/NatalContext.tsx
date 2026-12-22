import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_NATAL_2026_CONFIG,
  NATAL_2026_CONFIG_URL,
  NATAL_HOURS_END,
  NATAL_HOURS_START,
  formatChristmasCountdownBadge,
  getDaysUntilChristmas,
  isNatalCampaignActive,
  isNatalHoursVisible,
  parseNatalCampaignConfig,
  readNatalPreviewOverride,
  type NatalCampaignConfig,
  type NatalPreviewOverride,
} from "./config";

interface NatalCampaignState {
  active: boolean;
  showHours: boolean;
  config: NatalCampaignConfig;
  daysUntilChristmas: number | null;
  countdownBadge: string;
}

const NatalCampaignContext = createContext<NatalCampaignState>({
  active: false,
  showHours: false,
  config: DEFAULT_NATAL_2026_CONFIG,
  daysUntilChristmas: null,
  countdownBadge: "Especial de Natal Netcar",
});

function readInitialOverride(): NatalPreviewOverride {
  if (typeof window === "undefined") return null;
  return readNatalPreviewOverride(window.location.search, window.sessionStorage);
}

export function NatalProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<NatalCampaignConfig>(
    DEFAULT_NATAL_2026_CONFIG,
  );
  const [override, setOverride] = useState<NatalPreviewOverride>(() =>
    readInitialOverride(),
  );
  const [now, setNow] = useState<Date>(() => new Date());

  // Busca chave única de produção (/campaigns/natal-2026.json) sem cache
  useEffect(() => {
    let cancelled = false;

    const refreshConfig = async () => {
      try {
        const response = await fetch(NATAL_2026_CONFIG_URL, {
          cache: "no-store",
        });
        if (!response.ok) return;
        const json = await response.json();
        if (!cancelled) {
          setConfig(parseNatalCampaignConfig(json));
          setNow(new Date());
        }
      } catch {
        // Mantém configuração padrão local se rede falhar
      }
    };

    void refreshConfig();

    const intervalId = window.setInterval(() => {
      setNow(new Date());
      void refreshConfig();
    }, 60_000);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        setOverride(readInitialOverride());
        setNow(new Date());
        void refreshConfig();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  // Dispara reavaliação exata no segundo de início e encerramento da campanha
  useEffect(() => {
    const timers: number[] = [];
    const nowMs = Date.now();
    for (const boundary of [config.startsAt, config.endsAt, NATAL_HOURS_START, NATAL_HOURS_END]) {
      const targetMs = Date.parse(boundary);
      if (Number.isFinite(targetMs) && targetMs > nowMs) {
        const delay = targetMs - nowMs + 250;
        if (delay <= 2_147_483_647) {
          timers.push(window.setTimeout(() => setNow(new Date()), delay));
        }
      }
    }
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [config.startsAt, config.endsAt]);

  const active = useMemo(
    () => isNatalCampaignActive(config, now, override),
    [config, now, override],
  );

  // Marca atributo no <html> para inspeção e rollback limpo
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (active) {
      document.documentElement.setAttribute("data-natal-campaign", "active");
    } else {
      document.documentElement.removeAttribute("data-natal-campaign");
    }
    return () => {
      document.documentElement.removeAttribute("data-natal-campaign");
    };
  }, [active]);

  const value = useMemo<NatalCampaignState>(
    () => ({
      active,
      showHours: config.enabled && override !== "off" && isNatalHoursVisible(now),
      config,
      daysUntilChristmas: getDaysUntilChristmas(now),
      countdownBadge: formatChristmasCountdownBadge(now),
    }),
    [active, config, now, override],
  );

  return (
    <NatalCampaignContext.Provider value={value}>
      {children}
    </NatalCampaignContext.Provider>
  );
}

export function useNatalCampaign(): NatalCampaignState {
  return useContext(NatalCampaignContext);
}
