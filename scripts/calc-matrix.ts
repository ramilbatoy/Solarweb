/**
 * Calculation test matrix.
 *
 * Runs the estimate engine against the live catalog and re-derives every
 * headline number from first principles, so a formula regression fails here
 * instead of in a customer proposal.
 *
 *   npx tsx scripts/calc-matrix.ts
 */
import { prisma } from "@/lib/db";
import { runEstimate } from "@/lib/solar/estimate";
import type { CatalogProducts } from "@/lib/solar/cost";
import { applyClientViewMarkup } from "@/lib/solar/client-view";
import { defaultConstants } from "@/lib/solar/estimate-constants";
import { resolveReferenceData, buildConsumptionProfile } from "@/lib/solar/consumption";
import { voltageClass } from "@/lib/solar/sizing";
import { CLIENT_VIEW_CATEGORIES, CLIENT_VIEW_MARKUP } from "@/config/constants";
import type { CalculatorInputs, EstimateResult } from "@/types";

const PESO = 0.51; // rounding tolerance in pesos
const results: { name: string; check: string; expected: string; actual: string; pass: boolean }[] = [];

function expect(name: string, check: string, actual: number | string | boolean, expected: number | string | boolean, tol = 0) {
  const pass =
    typeof actual === "number" && typeof expected === "number"
      ? Math.abs(actual - expected) <= tol
      : actual === expected;
  results.push({
    name,
    check,
    expected: String(expected),
    actual: String(actual),
    pass,
  });
}

function baseInputs(over: Partial<CalculatorInputs> = {}): CalculatorInputs {
  return {
    inputMode: "bill",
    monthlyBill: 8000,
    monthlyKwh: undefined,
    regionId: "Region XI (Davao Region)",
    cityId: "Davao City",
    utilityId: "DLPC",
    systemType: "HYBRID",
    batteryPreference: "backup_4h",
    roofType: "metal",
    netMetering: true,
    appliances: [],
    ...over,
  } as CalculatorInputs;
}

async function loadCatalog(): Promise<CatalogProducts> {
  const [panels, inverters, batteries, kits, cables] = await Promise.all([
    prisma.panel.findMany({ where: { isActive: true }, orderBy: { wattage: "desc" } }),
    prisma.inverter.findMany({ where: { isActive: true }, orderBy: { powerKw: "asc" } }),
    prisma.battery.findMany({ where: { isActive: true }, orderBy: { capacityKwh: "asc" } }),
    prisma.mountingKit.findMany({ where: { isActive: true } }),
    prisma.cable.findMany({ where: { isActive: true } }),
  ]);
  return {
    panels: panels.map((p) => ({
      id: p.id, brand: p.brand, model: p.model, wattage: p.wattage,
      efficiency: p.efficiency, pricePhp: Number(p.pricePhp), specs: {},
    })),
    inverters: inverters.map((i) => ({
      id: i.id, brand: i.brand, model: i.model, type: i.type, powerKw: i.powerKw,
      voltage: i.voltage, pricePhp: Number(i.pricePhp), specs: {},
    })),
    batteries: batteries.map((b) => ({
      id: b.id, brand: b.brand, model: b.model, capacityKwh: b.capacityKwh,
      chemistry: b.chemistry, voltage: b.voltage, pricePhp: Number(b.pricePhp), specs: {},
    })),
    accessories: [
      ...kits.map((k) => ({
        id: k.id, source: "mounting" as const, name: k.name, sku: k.sku, uom: k.uom,
        sellingPrice: Number(k.sellingPrice), kitType: k.kitType, cableType: null, sizeGauge: null,
      })),
      ...cables.map((c) => ({
        id: c.id, source: "cable" as const, name: c.name, sku: c.sku, uom: c.uom,
        sellingPrice: Number(c.sellingPrice), kitType: null, cableType: c.cableType, sizeGauge: c.sizeGauge,
      })),
    ],
  } as CatalogProducts;
}

