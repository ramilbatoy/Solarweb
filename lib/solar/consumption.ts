import type { ApplianceInput, BatteryPreference, CalculatorInputs, SystemType } from "@/types";
import { UTILITY_SEED, REGION_SEED, CITY_COORDS } from "@/config/utilities";
import { CALCULATOR_DEFAULTS } from "@/config/constants";
import { billToKwh, dailyKwhFromMonthly, kwhToBill } from "@/lib/solar/sizing";

export interface ReferenceData {
  utilityRate: number;
  exportCredit: number;
  fixedMonthlyCharge: number;
  psh: number;
  utilityName: string;
  regionName: string;
  cityName: string;
  lat?: number | null;
  lng?: number | null;
  source?: "database" | "seed";
}

export interface ConsumptionProfile {
  monthlyKwh: number;
  dailyKwh: number;
  monthlyBill: number;
  /** Portion of the bill tied to kWh usage (offsettable by solar). */
  variableBill: number;
  /** Fixed metering/supply charges that solar cannot offset. */
  fixedMonthlyCharge: number;
  targetDailyKwh: number;
  offsetPct: number;
  selfConsumptionPct: number;
  netMetering: boolean;
  backupHours: number;
  peakLoadKw: number;
}

export function resolveReferenceData(
  inputs: CalculatorInputs,
  overrides?: Partial<ReferenceData>
): ReferenceData {
  const utility = UTILITY_SEED.find((u) => u.shortCode === inputs.utilityId) ?? UTILITY_SEED[0];
  const region = REGION_SEED.find((r) => r.name === inputs.regionId) ?? REGION_SEED[0];
  const cityName = overrides?.cityName ?? inputs.cityId ?? region.cities[0];
  const coords = CITY_COORDS[cityName];

  return {
    utilityRate: overrides?.utilityRate ?? utility.ratePerKwh,
    exportCredit: overrides?.exportCredit ?? utility.exportCredit,
    fixedMonthlyCharge: overrides?.fixedMonthlyCharge ?? utility.fixedMonthlyCharge ?? 0,
    psh: overrides?.psh ?? region.psh,
    utilityName: overrides?.utilityName ?? utility.name,
    regionName: overrides?.regionName ?? region.name,
    cityName,
    lat: overrides?.lat ?? coords?.lat ?? null,
    lng: overrides?.lng ?? coords?.lng ?? null,
    source: overrides?.source,
  };
}

/** Export credits apply only when the user opts in. Off-grid never exports. */
export function isNetMeteringEnabled(inputs: CalculatorInputs): boolean {
  return inputs.netMetering === true && inputs.systemType !== "OFF_GRID";
}

/** System-type targets for how much load the array should cover. */
export function resolveOffsetPct(systemType: SystemType): number {
  switch (systemType) {
    case "OFF_GRID":
      return 1.1; // 10% headroom for cloudy days
    case "HYBRID":
      return 1.0;
    case "GRID_TIE":
    default:
      return 0.9; // net metering — size slightly under full load
  }
}

/** Self-consumption rises with battery backup and hybrid systems. */
export function resolveSelfConsumptionPct(
  systemType: SystemType,
  batteryPreference: BatteryPreference,
  gridTieDefault: number = CALCULATOR_DEFAULTS.selfConsumptionPct
): number {
  if (systemType === "OFF_GRID") return 0.95;
  if (batteryPreference === "overnight") return 0.75;
  if (batteryPreference === "backup_8h") return 0.68;
  if (batteryPreference === "backup_4h") return 0.64;
  if (systemType === "HYBRID") return 0.62;
  return gridTieDefault;
}

/**
 * Physically-grounded self-consumption that reflects the ACTUAL battery chosen.
 *
 * Without storage, only the production that coincides with daytime load is used
 * on-site (the rest is exported at the low feed-in credit). A battery stores the
 * daytime surplus and discharges it against the evening load, shifting energy
 * from cheap export back to retail-rate self-use. This makes battery capacity /
 * units directly improve savings, so the proposal responds to on-the-fly tuning.
 */
