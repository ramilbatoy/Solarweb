import { describe, expect, it } from "vitest";
import { applyClientViewMarkup } from "@/lib/solar/client-view";
import { CLIENT_VIEW_MARKUP } from "@/config/constants";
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

describe("applyClientViewMarkup", () => {
  it("adds 20% to panels, inverter, BOS, and labor, then recalculates total and payback", () => {
    const raw = runEstimate(baseInputs, CATALOG_FALLBACK);
    const client = applyClientViewMarkup(raw);

    expect(client.clientView).toBe(true);
    for (const category of ["panels", "inverter", "bos", "labor"] as const) {
      const before = raw.breakdown.find((i) => i.category === category)!.amount;
      const after = client.breakdown.find((i) => i.category === category)!.amount;
      expect(after).toBe(Math.round(before * (1 + CLIENT_VIEW_MARKUP)));
    }

    const batteryBefore = raw.breakdown.find((i) => i.category === "battery");
    const batteryAfter = client.breakdown.find((i) => i.category === "battery");
    if (batteryBefore && batteryAfter) {
      expect(batteryAfter.amount).toBe(batteryBefore.amount);
    }

    const expectedTotal = client.breakdown.reduce((s, i) => s + i.amount, 0);
    expect(client.financial.totalCost).toBe(expectedTotal);
    expect(client.financial.totalCost).toBeGreaterThan(raw.financial.totalCost);
    expect(client.savings.annual).toBe(raw.savings.annual);
    expect(client.production.dailyKwh).toBe(raw.production.dailyKwh);
    expect(client.financial.paybackYears).toBeGreaterThan(raw.financial.paybackYears ?? 0);
  });

  it("does not apply the markup twice", () => {
    const raw = runEstimate(baseInputs, CATALOG_FALLBACK);
    const once = applyClientViewMarkup(raw);
    const twice = applyClientViewMarkup(once);
    expect(twice.financial.totalCost).toBe(once.financial.totalCost);
  });

  it("adds a labor adjustment on top of the 20% markup and recalculates totals", () => {
    const raw = runEstimate(baseInputs, CATALOG_FALLBACK);
    const client = applyClientViewMarkup(raw);
    const adjusted = applyClientViewMarkup(raw, 5000);
    const labor = client.breakdown.find((i) => i.category === "labor")!.amount;

    expect(adjusted.laborAdjustment).toBe(5000);
    expect(adjusted.breakdown.find((i) => i.category === "labor")!.amount).toBe(labor + 5000);
    expect(adjusted.financial.totalCost).toBe(client.financial.totalCost + 5000);
    expect(adjusted.financial.paybackYears).toBeGreaterThan(client.financial.paybackYears ?? 0);
    expect(adjusted.savings.annual).toBe(raw.savings.annual);
  });

  it("replaces a previous labor adjustment instead of stacking it", () => {
    const raw = runEstimate(baseInputs, CATALOG_FALLBACK);
    const first = applyClientViewMarkup(raw, 5000);
    const second = applyClientViewMarkup(first, 2000);
    const markedLabor = applyClientViewMarkup(raw).breakdown.find((i) => i.category === "labor")!.amount;

    expect(second.breakdown.find((i) => i.category === "labor")!.amount).toBe(markedLabor + 2000);
    expect(second.laborAdjustment).toBe(2000);
  });
});
