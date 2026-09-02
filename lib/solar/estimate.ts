import type {
  CalculatorInputs,
  EstimateResult,
  InverterRef,
} from "@/types";
import type { BosInputs, BosLine } from "@/types/bos";
import { generateBOSRecommendations } from "@/lib/bos/recommend";
import { ROOF_INSTALL_FACTORS } from "@/config/constants";
import { runFinancialModelFromSavings, estimateSavings } from "@/lib/financial/model";
import {
  panelCount,
  systemSizeKw,
  productionEstimate,
  seasonalMonthlyProduction,
  resolveSystemVoltage,
  busVoltage,
} from "@/lib/solar/sizing";
import {
  buildConsumptionProfile,
  resolveReferenceData,
  batteryAwareSelfConsumption,
  type ReferenceData,
} from "@/lib/solar/consumption";
import {
  pickPanel,
  pickInverter,
  pickBattery,
  calculateSystemCost,
  applyBudgetCap,
} from "@/lib/solar/cost";
import type { CatalogProducts } from "@/lib/solar/cost";
import { generateRecommendations } from "@/features/ai-recommendations/engine";
import { checkApplianceCompatibility } from "@/lib/solar/appliances";
import { CATALOG_FALLBACK } from "@/lib/catalog/fallback";
import {
  defaultConstants,
  type EstimateConstants,
} from "@/lib/solar/estimate-constants";

export type { CatalogProducts };

export interface ProductionOverride {
  annualKwh: number;
  monthlyKwh: number[];
  source: "pvgis" | "fallback";
}

/** Manual component overrides so a client can tune the proposal live. */
export interface ComponentOverrides {
  panelId?: string;
  panelCount?: number;
  inverterId?: string;
  batteryId?: string;
  batteryCount?: number;
  bosInputs?: Partial<BosInputs>;
  bosLines?: BosLine[];
}

export interface EstimateRuntimeOptions {
  referenceData?: ReferenceData;
  constants?: EstimateConstants;
  productionOverride?: ProductionOverride;
  overrides?: ComponentOverrides;
  /** Restrict auto-picked inverters (optimizers / proposal tuning). Forced IDs still resolve from full catalog. */
  inverterPool?: InverterRef[];
}

/**
 * Deterministic array sizing shared by the sync estimate and the async
 * (PVGIS-aware) path, so both compute the same kWp before production.
 * Honors manual panel selection / count overrides when provided.
 */
export function computeArraySizing(
  inputs: CalculatorInputs,
  ref: ReferenceData,
  constants: EstimateConstants,
  catalog: CatalogProducts,
  overrides?: ComponentOverrides
) {
  const profile = buildConsumptionProfile(inputs, ref, {
    selfConsumptionGridDefault: constants.selfConsumptionPct,
  });

  const forcedPanel = overrides?.panelId
    ? catalog.panels.find((p) => p.id === overrides.panelId)
    : undefined;
  const panel = forcedPanel ?? pickPanel(catalog).panel;
  const unitPrice = panel.pricePhp;
  const panelWattage = panel.wattage || constants.panelWattageDefault;

  const autoCount = panelCount({
    dailyConsumptionKwh: profile.targetDailyKwh,
    panelWattage,
    sunHoursPerDay: ref.psh,
    performanceRatio: constants.performanceRatio,
  });
  const count =
    overrides?.panelCount && overrides.panelCount > 0
      ? Math.floor(overrides.panelCount)
      : autoCount;

  const systemKw = systemSizeKw(count, panelWattage);
  return { profile, panel, unitPrice, panelWattage, count, systemKw };
}

