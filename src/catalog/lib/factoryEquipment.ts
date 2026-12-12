import { vehiclePhysicalIdentityKey } from "../../lib/vehiclePhysicalIdentity";
import type { FactoryEquipmentRule } from "../../lib/vehicleEquipment";

interface Unit {
  id: string | number;
  placa?: string;
}

const lastKnown = new Map<
  string,
  { at: number; rules: FactoryEquipmentRule[] }
>();

function validatedBatch(data: unknown, keys: string[]) {
  if (
    !data ||
    typeof data !== "object" ||
    !("version" in data) ||
    data.version !== 1 ||
    !("rules" in data) ||
    !data.rules ||
    typeof data.rules !== "object" ||
    Array.isArray(data.rules)
  )
    throw new Error("Resposta inválida da Fábrica");

  const result = new Map<string, FactoryEquipmentRule[]>();
  for (const [key, rows] of Object.entries(data.rules)) {
    if (!keys.includes(key) || !Array.isArray(rows) || rows.length > 500)
      throw new Error("Lote inválido da Fábrica");
    const rules = rows.map((row): FactoryEquipmentRule => {
      if (
        (row?.mode !== "include" && row?.mode !== "exclude") ||
        typeof row.tag !== "string" ||
        !row.tag.trim() ||
        typeof row.descricao !== "string" ||
        !row.descricao.trim()
      )
        throw new Error("Ajuste inválido da Fábrica");
      return { tag: row.tag, descricao: row.descricao, mode: row.mode };
    });
    result.set(key, rules);
  }
  return result;
}

async function refresh(keys: string[], request: typeof fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  const at = Date.now();
  try {
    const response = await request("/factory-equipment.php", {
      method: "POST",
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keys }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error("Ajustes indisponíveis");
    const batch = validatedBatch(await response.json(), keys);
    for (const key of keys) {
      if ((lastKnown.get(key)?.at ?? 0) <= at)
        lastKnown.set(key, { at, rules: batch.get(key) ?? [] });
    }
  } catch {
    // Não substituir uma exclusão por uma resposta vazia em falha de rede.
    console.warn(
      "Não foi possível atualizar os ajustes de opcionais da Fábrica.",
    );
  } finally {
    clearTimeout(timer);
  }
}

/** Preserve the API optionals and reapply the current decisions on every stock refresh. */
export async function withFactoryEquipment<T extends Unit>(
  vehicles: T[],
  request: typeof fetch = fetch,
): Promise<Array<T & { factoryEquipmentRules?: FactoryEquipmentRule[] }>> {
  const keys = vehicles.map((v) => vehiclePhysicalIdentityKey(v.id, v.placa));
  const batch = Array.from(
    new Set(keys.filter((key): key is string => key !== null)),
  );
  const requests = [];
  for (let i = 0; i < batch.length; i += 500)
    requests.push(refresh(batch.slice(i, i + 500), request));
  await Promise.all(requests);

  const cutoff = Date.now() - 3600_000;
  for (const [key, entry] of lastKnown)
    if (entry.at < cutoff) lastKnown.delete(key);
  return vehicles.map((vehicle, index) => {
    const key = keys[index];
    const rules = key && lastKnown.get(key)?.rules;
    return rules?.length
      ? { ...vehicle, factoryEquipmentRules: rules }
      : vehicle;
  });
}
