import { describe, it, expect } from "vitest";
import { panelCount, systemSizeKw, billToKwh, selectInverterSize } from "@/lib/solar/sizing";
import {
  resolveOffsetPct,
  resolveSelfConsumptionPct,
  estimatePeakLoadKw,
  buildConsumptionProfile,
  resolveReferenceData,
  isNetMeteringEnabled,
} from "@/lib/solar/consumption";
import { estimateSavings, runFinancialModelFromSavings } from "@/lib/financial/model";
import { runEstimate } from "@/lib/solar/estimate";
import { busVoltage, voltageClass } from "@/lib/solar/sizing";
import { batteryAwareSelfConsumption } from "@/lib/solar/consumption";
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

describe("panelCount", () => {
  it("sizes panels for daily consumption", () => {
    // 15 kWh/day, 550W panel, 4.5 PSH, 0.8 PR → ~7.6 panels
    expect(panelCount({ dailyConsumptionKwh: 15, panelWattage: 550, sunHoursPerDay: 4.5 })).toBe(8);
  });

  it("returns at least 1 panel", () => {
    expect(panelCount({ dailyConsumptionKwh: 1, panelWattage: 550, sunHoursPerDay: 4.5 })).toBe(1);
  });
});

describe("systemSizeKw", () => {
  it("computes kWp from panel count", () => {
    expect(systemSizeKw(10, 550)).toBeCloseTo(5.5);
  });
});

describe("billToKwh", () => {
  it("converts Meralco bill to kWh", () => {
    expect(billToKwh(5500, 13.82)).toBeCloseTo(397.97, 0);
  });
});

describe("selectInverterSize", () => {
  it("sizes above system kW with headroom", () => {
    expect(selectInverterSize(5, 3)).toBeGreaterThanOrEqual(5.5);
  });

  it("accounts for peak load", () => {
    expect(selectInverterSize(3, 6)).toBeGreaterThanOrEqual(6.6);
  });
});

describe("consumption profile", () => {
  it("off-grid targets 110% offset", () => {
    expect(resolveOffsetPct("OFF_GRID")).toBe(1.1);
  });

  it("higher self-consumption with battery", () => {
    expect(resolveSelfConsumptionPct("HYBRID", "overnight")).toBeGreaterThan(
      resolveSelfConsumptionPct("GRID_TIE", "none")
    );
  });

  it("estimates peak load from appliances", () => {
    const peak = estimatePeakLoadKw(15, [
      { name: "AC", watts: 1200, hours: 8 },
    ]);
    expect(peak).toBeGreaterThanOrEqual(1.8);
  });

  it("subtracts the fixed charge before converting bill to kWh", () => {
    const ref = resolveReferenceData(baseInputs);
    const profile = buildConsumptionProfile(baseInputs, ref);
    // (5500 - fixedCharge) / rate, so kWh is below the naive 5500/rate.
    expect(profile.fixedMonthlyCharge).toBeGreaterThan(0);
    expect(profile.monthlyKwh).toBeLessThan(5500 / ref.utilityRate);
    expect(profile.monthlyKwh).toBeCloseTo(
      (5500 - ref.fixedMonthlyCharge) / ref.utilityRate,
      2
    );
  });

  it("resolves city coordinates for PVGIS", () => {
    const ref = resolveReferenceData({ ...baseInputs, cityId: "Cebu City", regionId: "Cebu" });
    expect(ref.lat).toBeCloseTo(10.3157, 2);
    expect(ref.lng).toBeCloseTo(123.8854, 2);
  });

  it("treats omitted or false netMetering as off; off-grid never exports", () => {
    const ref = resolveReferenceData(baseInputs);
    const omitted = { ...baseInputs };
    delete omitted.netMetering;
    expect(isNetMeteringEnabled(omitted)).toBe(false);
    expect(isNetMeteringEnabled({ ...baseInputs, netMetering: false })).toBe(false);
    expect(isNetMeteringEnabled({ ...baseInputs, netMetering: true })).toBe(true);
    expect(isNetMeteringEnabled({ ...baseInputs, netMetering: true, systemType: "OFF_GRID" })).toBe(
      false
    );
    expect(buildConsumptionProfile(omitted, ref).netMetering).toBe(false);
    expect(buildConsumptionProfile({ ...baseInputs, netMetering: false }, ref).netMetering).toBe(
      false
    );
    expect(buildConsumptionProfile(baseInputs, ref).netMetering).toBe(true);
  });
});