export function batteryAwareSelfConsumption(params: {
  systemType: SystemType;
  dailyProductionKwh: number;
  dailyConsumptionKwh: number;
  batteryUsableKwh: number;
  baseDaytimePct?: number;
}): number {
  const { systemType, dailyProductionKwh, dailyConsumptionKwh, batteryUsableKwh } = params;
  if (systemType === "OFF_GRID") return 0.95;
  if (dailyProductionKwh <= 0) return 0;

  const baseDaytime = params.baseDaytimePct ?? CALCULATOR_DEFAULTS.selfConsumptionPct;
  // Production used directly during the day (bounded by same-day consumption).
  const directSelf = Math.min(dailyConsumptionKwh, dailyProductionKwh * baseDaytime);
  const daytimeSurplus = Math.max(0, dailyProductionKwh - directSelf);
  const eveningNeed = Math.max(0, dailyConsumptionKwh - directSelf);
  // Battery can only shift what is both surplus and actually needed at night.
  const shifted = Math.min(batteryUsableKwh, daytimeSurplus, eveningNeed);

  return Math.min(0.97, (directSelf + shifted) / dailyProductionKwh);
}

export function resolveBackupHours(
  systemType: SystemType,
  batteryPreference: BatteryPreference
): number {
  if (systemType === "GRID_TIE" && batteryPreference === "none") return 0;
  if (systemType === "OFF_GRID") {
    return Math.max(12, batteryPreference === "overnight" ? 12 : batteryPreference === "backup_8h" ? 8 : 4);
  }
  const map = { none: 0, backup_4h: 4, backup_8h: 8, overnight: 12 } as const;
  return map[batteryPreference];
}

/** Peak kW for inverter sizing — uses appliance surge or load heuristic. */
export function estimatePeakLoadKw(
  dailyKwh: number,
  appliances?: ApplianceInput[]
): number {
  if (appliances?.length) {
    const runningPeak = appliances.reduce((sum, a) => {
      const duty = Math.min(a.hours / 24, 1);
      return sum + (a.watts / 1000) * duty;
    }, 0);
    const surgePeak = appliances.reduce(
      (max, a) => Math.max(max, (a.watts * 1.5) / 1000),
      0
    );
    return Math.max(runningPeak, surgePeak);
  }
  // Typical PH home: peak ~2.5× average demand
  return Math.max((dailyKwh / 24) * 2.5, 1.5);
}

export function buildConsumptionProfile(
  inputs: CalculatorInputs,
  ref: ReferenceData,
  options?: { selfConsumptionGridDefault?: number }
): ConsumptionProfile {
  const fixedMonthlyCharge = Math.max(0, ref.fixedMonthlyCharge ?? 0);

  let monthlyKwh: number;
  if (inputs.inputMode === "bill" && inputs.monthlyBill) {
    // Only the variable portion of the bill maps to kWh consumption.
    const variablePortion = Math.max(0, inputs.monthlyBill - fixedMonthlyCharge);
    monthlyKwh = billToKwh(variablePortion, ref.utilityRate);
  } else if (inputs.monthlyKwh) {
    monthlyKwh = inputs.monthlyKwh;
  } else {
    monthlyKwh = 350;
  }

  const dailyKwh = dailyKwhFromMonthly(monthlyKwh);
  const variableBill = kwhToBill(monthlyKwh, ref.utilityRate);
  const monthlyBill =
    inputs.inputMode === "bill" && inputs.monthlyBill
      ? inputs.monthlyBill
      : variableBill + fixedMonthlyCharge;

  const offsetPct = resolveOffsetPct(inputs.systemType);
  const selfConsumptionPct = resolveSelfConsumptionPct(
    inputs.systemType,
    inputs.batteryPreference,
    options?.selfConsumptionGridDefault
  );
  const netMetering = isNetMeteringEnabled(inputs);
  const backupHours = resolveBackupHours(inputs.systemType, inputs.batteryPreference);
  const peakLoadKw = estimatePeakLoadKw(dailyKwh, inputs.appliances);

  return {
    monthlyKwh,
    dailyKwh,
    monthlyBill,
    variableBill,
    fixedMonthlyCharge,
    targetDailyKwh: dailyKwh * offsetPct,
    offsetPct,
    selfConsumptionPct,
    netMetering,
    backupHours,
    peakLoadKw,
  };
}
