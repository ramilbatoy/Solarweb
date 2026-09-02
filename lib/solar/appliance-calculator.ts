import type { ApplianceInput, BatteryPreference, InverterRef, PanelRef } from "@/types";
import { CALCULATOR_DEFAULTS } from "@/config/constants";
import { USAGE_PROFILES, type UsageProfileId } from "@/data/appliances";
import { CATALOG_FALLBACK } from "@/lib/catalog/fallback";
import { loadFromAppliances } from "@/lib/solar/appliances";
import { pickBattery, pickInverter, pickPanel, type CatalogProducts } from "@/lib/solar/cost";
import { estimatePeakLoadKw } from "@/lib/solar/consumption";
import { estimateSavings } from "@/lib/financial/model";
import {
  panelCount,
  productionEstimate,
  resolveSystemVoltage,
  selectInverterSize,
  systemSizeKw,
} from "@/lib/solar/sizing";
import { UTILITY_SEED } from "@/config/utilities";

/** Inverter headroom applied when sizing from peak connected load. */
export const INVERTER_HEADROOM = 1.1;

export const MAX_APPLIANCE_QUANTITY = 20;
export const MAX_CUSTOM_WATTS = 50_000;
export const MAX_HOURS_PER_DAY = 24;

export interface SelectedAppliance {
  id: string;
  name: string;
  watts: number;
  hours: number;
  quantity: number;
  isCustom?: boolean;
}

export interface ApplianceLoadSummary {
  peakLoadWatts: number;
  peakLoadKw: number;
  /** Peak for inverter sizing — includes surge heuristic from estimate engine. */
  inverterSizingPeakKw: number;
  dailyKwh: number;
  dayKwh: number;
  nightKwh: number;
  applianceTypeCount: number;
  totalUnits: number;
}

export interface CalculationAssumptions {
  peakSunHours: number;
  performanceRatio: number;
  inverterHeadroom: number;
  batteryUsableDod: number;
  utilityRate: number;
  usageProfile: UsageProfileId;
  backupHours: number;
  nightFraction: number;
  surgeFactor: number;
}

export interface ApplianceRecommendation {
  load: ApplianceLoadSummary;
  assumptions: CalculationAssumptions;
  inverterTargetKw: number;
  inverter: InverterRef;
  panel: PanelRef;
  panelCount: number;
  systemKw: number;
  dailyProductionKwh: number;
  battery: {
    brand: string;
    model: string;
    units: number;
    totalRatedKwh: number;
    usableKwh: number;
  } | null;
  savings: {
    monthly: number;
    annual: number;
    billBefore: number;
    billAfter: number;
  } | null;
}

export interface RecommendOptions {
  usageProfile?: UsageProfileId;
  peakSunHours?: number;
  performanceRatio?: number;
  monthlyBill?: number;
  utilityId?: string;
  catalog?: CatalogProducts;
}

export function clampHours(hours: number): number {
  if (!Number.isFinite(hours)) return 0;
  return Math.min(MAX_HOURS_PER_DAY, Math.max(0, hours));
}

export function clampQuantity(qty: number): number {
  if (!Number.isFinite(qty)) return 0;
  return Math.min(MAX_APPLIANCE_QUANTITY, Math.max(0, Math.floor(qty)));
}

export function clampWatts(watts: number): number {
  if (!Number.isFinite(watts)) return 0;
  return Math.min(MAX_CUSTOM_WATTS, Math.max(0, watts));
}

/** Expand quantity into flat ApplianceInput rows for the estimate engine. */
export function toApplianceInputs(selected: SelectedAppliance[]): ApplianceInput[] {
  const rows: ApplianceInput[] = [];
  for (const item of selected) {
    const qty = clampQuantity(item.quantity);
    const watts = clampWatts(item.watts);
    const hours = clampHours(item.hours);
    if (qty <= 0 || watts <= 0) continue;
    for (let i = 0; i < qty; i++) {
      rows.push({ name: item.name, watts, hours });
    }
  }
  return rows;
}

/** Sum of rated wattage × quantity — potential simultaneous connected load. */
export function computeConnectedPeakWatts(selected: SelectedAppliance[]): number {
  return selected.reduce((sum, item) => {
    const qty = clampQuantity(item.quantity);
    const watts = clampWatts(item.watts);
    return sum + watts * qty;
  }, 0);
}

