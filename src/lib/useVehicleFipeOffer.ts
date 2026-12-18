import { useCallback, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { factoryWarrantyToday } from "./factoryWarranty";
import { warrantySnapshotIsFresh } from "./useFactoryWarrantyStamps";
import {
  parseFipeReferenceRegistry,
  resolveVehicleFipeOffer,
  type FipeOfferVehicle,
  type FipeReferenceRegistry,
} from "./vehicleFipeOffer";

export const FIPE_REFERENCE_REFRESH_MS = 60_000;

export async function fetchPublishedFipeReference(signal?: AbortSignal): Promise<FipeReferenceRegistry> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  const timeout = setTimeout(abort, 15_000);
  try {
    const response = await fetch(`/seo/fipe-reference.json?v=${Math.floor(Date.now() / FIPE_REFERENCE_REFRESH_MS)}`, {
      cache: "no-store", signal: controller.signal,
    });
    if (!response.ok) throw new Error("Referência FIPE indisponível");
    const registry = parseFipeReferenceRegistry(JSON.parse(await response.text()));
    if (!registry) throw new Error("Referência FIPE inválida");
    return registry;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}

export function usePublishedFipeReference() {
  return useQuery({
    queryKey: ["fipe-reference"],
    queryFn: ({ signal }) => fetchPublishedFipeReference(signal),
    staleTime: FIPE_REFERENCE_REFRESH_MS,
    refetchInterval: FIPE_REFERENCE_REFRESH_MS,
    refetchOnWindowFocus: "always",
    retry: 1,
  });
}

const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
const update = () => listeners.forEach((listener) => listener());
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    timer = setInterval(update, 15_000);
    if (typeof window !== "undefined") window.addEventListener("focus", update);
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", update);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = undefined;
      if (typeof window !== "undefined") window.removeEventListener("focus", update);
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", update);
    }
  };
}
const noop = () => {};
const subscribeWithoutClock = () => noop;
const serverSnapshot = () => null;

/** Estoque e registro FIPE precisam estar atuais; a virada de mês remove o carimbo mesmo sem nova consulta. */
export function useVehicleFipeOffer(vehicle?: FipeOfferVehicle | null) {
  const query = usePublishedFipeReference();
  const registry = query.data;
  const registryUpdatedAt = query.dataUpdatedAt;
  const observedAt = vehicle?.factoryWarrantyVehicle?.observedAt;
  const hasRegistry = Boolean(registry);
  const getSnapshot = useCallback(() => {
    const now = Date.now();
    return hasRegistry && warrantySnapshotIsFresh(observedAt, now) && warrantySnapshotIsFresh(registryUpdatedAt, now)
      ? factoryWarrantyToday(new Date(now)).slice(0, 7)
      : null;
  }, [observedAt, hasRegistry, registryUpdatedAt]);
  const month = useSyncExternalStore(
    vehicle && hasRegistry ? subscribe : subscribeWithoutClock,
    getSnapshot,
    serverSnapshot,
  );
  return month && registry ? resolveVehicleFipeOffer(vehicle, registry) : undefined;
}
