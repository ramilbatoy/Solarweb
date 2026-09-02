import { CALCULATOR_DEFAULTS } from "@/config/constants";
import { UTILITY_SEED, REGION_SEED } from "@/config/utilities";
import type { CalculatorInputs } from "@/types";
import type { ReferenceData } from "@/lib/solar/consumption";
import { resolveReferenceData } from "@/lib/solar/consumption";

/** Runtime calculator constants — defaults overridden by DB when available. */
export type EstimateConstants = {
  performanceRatio: number;
  selfConsumptionPct: number;
  panelWattageDefault: number;
  installCostPerKw: number;
  annualDegradation: number;
  annualRateEscalation: number;
  analysisYears: number;
  omCostPerYear: number;
  discountRate: number;
  defaultExportCredit: number;
  peakSunHoursDefault: number;
  batteryUsableDod: number;
  laborPerKw: number;
  laborPct: number;
  permitsFees: number;
};

export function defaultConstants(): EstimateConstants {
  return { ...CALCULATOR_DEFAULTS };
}

function parseConstantValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function mergeConstantsFromDb(
  rows: { key: string; value: unknown }[]
): EstimateConstants {
  const merged = defaultConstants();
  for (const row of rows) {
    if (!(row.key in merged)) continue;
    const parsed = parseConstantValue(row.value);
    if (parsed !== null) {
      merged[row.key as keyof EstimateConstants] = parsed;
    }
  }
  return merged;
}

export function referenceDataFromSeed(inputs: CalculatorInputs): ReferenceData {
  return resolveReferenceData(inputs);
}

export function referenceDataFromSeedUtility(utilityId: string): (typeof UTILITY_SEED)[number] {
  return UTILITY_SEED.find((u) => u.shortCode === utilityId) ?? UTILITY_SEED[0];
}

export function referenceDataFromSeedRegion(regionId: string): (typeof REGION_SEED)[number] {
  return REGION_SEED.find((r) => r.name === regionId) ?? REGION_SEED[0];
}
