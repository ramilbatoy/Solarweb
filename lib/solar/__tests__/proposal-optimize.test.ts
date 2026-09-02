import { describe, expect, it } from "vitest";
import {
  needsBattery,
  panelCountRange,
  resolveProposalConfig,
  withinBudget,
  NO_BATTERY,
} from "@/lib/solar/proposal-optimize";
import { runEstimate } from "@/lib/solar/estimate";
import { CATALOG_FALLBACK } from "@/lib/catalog/fallback";
import type { CalculatorInputs } from "@/types";

const baseInputs: CalculatorInputs = {
  inputMode: "bill",
  monthlyBill: 5500,
  utilityId: "MERALCO",
  roofType: "METAL",
  regionId: "Metro Manila",
  systemType: "HYBRID",
  batteryPreference: "backup_8h",
  netMetering: true,
};

describe("proposal-optimize helpers", () => {
  it("needsBattery respects system type and preference", () => {
    expect(needsBattery({ ...baseInputs, systemType: "OFF_GRID" })).toBe(true);
    expect(needsBattery({ ...baseInputs, systemType: "HYBRID" })).toBe(true);
    expect(
      needsBattery({ ...baseInputs, systemType: "GRID_TIE", batteryPreference: "none" })
    ).toBe(false);
    expect(
      needsBattery({ ...baseInputs, systemType: "GRID_TIE", batteryPreference: "backup_4h" })
    ).toBe(true);
  });

  it("panelCountRange scales with coverage targets", () => {
    const range = panelCountRange({
      dailyKwh: 20,
      panelWattage: 550,
      psh: 4.5,
      performanceRatio: 0.8,
      minCoverage: 0.8,
      maxCoverage: 1.4,
    });
    expect(range.minCount).toBeGreaterThanOrEqual(1);
    expect(range.maxCount).toBeGreaterThanOrEqual(range.minCount);
  });

  it("withinBudget applies tolerance", () => {
    expect(withinBudget(500_000, 500_000)).toBe(true);
    expect(withinBudget(510_000, 500_000)).toBe(true);
    expect(withinBudget(520_000, 500_000)).toBe(false);
    expect(withinBudget(1_000_000)).toBe(true);
  });

  it("resolveProposalConfig captures auto-picked inverter and battery", () => {
    const result = runEstimate(baseInputs, CATALOG_FALLBACK);
    const partial = {
      panelId: result.recommendedPanel.id,
      panelCount: result.panelCount,
      inverterId: undefined,
      batteryId: NO_BATTERY,
      batteryCount: 1,
    };
    const resolved = resolveProposalConfig(partial, result);
    expect(resolved.inverterId).toBe(result.recommendedInverter.id);
    expect(resolved.batteryId).toBe(result.recommendedBattery?.id ?? NO_BATTERY);
  });
});
