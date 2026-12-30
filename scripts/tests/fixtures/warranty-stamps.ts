// Os testes de regressão usam a matriz local mutável como registro observado.
// O cliente sempre fornece explicitamente o registro que acabou de validar.
import registry from "../../../src/data/factoryWarrantyMatrix.json";
import type { FactoryWarrantyMatrix } from "../../../src/lib/factoryWarranty";
import * as stamps from "../../../src/lib/factoryWarrantyStamp";

export const factoryWarrantyMatrix = registry as FactoryWarrantyMatrix;

type Vehicle = Parameters<typeof stamps.factoryWarrantyStampFor>[0];

function withFixture<T>(
  resolve: (vehicle: Vehicle, matrix: FactoryWarrantyMatrix, today?: string) => T,
) {
  return (vehicle: Vehicle, matrix = factoryWarrantyMatrix, today?: string) =>
    resolve(vehicle, matrix, today);
}

export const factoryWarrantyStampFor = withFixture(stamps.factoryWarrantyStampFor);
export const factoryPowertrainStampFor = withFixture(stamps.factoryPowertrainStampFor);
export const factoryTractionBatteryStampFor = withFixture(stamps.factoryTractionBatteryStampFor);