describe("estimateSavings", () => {
  it("splits self-consumption and export credits", () => {
    const savings = estimateSavings({
      annualProductionKwh: 7000,
      annualConsumptionKwh: 4800,
      monthlyBill: 5500,
      utilityRate: 13.82,
      exportCredit: 5,
      selfConsumptionPct: 0.6,
      netMetering: true,
    });

    expect(savings.selfConsumed).toBeGreaterThan(0);
    expect(savings.exportCredit).toBeGreaterThan(0);
    expect(savings.annual).toBeCloseTo(savings.selfConsumed + savings.exportCredit, 0);
    expect(savings.billAfter).toBeLessThan(savings.billBefore);
  });

  it("caps self-consumption at annual consumption", () => {
    const savings = estimateSavings({
      annualProductionKwh: 20000,
      annualConsumptionKwh: 4800,
      monthlyBill: 5500,
      utilityRate: 13.82,
      exportCredit: 5,
      selfConsumptionPct: 0.9,
      netMetering: true,
    });
    expect(savings.selfConsumedKwh).toBeLessThanOrEqual(4800);
  });

  it("never offsets the fixed monthly charge", () => {
    const savings = estimateSavings({
      annualProductionKwh: 30000,
      annualConsumptionKwh: 4800,
      monthlyBill: 5500,
      utilityRate: 13.82,
      exportCredit: 5,
      selfConsumptionPct: 0.95,
      netMetering: true,
      fixedMonthlyCharge: 150,
    });
    // Even with massive production, the meter fee remains payable.
    expect(savings.billAfter).toBeGreaterThanOrEqual(150);
  });

  it("zeros export credits when net metering is off", () => {
    const savings = estimateSavings({
      annualProductionKwh: 7000,
      annualConsumptionKwh: 4800,
      monthlyBill: 5500,
      utilityRate: 13.82,
      exportCredit: 5,
      selfConsumptionPct: 0.6,
      netMetering: false,
    });
    expect(savings.exportedKwh).toBe(0);
    expect(savings.exportCredit).toBe(0);
    expect(savings.annual).toBeCloseTo(savings.selfConsumed, 0);
  });
});

describe("runFinancialModelFromSavings", () => {
  it("payback aligns with year-1 savings", () => {
    const result = runFinancialModelFromSavings({
      systemCost: 350000,
      annualSavingsYear1: 70000,
      annualProductionKwh: 7000,
      annualRateEscalation: 0.05,
      analysisYears: 25,
    });
    expect(result.paybackYears).toBeCloseTo(5, 0);
    expect(result.monthlySavings).toBeCloseTo(70000 / 12, 0);
  });
});