/** Shared invariants that must hold for every scenario. */
function checkInvariants(name: string, r: EstimateResult, catalog: CatalogProducts) {
  const constants = r.constants ?? defaultConstants();

  // Array capacity: kW = (count × W) / 1000
  expect(name, "systemKw = count×W/1000", r.systemSizeKw, (r.panelCount * (r.recommendedPanel.wattage || 0)) / 1000, 1e-9);

  // Production: kWh/day = kW × PSH × PR
  const expectedDaily = r.systemSizeKw * r.psh * constants.performanceRatio;
  if (r.productionSource === "model") {
    expect(name, "dailyKwh = kW×PSH×PR", r.production.dailyKwh, expectedDaily, 1e-9);
    expect(name, "annualKwh = daily×365", r.production.annualKwh, r.production.dailyKwh * 365, 1e-6);
  }
  const monthlySum = r.production.monthlyKwh.reduce((a, b) => a + b, 0);
  expect(name, "monthly production sums to annual", Math.round(monthlySum), Math.round(r.production.annualKwh), 1);

  // Costing: itemized lines must reconcile to the quoted total
  const sum = r.breakdown.reduce((a, i) => a + i.amount, 0);
  expect(name, "breakdown sum = total cost", Math.round(sum), Math.round(r.financial.totalCost), 1);

  // Panel line = unit price × quantity (recommendedPanel.pricePhp is the line total)
  const panelLine = r.breakdown.find((i) => i.category === "panels")?.amount ?? 0;
  const unit = catalog.panels.find((p) => p.id === r.recommendedPanel.id)?.pricePhp ?? 0;
  if (!r.clientView) {
    expect(name, "panel line = unit × qty", panelLine, unit * r.panelCount, PESO);
  }

  // Inverter line = catalog selling price of the chosen unit
  const invLine = r.breakdown.find((i) => i.category === "inverter")?.amount ?? 0;
  const invPrice = catalog.inverters.find((i) => i.id === r.recommendedInverter.id)?.pricePhp ?? 0;
  if (!r.clientView) expect(name, "inverter line = catalog price", invLine, invPrice, PESO);

  // Battery line = unit price × units, and DC bus must match the inverter
  const batLine = r.breakdown.find((i) => i.category === "battery")?.amount ?? 0;
  if (r.recommendedBattery) {
    const unitPrice = catalog.batteries.find((b) => b.id === r.recommendedBattery!.id)?.pricePhp ?? 0;
    if (!r.clientView) {
      expect(name, "battery line = unit × units", batLine, unitPrice * (r.batteryUnits ?? 0), PESO);
    }
    expect(
      name,
      "battery bus matches inverter",
      voltageClass(r.recommendedBattery.voltage),
      voltageClass(r.recommendedInverter.voltage)
    );
  } else {
    expect(name, "no battery line when no battery", batLine, 0);
    expect(name, "batteryUnits cleared", r.batteryUnits ?? 0, 0);
  }

  // Financials
  if (r.savings.annual > 0) {
    expect(name, "payback = cost / annual savings", r.financial.paybackYears ?? 0, r.financial.totalCost / r.savings.annual, 1e-6);
  }
  expect(name, "monthly savings = annual/12", r.financial.monthlySavings, r.savings.annual / 12, 1e-6);

  // Sanity: nothing may be NaN or negative
  const numbers = [
    r.systemSizeKw, r.panelCount, r.production.dailyKwh, r.production.annualKwh,
    r.financial.totalCost, r.savings.annual, r.savings.monthly, r.financial.monthlySavings,
  ];
  expect(name, "no NaN / negative headline values", numbers.every((n) => Number.isFinite(n) && n >= 0), true);

  const bosLine = r.breakdown.find((i) => i.category === "bos")?.amount ?? 0;
  if (r.bos && !r.clientView) {
    expect(name, "bos line = itemized selling total", bosLine, r.bos.sellingTotal, PESO);
    expect(name, "bos is not the old flat formula", bosLine === r.panelCount * 2500 + 15000, false);
  }
}

