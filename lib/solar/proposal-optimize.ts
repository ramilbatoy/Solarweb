import type { EstimateResult, BosInputs, BosLine } from "@/types";
import { voltageClass } from "@/lib/solar/sizing";
import type { CatalogProducts } from "@/lib/solar/cost";
import type { BatteryRef } from "@/types";
import { defaultBosInputs } from "@/lib/bos/config";

export const NO_BATTERY = "none";

export interface ProposalConfig {
  panelId: string;
  panelCount: number;
  inverterId?: string;
  /** A battery id, or "none" to omit the battery from the proposal. */
  batteryId: string;
  batteryCount: number;
  bosInputs?: BosInputs;
  bosLines?: BosLine[];
}

/** Sync a candidate config with the components the estimate engine actually picked. */
export function resolveProposalConfig(
  partial: ProposalConfig,
  result: EstimateResult
): ProposalConfig {
  return {
    panelId: partial.panelId,
    panelCount: partial.panelCount,
    inverterId: result.recommendedInverter.id,
    batteryId: result.recommendedBattery?.id ?? NO_BATTERY,
    batteryCount: result.batteryUnits ?? partial.batteryCount ?? 1,
    bosInputs: partial.bosInputs ?? result.bos?.inputs ?? defaultBosInputs(),
    bosLines: partial.bosLines ?? result.bos?.lines,
  };
}

export function configFromResult(r: EstimateResult): ProposalConfig {
  return resolveProposalConfig(
    {
      panelId: r.recommendedPanel.id,
      panelCount: r.panelCount,
      inverterId: r.recommendedInverter.id,
      batteryId: r.recommendedBattery?.id ?? NO_BATTERY,
      batteryCount: r.batteryUnits ?? 1,
      bosInputs: r.bos?.inputs ?? defaultBosInputs(),
      bosLines: r.bos?.lines,
    },
    r
  );
}

export function needsBattery(inputs: EstimateResult["inputs"]): boolean {
  if (inputs.systemType === "OFF_GRID") return true;
  return inputs.batteryPreference !== "none";
}

export function batteriesForInverterVoltage(
  catalog: CatalogProducts,
  inverterVoltage: number
): BatteryRef[] {
  const cls = voltageClass(inverterVoltage);
  const matched = catalog.batteries.filter((b) => voltageClass(b.voltage) === cls);
  return matched.length ? matched : catalog.batteries;
}

export function panelCountRange(params: {
  dailyKwh: number;
  panelWattage: number;
  psh: number;
  performanceRatio: number;
  minCoverage: number;
  maxCoverage: number;
}): { minCount: number; maxCount: number } {
  const { dailyKwh, panelWattage, psh, performanceRatio, minCoverage, maxCoverage } = params;
  const perPanelDaily = (panelWattage / 1000) * psh * performanceRatio;
  if (perPanelDaily <= 0) return { minCount: 1, maxCount: 40 };

  const minCount = Math.max(1, Math.ceil((dailyKwh * minCoverage) / perPanelDaily));
  const maxCount = Math.min(
    80,
    Math.max(minCount, Math.ceil((dailyKwh * maxCoverage) / perPanelDaily))
  );
  return { minCount, maxCount };
}

export function withinBudget(cost: number, budget?: number, tolerance = 1.02): boolean {
  if (!budget || budget <= 0) return true;
  return cost <= budget * tolerance;
}

export function dailyCoverage(result: EstimateResult, dailyKwh: number): number {
  if (dailyKwh <= 0) return 1;
  return result.production.dailyKwh / dailyKwh;
}

export function backupHoursFromResult(
  result: EstimateResult,
  dailyKwh: number,
  dod: number
): number {
  if (!result.recommendedBattery || dailyKwh <= 0) return 0;
  const avgKw = dailyKwh / 24;
  const usableKwh =
    (result.batteryUnits ?? 1) * result.recommendedBattery.capacityKwh * dod;
  return avgKw > 0 ? usableKwh / avgKw : 0;
}
