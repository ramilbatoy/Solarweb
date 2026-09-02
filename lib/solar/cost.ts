import type { BatteryRef, InverterRef, PanelRef, SystemType } from "@/types";
import type { BosAccessoryRef } from "@/types/bos";
import { CATALOG_FALLBACK } from "@/lib/catalog/fallback";
import { inverterMatchesSystemType } from "@/lib/solar/inverter-types";
import { selectInverterSize, voltageClass } from "@/lib/solar/sizing";
import { inverterAcPhase } from "@/lib/catalog/normalize";
import { CALCULATOR_DEFAULTS, LABOR_LINE_LABEL } from "@/config/constants";

export interface CatalogProducts {
  panels: PanelRef[];
  inverters: InverterRef[];
  batteries: BatteryRef[];
  accessories?: BosAccessoryRef[];
}

export function pickPanel(catalog: CatalogProducts): { panel: PanelRef; unitPrice: number } {
  const panel = catalog.panels[0] ?? CATALOG_FALLBACK.panels[0];
  return { panel, unitPrice: panel.pricePhp };
}

/**
 * Select an inverter and let ITS voltage become the system voltage, so the
 * battery pack can be matched to the same bus. Prefers a single-phase unit
 * that meets the target kW; if none exists, the smallest suitable 3-phase.
 * If the system exceeds the catalog max it returns the largest available
 * and flags it as oversized (needs stacking).
 */
export function pickInverter(
  systemKw: number,
  peakLoadKw: number,
  systemType: SystemType | string,
  catalog: CatalogProducts
): { inverter: InverterRef; targetKw: number; oversized: boolean } {
  const targetKw = selectInverterSize(systemKw, peakLoadKw);
  const typedSystem = systemType as SystemType;

  const pool = catalog.inverters.length ? catalog.inverters : CATALOG_FALLBACK.inverters;
  const byPower = [...pool].sort(
    (a, b) => a.powerKw - b.powerKw || a.pricePhp - b.pricePhp
  );
  const typePool = byPower.filter((i) => inverterMatchesSystemType(i, typedSystem));
  const typeOk = typePool.filter((i) => i.powerKw >= targetKw);
  const typeOk1ph = typeOk.filter((i) => inverterAcPhase(i) === 1);

  if (typeOk1ph.length) {
    return { inverter: typeOk1ph[0], targetKw, oversized: false };
  }

  if (typeOk.length) {
    return { inverter: typeOk[0], targetKw, oversized: false };
  }

  // Prefer a matching architecture (even if undersized) over the wrong system type.
  if (typePool.length) {
    return { inverter: typePool[typePool.length - 1], targetKw, oversized: true };
  }

  const powerOk = byPower.filter((i) => i.powerKw >= targetKw);
  const powerOk1ph = powerOk.filter((i) => inverterAcPhase(i) === 1);
  if (powerOk1ph.length) {
    return { inverter: powerOk1ph[0], targetKw, oversized: false };
  }
  if (powerOk.length) {
    return { inverter: powerOk[0], targetKw, oversized: false };
  }

  const largest = byPower[byPower.length - 1];
  return { inverter: largest, targetKw, oversized: true };
}

export interface BatteryPick {
  battery: BatteryRef;
  units: number;
  totalPrice: number;
  neededUsableKwh: number;
  usableKwh: number;
}

/** A 2-unit pack is preferred over a single large unit up to this cost premium. */
const TWO_UNIT_PREMIUM = 1.75;

/**
 * Suggests the correct battery for the customer's backup needs.
 *
 * Backup energy required = average load (kWh/h) × requested backup hours. Among
 * batteries on the same voltage bus, the model that meets that need at the
 * lowest total price is chosen (fewest overshoot on ties). A specific model
 * and/or unit count can be forced when the client tunes the proposal.
 *
 * When `preferTwoUnits` is set (default), a modular 2-unit solution is favored
 * over a single large battery as long as it is not disproportionately more
 * expensive — two smaller packs add redundancy and easier future expansion.
 */