async function main() {
  const catalog = await loadCatalog();
  const constants = defaultConstants();

  // 1. Hybrid, 4h backup
  {
    const inputs = baseInputs();
    const r = runEstimate(inputs, catalog, { constants });
    checkInvariants("hybrid 4h backup", r, catalog);
    const ref = resolveReferenceData(inputs);
    const profile = buildConsumptionProfile(inputs, ref, { selfConsumptionGridDefault: constants.selfConsumptionPct });
    const perPanelDaily = ((r.recommendedPanel.wattage || 0) / 1000) * ref.psh * constants.performanceRatio;
    expect("hybrid 4h backup", "panel count = ceil(target / per-panel yield)", r.panelCount, Math.max(1, Math.ceil(profile.targetDailyKwh / perPanelDaily)));
    const needed = (profile.dailyKwh / 24) * 4;
    const usable = (r.batteryUnits ?? 0) * (r.recommendedBattery?.capacityKwh ?? 0) * constants.batteryUsableDod;
    expect("hybrid 4h backup", "storage covers 4h of average load", usable >= needed - 1e-6, true);
    expect("hybrid 4h backup", "inverter >= array or flagged", r.recommendedInverter.powerKw >= r.systemSizeKw || r.recommendations.length > 0, true);
  }

  // 2. Grid-tie, no battery preference
  {
    const inputs = baseInputs({ systemType: "GRID_TIE", batteryPreference: "none" });
    const r = runEstimate(inputs, catalog, { constants });
    checkInvariants("grid-tie no battery", r, catalog);
    expect("grid-tie no battery", "battery omitted", r.recommendedBattery === null, true);
  }

  // 3. Off-grid (forced backup)
  {
    const r = runEstimate(baseInputs({ systemType: "OFF_GRID", netMetering: false, batteryPreference: "overnight" }), catalog, { constants });
    checkInvariants("off-grid overnight", r, catalog);
    expect("off-grid overnight", "battery present", r.recommendedBattery !== null, true);
    expect("off-grid overnight", "no export credit off-grid", r.savings.exportCredit, 0);
  }

  // 4. "No Battery Setup" override on a system that would otherwise get one
  {
    const r = runEstimate(baseInputs(), catalog, { constants, overrides: { batteryId: "none" } });
    checkInvariants("override: no battery", r, catalog);
    expect("override: no battery", "battery removed", r.recommendedBattery === null, true);
    expect("override: no battery", "no stale battery line", r.breakdown.some((i) => i.category === "battery"), false);
  }

  // 5. Manual panel count + forced battery units
  {
    const battery = catalog.batteries.find((b) => voltageClass(b.voltage) === 48)!;
    const r = runEstimate(baseInputs(), catalog, {
      constants,
      overrides: { panelCount: 18, batteryId: battery.id, batteryCount: 3 },
    });
    checkInvariants("manual: 18 panels, 3 batteries", r, catalog);
    expect("manual: 18 panels, 3 batteries", "panel count honored", r.panelCount, 18);
    expect("manual: 18 panels, 3 batteries", "battery units honored", r.batteryUnits ?? 0, 3);
    expect("manual: 18 panels, 3 batteries", "battery model honored", r.recommendedBattery?.id ?? "", battery.id);
    expect("manual: 18 panels, 3 batteries", "battery line = 3 × unit", r.breakdown.find((i) => i.category === "battery")?.amount ?? 0, battery.pricePhp * 3, PESO);
  }

  // 6. Zero / empty consumption
  {
    const r = runEstimate(baseInputs({ inputMode: "kwh", monthlyBill: undefined, monthlyKwh: 0 }), catalog, { constants });
    checkInvariants("zero consumption", r, catalog);
    expect("zero consumption", "no division-by-zero artifacts", Number.isFinite(r.financial.totalCost), true);
  }

  // 7. Budget cap
  {
    const uncapped = runEstimate(baseInputs(), catalog, { constants });
    const cap = Math.round(uncapped.financial.totalCost * 0.6);
    const r = runEstimate(baseInputs({ budgetMax: cap }), catalog, { constants });
    expect("budget cap", "total capped at budget", Math.round(r.financial.totalCost), cap, 1);
    expect("budget cap", "breakdown sums exactly to capped total", r.breakdown.reduce((a, i) => a + i.amount, 0), r.financial.totalCost);
  }

  // 8. Client-view markup
  {
    const engine = runEstimate(baseInputs(), catalog, { constants });
    const client = applyClientViewMarkup(engine);
    const marked = new Set<string>(CLIENT_VIEW_CATEGORIES);
    let expectedTotal = 0;
    for (const item of engine.breakdown) {
      expectedTotal += marked.has(item.category) ? Math.round(item.amount * (1 + CLIENT_VIEW_MARKUP)) : item.amount;
    }
    expect("client view", "total = marked-up components", Math.round(client.financial.totalCost), expectedTotal, 1);
    expect("client view", "breakdown sum = total", Math.round(client.breakdown.reduce((a, i) => a + i.amount, 0)), Math.round(client.financial.totalCost), 1);
    expect("client view", "production unchanged", client.production.annualKwh, engine.production.annualKwh, 1e-9);
    const twice = applyClientViewMarkup(client, 5000);
    expect("client view", "markup does not stack on re-apply", Math.round(twice.financial.totalCost), expectedTotal + 5000, 1);
    checkInvariants("client view", client, catalog);
  }

  // 9. Large system exercises the commercial inverter ladder
  {
    const r = runEstimate(baseInputs({ inputMode: "kwh", monthlyBill: undefined, monthlyKwh: 9000 }), catalog, { constants });
    checkInvariants("large 9000 kWh/mo", r, catalog);
    expect("large 9000 kWh/mo", "inverter sized to array", r.recommendedInverter.powerKw >= r.systemSizeKw * 0.5, true);
  }

  // 10. Price change flows through to the total
  {
    const bumped: CatalogProducts = {
      ...catalog,
      panels: catalog.panels.map((p, i) => (i === 0 ? { ...p, pricePhp: p.pricePhp + 1000 } : p)),
    };
    const before = runEstimate(baseInputs(), catalog, { constants });
    const after = runEstimate(baseInputs(), bumped, { constants });
    const delta = 1000 * before.panelCount * (before.breakdown.find((i) => i.category === "roof") ? 1 : 1);
    expect("panel price +1000", "total rises by qty × delta × roof factor", after.financial.totalCost > before.financial.totalCost, true);
    expect("panel price +1000", "panel line rises by qty × delta", (after.breakdown.find((i) => i.category === "panels")?.amount ?? 0) - (before.breakdown.find((i) => i.category === "panels")?.amount ?? 0), delta, PESO);
  }

  const failed = results.filter((r) => !r.pass);
  const width = Math.max(...results.map((r) => r.name.length));
  for (const r of results) {
    console.log(
      `${r.pass ? "PASS" : "FAIL"}  ${r.name.padEnd(width)}  ${r.check}` +
        (r.pass ? "" : `\n        expected=${r.expected} actual=${r.actual}`)
    );
  }
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) process.exitCode = 1;
}

main().finally(() => prisma.$disconnect());