describe("runEstimate integration", () => {
  it("returns consistent savings and financial payback", () => {
    const result = runEstimate(baseInputs);
    expect(result.systemSizeKw).toBeGreaterThan(0);
    expect(result.panelCount).toBeGreaterThan(0);
    expect(result.savings.monthly).toBeGreaterThan(0);
    expect(result.financial.annualSavingsYear1).toBeCloseTo(result.savings.annual, 0);
    expect(result.financial.paybackYears).toBeGreaterThan(0);
  });

  it("off-grid includes battery", () => {
    const result = runEstimate({ ...baseInputs, systemType: "OFF_GRID" });
    expect(result.recommendedBattery).not.toBeNull();
  });

  it("omits export credits when netMetering is omitted or false", () => {
    const omitted = { ...baseInputs };
    delete omitted.netMetering;
    const off = runEstimate({ ...baseInputs, netMetering: false });
    const on = runEstimate(baseInputs);
    expect(runEstimate(omitted).savings.exportCredit).toBe(0);
    expect(off.savings.exportCredit).toBe(0);
    expect(on.savings.exportCredit).toBeGreaterThan(0);
  });

  it("grid-tie without battery has no battery cost", () => {
    const result = runEstimate({
      ...baseInputs,
      systemType: "GRID_TIE",
      batteryPreference: "none",
    });
    expect(result.recommendedBattery).toBeNull();
  });

  it("matches battery voltage to the recommended inverter (via nominal class)", () => {
    const result = runEstimate(baseInputs);
    expect(result.recommendedBattery).not.toBeNull();
    // Displayed system voltage is the LiFePO4 bus voltage (48V nominal → 51.2V).
    expect(result.systemVoltage).toBe(busVoltage(result.recommendedInverter.voltage));
    expect(voltageClass(result.recommendedBattery!.voltage)).toBe(
      voltageClass(result.recommendedInverter.voltage)
    );
  });

  it("defaults the system voltage to 51.2V for a residential 48V-class system", () => {
    const result = runEstimate(baseInputs);
    expect(result.recommendedInverter.voltage).toBe(48);
    expect(result.systemVoltage).toBe(51.2);
  });

  it("sizes system with the selected panel's real wattage", () => {
    const result = runEstimate(baseInputs);
    const kwFromPanel = (result.panelCount * result.recommendedPanel.wattage) / 1000;
    expect(result.systemSizeKw).toBeCloseTo(kwFromPanel, 3);
  });

  it("uses a production override (e.g. PVGIS) when provided", () => {
    const monthly = Array.from({ length: 12 }, () => 600);
    const result = runEstimate(baseInputs, undefined, {
      productionOverride: { annualKwh: 7200, monthlyKwh: monthly, source: "pvgis" },
    });
    expect(result.production.annualKwh).toBe(7200);
    expect(result.production.monthlyKwh).toEqual(monthly);
    expect(result.productionSource).toBe("pvgis");
  });

  it("honors a manual panel-count override", () => {
    const auto = runEstimate(baseInputs);
    const forced = runEstimate(baseInputs, undefined, {
      overrides: { panelCount: auto.panelCount + 4 },
    });
    expect(forced.panelCount).toBe(auto.panelCount + 4);
    expect(forced.systemSizeKw).toBeGreaterThan(auto.systemSizeKw);
    // More panels → more production and more savings (within consumption).
    expect(forced.production.annualKwh).toBeGreaterThan(auto.production.annualKwh);
  });

  it("honors a manual inverter override and matches battery voltage to it", () => {
    const forced = runEstimate(baseInputs, CATALOG_FALLBACK, {
      overrides: { inverterId: "inv-deye-8kw-48v" },
    });
    expect(forced.recommendedInverter.id).toBe("inv-deye-8kw-48v");
    expect(forced.systemVoltage).toBe(51.2);
    expect(voltageClass(forced.recommendedBattery!.voltage)).toBe(48);
  });

  it("raises self-consumption (and thus savings) as battery capacity grows", () => {
    const common = {
      systemType: "HYBRID" as const,
      dailyProductionKwh: 30,
      dailyConsumptionKwh: 30,
      baseDaytimePct: 0.5,
    };
    const none = batteryAwareSelfConsumption({ ...common, batteryUsableKwh: 0 });
    const some = batteryAwareSelfConsumption({ ...common, batteryUsableKwh: 8 });
    const more = batteryAwareSelfConsumption({ ...common, batteryUsableKwh: 15 });
    expect(none).toBeCloseTo(0.5, 2);
    expect(some).toBeGreaterThan(none);
    expect(more).toBeGreaterThanOrEqual(some);
    expect(more).toBeLessThanOrEqual(0.97);
  });

  it("lets the client swap the battery model and recomputes cost", () => {
    const auto = runEstimate(baseInputs, CATALOG_FALLBACK);
    const alt = CATALOG_FALLBACK.batteries.find(
      (b) => b.id !== auto.recommendedBattery?.id && b.voltage === 48
    );
    expect(alt).toBeDefined();
    const forced = runEstimate(baseInputs, CATALOG_FALLBACK, {
      overrides: { batteryId: alt!.id },
    });
    expect(forced.recommendedBattery?.id).toBe(alt!.id);
  });

  it("cost breakdown line items sum to the total investment", () => {
    // Non-flat roof (METAL 0.95) previously broke this due to a hidden multiplier.
    const result = runEstimate(baseInputs, CATALOG_FALLBACK);
    const itemsSum = result.breakdown.reduce((s, i) => s + i.amount, 0);
    expect(itemsSum).toBeCloseTo(result.financial.totalCost, 2);
  });

  it("installation labor includes permits and uses the combined label", () => {
    const result = runEstimate(baseInputs, CATALOG_FALLBACK);
    const labor = result.breakdown.find((i) => i.category === "labor")!;
    const laborPerKw = result.constants?.laborPerKw ?? 10_000;
    const permits = result.constants?.permitsFees ?? 15_000;
    expect(labor.label).toBe("Installation labor / transportation");
    expect(labor.amount).toBe(Math.round(result.systemSizeKw * laborPerKw) + permits);
    expect(result.breakdown.find((i) => i.category === "permits")).toBeUndefined();
  });

  it("exposes roof complexity as an explicit line item for non-flat roofs", () => {
    const result = runEstimate(baseInputs, CATALOG_FALLBACK);
    const roof = result.breakdown.find((i) => i.category === "roof");
    expect(roof).toBeDefined();
    expect(roof!.amount).toBeLessThan(0); // METAL is a 5% discount

    const flat = runEstimate({ ...baseInputs, roofType: "FLAT" }, CATALOG_FALLBACK);
    expect(flat.breakdown.find((i) => i.category === "roof")).toBeUndefined();
  });

  it("embeds recompute context (constants, exportCredit) in the result", () => {
    const result = runEstimate(baseInputs);
    expect(result.constants).toBeDefined();
    expect(typeof result.constants?.performanceRatio).toBe("number");
    expect(typeof result.exportCredit).toBe("number");
    expect(typeof result.fixedMonthlyCharge).toBe("number");
  });

  it("flags oversized arrays that exceed the largest inverter", () => {
    const result = runEstimate({
      ...baseInputs,
      inputMode: "kwh",
      monthlyKwh: 6000,
      monthlyBill: undefined,
      systemType: "GRID_TIE",
      batteryPreference: "none",
    });
    const stackRec = result.recommendations.find((r) => r.id === "stack-inverters");
    expect(stackRec).toBeDefined();
  });
});