export function runEstimate(
  inputs: CalculatorInputs,
  catalog: CatalogProducts = CATALOG_FALLBACK,
  options?: EstimateRuntimeOptions
): EstimateResult {
  const constants = options?.constants ?? defaultConstants();
  const ref = options?.referenceData ?? resolveReferenceData(inputs);
  const roofFactor = ROOF_INSTALL_FACTORS[inputs.roofType] ?? 1;

  // Pick the panel first so sizing uses its real wattage (not a fixed constant).
  const { profile, panel, unitPrice, panelWattage, count, systemKw } =
    computeArraySizing(inputs, ref, constants, catalog, options?.overrides);

  // The inverter drives the system voltage; the battery is matched to it so
  // the recommended bill of materials is always electrically compatible.
  const pool = options?.inverterPool?.length ? options.inverterPool : catalog.inverters;
  const requestedId = options?.overrides?.inverterId;
  const requested = requestedId
    ? catalog.inverters.find((i) => i.id === requestedId)
    : undefined;
  // Honor a forced SKU only when it is in the active pool (Step 5 / proposal
  // filter). Manual mode passes the full catalog as the pool.
  const forcedInverter =
    requested && pool.some((i) => i.id === requested.id) ? requested : undefined;

  let inverter;
  let inverterOversized;
  if (forcedInverter) {
    inverter = forcedInverter;
    // Flag when the chosen inverter can't process the full array (>5% over).
    inverterOversized = systemKw > forcedInverter.powerKw * 1.05;
  } else {
    const scopedCatalog: CatalogProducts = { ...catalog, inverters: pool };
    const picked = pickInverter(systemKw, profile.peakLoadKw, inputs.systemType, scopedCatalog);
    inverter = picked.inverter;
    inverterOversized = picked.oversized;
  }
  // Integer nominal voltage drives component matching; the displayed system
  // voltage is the true LiFePO4 bus voltage (e.g. 48V nominal → 51.2V).
  const nominalVoltage = inverter.voltage || resolveSystemVoltage(systemKw);
  const systemVoltage = busVoltage(nominalVoltage);
  const panelTotal = unitPrice * count;

  const batteryPick = pickBattery(
    profile.backupHours,
    profile.dailyKwh,
    nominalVoltage,
    catalog,
    constants.batteryUsableDod,
    {
      batteryId: options?.overrides?.batteryId,
      units: options?.overrides?.batteryCount,
    }
  );

  const accessories = catalog.accessories ?? [];
  const bos = generateBOSRecommendations({
    panel,
    panelCount: count,
    inverter,
    systemKw,
    roofType: inputs.roofType,
    accessories,
    inputs: options?.overrides?.bosInputs,
    previousLines: options?.overrides?.bosLines,
  });

  const override = options?.productionOverride;
  const production =
    override && override.annualKwh > 0
      ? { dailyKwh: override.annualKwh / 365, annualKwh: override.annualKwh }
      : productionEstimate({
          systemSizeKw: systemKw,
          sunHoursPerDay: ref.psh,
          performanceRatio: constants.performanceRatio,
        });
  const monthlyProduction =
    override && override.monthlyKwh.length === 12
      ? override.monthlyKwh
      : seasonalMonthlyProduction(production.annualKwh);
  const productionSource: "pvgis" | "model" = override ? "pvgis" : "model";

  let costBreakdown = calculateSystemCost({
    systemKw: systemKw,
    panelCount: count,
    panelWattage,
    panelUnitPrice: unitPrice,
    inverter,
    batteryCost: batteryPick?.totalPrice ?? 0,
    batteryLabel: batteryPick
      ? `${batteryPick.units}× ${batteryPick.battery.brand} ${batteryPick.battery.model}`
      : undefined,
    roofFactor,
    laborPerKw: constants.laborPerKw,
    permitsFees: constants.permitsFees,
    bosCost: bos.sellingTotal,
  });

  const { breakdown: finalCost, budgetExceeded } = applyBudgetCap(
    costBreakdown,
    inputs.budgetMax
  );
  costBreakdown = finalCost;

  const annualConsumptionKwh = profile.monthlyKwh * 12;

  // Self-consumption reflects the ACTUAL battery selected, so changing the
  // battery model / units shifts energy from cheap export to retail self-use
  // and updates the savings live.
  const selfConsumptionPct = batteryAwareSelfConsumption({
    systemType: inputs.systemType,
    dailyProductionKwh: production.dailyKwh,
    dailyConsumptionKwh: profile.dailyKwh,
    batteryUsableKwh: batteryPick?.usableKwh ?? 0,
    baseDaytimePct: constants.selfConsumptionPct,
  });

  const savings = estimateSavings({
    annualProductionKwh: production.annualKwh,
    annualConsumptionKwh,
    monthlyBill: profile.monthlyBill,
    utilityRate: ref.utilityRate,
    exportCredit: ref.exportCredit,
    selfConsumptionPct,
    netMetering: profile.netMetering,
    fixedMonthlyCharge: profile.fixedMonthlyCharge,
  });

  const financial = runFinancialModelFromSavings({
    systemCost: costBreakdown.totalCost,
    annualSavingsYear1: savings.annual,
    annualProductionKwh: production.annualKwh,
    annualRateEscalation: constants.annualRateEscalation,
    analysisYears: constants.analysisYears,
    omCostPerYear: constants.omCostPerYear,
    degradationRate: constants.annualDegradation,
    discountRate: constants.discountRate,
  });

  const recommendations = generateRecommendations({
    inputs,
    systemKw,
    totalCost: costBreakdown.totalCost,
    batteryCost: batteryPick?.totalPrice ?? 0,
    inverter,
    monthlyBill: profile.monthlyBill,
    backupHours: profile.backupHours,
    budgetExceeded,
    offsetPctOfBill: savings.offsetPctOfBill,
    inverterOversized: inverterOversized,
  });

  const compatibility = checkApplianceCompatibility(
    inputs.appliances,
    inverter.powerKw
  );

  const recommendedBattery = batteryPick
    ? {
        ...batteryPick.battery,
        pricePhp: batteryPick.totalPrice,
      }
    : null;

  return {
    systemSizeKw: systemKw,
    panelCount: count,
    systemVoltage,
    batteryUnits: batteryPick?.units,
    recommendedPanel: { ...panel, wattage: panelWattage, pricePhp: panelTotal },
    recommendedInverter: inverter,
    recommendedBattery,
    production: {
      dailyKwh: production.dailyKwh,
      monthlyKwh: monthlyProduction,
      annualKwh: production.annualKwh,
    },
    savings: {
      monthly: savings.monthly,
      annual: savings.annual,
      selfConsumed: savings.selfConsumed,
      exportCredit: savings.exportCredit,
      billBefore: savings.billBefore,
      billAfter: savings.billAfter,
    },
    financial: { ...financial, totalCost: costBreakdown.totalCost },
    breakdown: costBreakdown.items,
    recommendations,
    compatibility,
    inputs,
    monthlyKwh: profile.monthlyKwh,
    dailyKwh: profile.dailyKwh,
    psh: ref.psh,
    utilityRate: ref.utilityRate,
    exportCredit: ref.exportCredit,
    fixedMonthlyCharge: profile.fixedMonthlyCharge,
    dataSource: ref.source ?? "seed",
    productionSource,
    constants: { ...constants },
    bos,
  };
}