export function pickBattery(
  backupHours: number,
  dailyKwh: number,
  voltage: number,
  catalog: CatalogProducts,
  batteryUsableDod: number = CALCULATOR_DEFAULTS.batteryUsableDod,
  forced?: { batteryId?: string; units?: number },
  preferTwoUnits: boolean = true
): BatteryPick | null {
  // Explicit opt-out (client removed the battery from the proposal).
  if (forced?.batteryId === "none") return null;
  // No battery unless the customer wants backup, or is explicitly picking one.
  if (backupHours <= 0 && !forced?.batteryId) return null;

  const dodFraction = batteryUsableDod;
  const avgKw = dailyKwh / 24;
  const neededUsableKwh = avgKw * Math.max(backupHours, 0);

  const sizeFor = (b: BatteryRef, unitsOverride?: number): BatteryPick | null => {
    const usablePerUnit = b.capacityKwh * dodFraction;
    if (usablePerUnit <= 0) return null;
    const units =
      unitsOverride && unitsOverride > 0
        ? Math.floor(unitsOverride)
        : forced?.units && forced.units > 0
          ? Math.floor(forced.units)
          : Math.max(1, Math.ceil(neededUsableKwh / usablePerUnit));
    return {
      battery: b,
      units,
      totalPrice: b.pricePhp * units,
      neededUsableKwh,
      usableKwh: units * usablePerUnit,
    };
  };

  // Forced model (client override) — size units to still cover the need.
  if (forced?.batteryId) {
    const model = catalog.batteries.find((b) => b.id === forced.batteryId);
    if (model) return sizeFor(model);
  }

  const cls = voltageClass(voltage);
  const matched = catalog.batteries.filter((b) => voltageClass(b.voltage) === cls);
  const pool = matched.length ? matched : catalog.batteries;
  if (!pool.length) return null;

  const cheaper = (a: BatteryPick, b: BatteryPick): boolean => {
    const overshootA = a.usableKwh - neededUsableKwh;
    const overshootB = b.usableKwh - neededUsableKwh;
    return (
      a.totalPrice < b.totalPrice - 1 ||
      (Math.abs(a.totalPrice - b.totalPrice) <= 1 && overshootA < overshootB)
    );
  };

  // Pass 1: lowest-cost solution that meets the need (any unit count).
  let cheapest: BatteryPick | null = null;
  // Pass 2: lowest-cost solution that meets the need using exactly 2 units.
  let bestTwoUnit: BatteryPick | null = null;

  for (const b of pool) {
    const pick = sizeFor(b);
    if (pick && (!cheapest || cheaper(pick, cheapest))) cheapest = pick;

    if (preferTwoUnits && !forced?.units) {
      const two = sizeFor(b, 2);
      // Only consider 2-unit packs that actually cover the backup need.
      if (two && two.usableKwh >= neededUsableKwh - 1e-6) {
        if (!bestTwoUnit || cheaper(two, bestTwoUnit)) bestTwoUnit = two;
      }
    }
  }

  // Prefer the modular 2-unit pack unless it costs disproportionately more.
  if (
    bestTwoUnit &&
    (!cheapest || bestTwoUnit.totalPrice <= cheapest.totalPrice * TWO_UNIT_PREMIUM)
  ) {
    return bestTwoUnit;
  }
  return cheapest;
}

export interface SystemCostBreakdown {
  panelUnitPrice: number;
  panelTotal: number;
  inverterCost: number;
  batteryCost: number;
  bosCost: number;
  laborCost: number;
  permits: number;
  subtotal: number;
  roofFactor: number;
  totalCost: number;
  items: { category: string; label: string; amount: number }[];
}

