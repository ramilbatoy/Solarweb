import { describe, expect, it } from "vitest";
import {
  computeConnectedPeakWatts,
  computeLoadSummary,
  recommendFromAppliances,
  toApplianceInputs,
  clampHours,
  clampQuantity,
  type SelectedAppliance,
} from "@/lib/solar/appliance-calculator";

function sel(
  partial: Partial<SelectedAppliance> & Pick<SelectedAppliance, "id" | "name" | "watts">
): SelectedAppliance {
  return {
    hours: 8,
    quantity: 1,
    ...partial,
  };
}

describe("appliance calculator — load", () => {
  it("computes connected peak as sum of watts × quantity", () => {
    const items = [
      sel({ id: "a", name: "Fan", watts: 60, quantity: 2 }),
      sel({ id: "b", name: "TV", watts: 120, quantity: 1 }),
    ];
    expect(computeConnectedPeakWatts(items)).toBe(240);
  });

  it("computes daily kWh from watts × qty × hours", () => {
    const items = [sel({ id: "f", name: "Fan", watts: 60, quantity: 2, hours: 10 })];
    const load = computeLoadSummary(items, "balanced");
    // 60 × 2 × 10 / 1000 = 1.2 kWh
    expect(load.dailyKwh).toBeCloseTo(1.2, 2);
    expect(load.peakLoadWatts).toBe(120);
  });

  it("returns zero state when nothing selected", () => {
    const load = computeLoadSummary([], "balanced");
    expect(load.totalUnits).toBe(0);
    expect(load.dailyKwh).toBe(0);
    expect(recommendFromAppliances([])).toBeNull();
  });

  it("clamps invalid hours and quantity", () => {
    expect(clampHours(30)).toBe(24);
    expect(clampHours(-1)).toBe(0);
    expect(clampQuantity(99)).toBe(20);
  });

  it("expands quantity into flat appliance rows", () => {
    const rows = toApplianceInputs([sel({ id: "x", name: "Bulb", watts: 10, quantity: 3, hours: 6 })]);
    expect(rows).toHaveLength(3);
    expect(rows.every((r) => r.watts === 10)).toBe(true);
  });
});

describe("appliance calculator — recommendations", () => {
  const smallHome: SelectedAppliance[] = [
    sel({ id: "fridge", name: "Refrigerator", watts: 150, hours: 24, quantity: 1 }),
    sel({ id: "tv", name: "TV", watts: 120, hours: 5, quantity: 1 }),
    sel({ id: "fan", name: "Fan", watts: 60, hours: 10, quantity: 2 }),
    sel({ id: "led", name: "LED", watts: 10, hours: 6, quantity: 5 }),
    sel({ id: "router", name: "Router", watts: 15, hours: 24, quantity: 1 }),
  ];

  it("recommends inverter, panels, and battery for small household", () => {
    const rec = recommendFromAppliances(smallHome, { usageProfile: "balanced" });
    expect(rec).not.toBeNull();
    expect(rec!.inverter.powerKw).toBeGreaterThan(0);
    expect(rec!.panelCount).toBeGreaterThan(0);
    expect(rec!.systemKw).toBeGreaterThan(0);
    expect(rec!.battery).not.toBeNull();
  });

  it("increases inverter target for air-conditioned home", () => {
    const acHome: SelectedAppliance[] = [
      sel({ id: "ac1", name: "AC 1HP", watts: 750, hours: 8, quantity: 2 }),
      sel({ id: "ac2", name: "AC 1.5HP", watts: 1100, hours: 6, quantity: 1 }),
      sel({ id: "fridge", name: "Fridge", watts: 150, hours: 24, quantity: 1 }),
      sel({ id: "pump", name: "Pump", watts: 750, hours: 2, quantity: 1 }),
    ];
    const small = recommendFromAppliances(smallHome)!;
    const large = recommendFromAppliances(acHome)!;
    expect(large.load.peakLoadWatts).toBeGreaterThan(small.load.peakLoadWatts);
    expect(large.inverter.powerKw).toBeGreaterThanOrEqual(small.inverter.powerKw);
    expect(large.systemKw).toBeGreaterThan(small.systemKw);
  });

  it("night user gets larger battery than day user for same load", () => {
    const acHome: SelectedAppliance[] = [
      sel({ id: "ac", name: "AC 2HP", watts: 1500, hours: 8, quantity: 2 }),
      sel({ id: "fridge", name: "Fridge", watts: 150, hours: 24, quantity: 1 }),
    ];
    const day = recommendFromAppliances(acHome, { usageProfile: "day" })!;
    const night = recommendFromAppliances(acHome, { usageProfile: "night" })!;
    expect(night.assumptions.backupHours).toBeGreaterThan(day.assumptions.backupHours);
    expect(night.load.nightKwh).toBeGreaterThan(day.load.nightKwh);
    expect(night.battery!.usableKwh).toBeGreaterThanOrEqual(day.battery!.usableKwh);
  });

  it("includes custom appliance in totals", () => {
    const withCustom = [
      ...smallHome,
      sel({ id: "custom-1", name: "Pool pump", watts: 1200, hours: 4, quantity: 1, isCustom: true }),
    ];
    const base = recommendFromAppliances(smallHome)!;
    const custom = recommendFromAppliances(withCustom)!;
    expect(custom.load.dailyKwh).toBeGreaterThan(base.load.dailyKwh);
    expect(custom.load.peakLoadWatts).toBeGreaterThan(base.load.peakLoadWatts);
  });

  it("estimates savings when monthly bill provided", () => {
    const rec = recommendFromAppliances(smallHome, { monthlyBill: 8000 });
    expect(rec!.savings).not.toBeNull();
    expect(rec!.savings!.monthly).toBeGreaterThan(0);
  });
});