export function computeLoadSummary(
  selected: SelectedAppliance[],
  usageProfile: UsageProfileId = "balanced"
): ApplianceLoadSummary {
  const profile = USAGE_PROFILES[usageProfile];
  const active = selected.filter((s) => clampQuantity(s.quantity) > 0 && clampWatts(s.watts) > 0);

  const peakLoadWatts = computeConnectedPeakWatts(active);
  const applianceInputs = toApplianceInputs(active);
  const dailyKwh = loadFromAppliances(applianceInputs);
  const inverterSizingPeakKw = estimatePeakLoadKw(dailyKwh, applianceInputs);

  const nightKwh = dailyKwh * profile.nightFraction;
  const dayKwh = dailyKwh - nightKwh;

  return {
    peakLoadWatts,
    peakLoadKw: peakLoadWatts / 1000,
    inverterSizingPeakKw,
    dailyKwh,
    dayKwh,
    nightKwh,
    applianceTypeCount: active.length,
    totalUnits: active.reduce((n, s) => n + clampQuantity(s.quantity), 0),
  };
}

export function recommendFromAppliances(
  selected: SelectedAppliance[],
  options: RecommendOptions = {}
): ApplianceRecommendation | null {
  const usageProfile = options.usageProfile ?? "balanced";
  const profile = USAGE_PROFILES[usageProfile];
  const load = computeLoadSummary(selected, usageProfile);

  if (load.totalUnits === 0 || load.dailyKwh <= 0) return null;

  const catalog = options.catalog ?? CATALOG_FALLBACK;
  const psh = options.peakSunHours ?? CALCULATOR_DEFAULTS.peakSunHoursDefault;
  const pr = options.performanceRatio ?? CALCULATOR_DEFAULTS.performanceRatio;
  const utility = UTILITY_SEED.find((u) => u.shortCode === (options.utilityId ?? "MERALCO")) ?? UTILITY_SEED[0];

  const { panel } = pickPanel(catalog);
  const count = panelCount({
    dailyConsumptionKwh: load.dailyKwh,
    panelWattage: panel.wattage,
    sunHoursPerDay: psh,
    performanceRatio: pr,
  });
  const systemKw = systemSizeKw(count, panel.wattage);

  const inverterTargetKw = selectInverterSize(systemKw, load.inverterSizingPeakKw);
  const { inverter } = pickInverter(systemKw, load.inverterSizingPeakKw, "HYBRID", catalog);

  const voltage = resolveSystemVoltage(systemKw);
  const batteryPick = pickBattery(
    profile.backupHours,
    load.dailyKwh,
    voltage,
    catalog,
    CALCULATOR_DEFAULTS.batteryUsableDod
  );

  const production = productionEstimate({ systemSizeKw: systemKw, sunHoursPerDay: psh, performanceRatio: pr });

  let savings: ApplianceRecommendation["savings"] = null;
  if (options.monthlyBill != null && options.monthlyBill > 0) {
    const fixedCharge = utility.fixedMonthlyCharge ?? 0;
    const monthlyKwh = load.dailyKwh * 30;
    const selfConsumptionPct = Math.min(0.97, load.dayKwh / Math.max(load.dailyKwh, 0.001));

    const est = estimateSavings({
      annualProductionKwh: production.annualKwh,
      annualConsumptionKwh: monthlyKwh * 12,
      monthlyBill: options.monthlyBill,
      utilityRate: utility.ratePerKwh,
      exportCredit: utility.exportCredit,
      selfConsumptionPct,
      netMetering: false,
      fixedMonthlyCharge: fixedCharge,
    });
    savings = {
      monthly: est.monthly,
      annual: est.annual,
      billBefore: est.billBefore,
      billAfter: est.billAfter,
    };
  }

  return {
    load,
    assumptions: {
      peakSunHours: psh,
      performanceRatio: pr,
      inverterHeadroom: INVERTER_HEADROOM,
      batteryUsableDod: CALCULATOR_DEFAULTS.batteryUsableDod,
      utilityRate: utility.ratePerKwh,
      usageProfile,
      backupHours: profile.backupHours,
      nightFraction: profile.nightFraction,
      surgeFactor: 1.5,
    },
    inverterTargetKw: inverterTargetKw,
    inverter,
    panel,
    panelCount: count,
    systemKw,
    dailyProductionKwh: production.dailyKwh,
    battery: batteryPick
      ? {
          brand: batteryPick.battery.brand,
          model: batteryPick.battery.model,
          units: batteryPick.units,
          totalRatedKwh: batteryPick.units * batteryPick.battery.capacityKwh,
          usableKwh: batteryPick.usableKwh,
        }
      : null,
    savings,
  };
}

/** Map usage profile to wizard battery preference for full proposal flow. */
export function usageProfileToBatteryPreference(profile: UsageProfileId): BatteryPreference {
  const hours = USAGE_PROFILES[profile].backupHours;
  if (hours <= 4) return "backup_4h";
  if (hours <= 8) return "backup_8h";
  return "overnight";
}