export function calculateSystemCost(params: {
  systemKw: number;
  panelCount: number;
  panelWattage: number;
  panelUnitPrice: number;
  inverter: InverterRef;
  batteryCost: number;
  batteryLabel?: string;
  roofFactor: number;
  laborPerKw?: number;
  permitsFees?: number;
  /** Itemized mounting/wiring/protection total (selling price). Replaces the old flat BOS formula. */
  bosCost?: number;
}): SystemCostBreakdown {
  const {
    systemKw,
    panelCount,
    panelWattage,
    panelUnitPrice,
    inverter,
    batteryCost,
    batteryLabel,
    roofFactor,
    laborPerKw = CALCULATOR_DEFAULTS.laborPerKw,
    permitsFees = CALCULATOR_DEFAULTS.permitsFees,
  } = params;

  const panelTotal = panelUnitPrice * panelCount;
  const inverterCost = inverter.pricePhp;
  const bosCost = Math.max(0, params.bosCost ?? 0);
  const permits = permitsFees;
  const laborCost = Math.round(systemKw * laborPerKw) + permits;
  const subtotal = panelTotal + inverterCost + batteryCost + bosCost;

  // Roof complexity scales the whole job. Expose it as its own line so the
  // itemized costs always sum exactly to the total (no hidden multiplier).
  // Permits are included in labor (not a separate proposal line).
  const baseBeforeRoof = subtotal + laborCost;
  const totalCost = baseBeforeRoof * roofFactor;
  const roofAdjustment = totalCost - baseBeforeRoof;
  const roofPct = Math.round((roofFactor - 1) * 100);

  const items = [
    {
      category: "panels",
      label: `${panelCount}× ${panelWattage}W panels`,
      amount: panelTotal,
    },
    {
      category: "inverter",
      label: `${inverter.brand} ${inverter.model}`,
      amount: inverterCost,
    },
    ...(batteryCost > 0 && batteryLabel
      ? [{ category: "battery", label: batteryLabel, amount: batteryCost }]
      : []),
    { category: "bos", label: "Mounting, wiring, protection", amount: bosCost },
    { category: "labor", label: LABOR_LINE_LABEL, amount: laborCost },
    ...(Math.abs(roofAdjustment) >= 1
      ? [
          {
            category: "roof",
            label: `Roof complexity (${roofPct > 0 ? "+" : ""}${roofPct}%)`,
            amount: roofAdjustment,
          },
        ]
      : []),
  ];

  return {
    panelUnitPrice,
    panelTotal,
    inverterCost,
    batteryCost,
    bosCost,
    laborCost,
    permits,
    subtotal,
    roofFactor,
    totalCost,
    items,
  };
}

/** Scale hardware costs down when user budget is lower than ideal system. */
export function applyBudgetCap(
  breakdown: SystemCostBreakdown,
  budgetMax?: number
): { breakdown: SystemCostBreakdown; budgetExceeded: boolean; scaleFactor: number } {
  if (!budgetMax || breakdown.totalCost <= budgetMax) {
    return { breakdown, budgetExceeded: false, scaleFactor: 1 };
  }

  const scaleFactor = budgetMax / breakdown.totalCost;
  const scaledItems = breakdown.items.map((item) => ({
    ...item,
    amount: Math.round(item.amount * scaleFactor),
  }));

  // Absorb the rounding residual into the largest line so the itemized costs
  // still sum exactly to the capped total.
  const residual = budgetMax - scaledItems.reduce((sum, item) => sum + item.amount, 0);
  if (residual !== 0 && scaledItems.length) {
    let largest = 0;
    for (let i = 1; i < scaledItems.length; i++) {
      if (Math.abs(scaledItems[i].amount) > Math.abs(scaledItems[largest].amount)) largest = i;
    }
    scaledItems[largest] = {
      ...scaledItems[largest],
      amount: scaledItems[largest].amount + residual,
    };
  }

  const scaled: SystemCostBreakdown = {
    ...breakdown,
    panelTotal: Math.round(breakdown.panelTotal * scaleFactor),
    inverterCost: Math.round(breakdown.inverterCost * scaleFactor),
    batteryCost: Math.round(breakdown.batteryCost * scaleFactor),
    bosCost: Math.round(breakdown.bosCost * scaleFactor),
    laborCost: Math.round(breakdown.laborCost * scaleFactor),
    permits: Math.round(breakdown.permits * scaleFactor),
    subtotal: Math.round(breakdown.subtotal * scaleFactor),
    totalCost: budgetMax,
    items: scaledItems,
  };

  return { breakdown: scaled, budgetExceeded: true, scaleFactor };
}
