import { CALCULATOR_DEFAULTS } from "@/config/constants";

export const PERFORMANCE_RATIO = CALCULATOR_DEFAULTS.performanceRatio;

export function panelCount(params: {
  dailyConsumptionKwh: number;
  panelWattage: number;
  sunHoursPerDay: number;
  performanceRatio?: number;
}): number {
  const { dailyConsumptionKwh, panelWattage, sunHoursPerDay } = params;
  const pr = params.performanceRatio ?? PERFORMANCE_RATIO;
  if (dailyConsumptionKwh <= 0 || panelWattage <= 0 || sunHoursPerDay <= 0) return 0;
  const panelKw = panelWattage / 1000;
  const dailyPerPanel = panelKw * sunHoursPerDay * pr;
  if (dailyPerPanel <= 0) return 0;
  return Math.max(1, Math.ceil(dailyConsumptionKwh / dailyPerPanel));
}

export function systemSizeKw(panelCountValue: number, panelWattage: number): number {
  if (panelCountValue <= 0 || panelWattage <= 0) return 0;
  return (panelCountValue * panelWattage) / 1000;
}

export function batterySizing(params: {
  dailyConsumptionKwh: number;
  backupHours: number;
  batteryRatedKwh: number;
  usableDepthPct: number;
}): { units: number; totalRatedKwh: number; usableKwh: number } {
  const { dailyConsumptionKwh, backupHours, batteryRatedKwh, usableDepthPct } = params;
  if (dailyConsumptionKwh <= 0 || backupHours <= 0 || batteryRatedKwh <= 0) {
    return { units: 0, totalRatedKwh: 0, usableKwh: 0 };
  }
  const avgKw = dailyConsumptionKwh / 24;
  const neededUsableKwh = avgKw * backupHours;
  const usablePerUnit = batteryRatedKwh * (usableDepthPct / 100);
  if (usablePerUnit <= 0) return { units: 0, totalRatedKwh: 0, usableKwh: 0 };
  const units = Math.max(1, Math.ceil(neededUsableKwh / usablePerUnit));
  return {
    units,
    totalRatedKwh: units * batteryRatedKwh,
    usableKwh: units * usablePerUnit,
  };
}

export function productionEstimate(params: {
  systemSizeKw: number;
  sunHoursPerDay: number;
  performanceRatio?: number;
}): { dailyKwh: number; annualKwh: number } {
  const { systemSizeKw, sunHoursPerDay } = params;
  const pr = params.performanceRatio ?? PERFORMANCE_RATIO;
  const dailyKwh = systemSizeKw * sunHoursPerDay * pr;
  return { dailyKwh, annualKwh: dailyKwh * 365 };
}

export function seasonalMonthlyProduction(annualKwh: number): number[] {
  const factors = [0.92, 0.95, 1.0, 1.02, 1.05, 0.98, 0.95, 0.97, 1.0, 1.02, 0.98, 0.96];
  const sum = factors.reduce((a, b) => a + b, 0);
  return factors.map((f) => (annualKwh / 12) * (f / (sum / 12)));
}

export function resolveSystemVoltage(systemKw: number): number {
  if (systemKw <= 2) return 12;
  if (systemKw <= 5) return 24;
  return 48;
}

/**
 * Real LiFePO4 bus voltage for a nominal battery class. A "48V" system is
 * actually 51.2V (16 × 3.2V cells); 24V → 25.6V; 12V → 12.8V. Used for display
 * so the proposal reflects the true operating voltage while component matching
 * stays on the integer nominal class.
 */
export function busVoltage(nominal: number): number {
  const map: Record<number, number> = { 12: 12.8, 24: 25.6, 48: 51.2 };
  return map[nominal] ?? nominal;
}

/** Normalize any voltage (nominal 48 or bus 51.2, etc.) to its nominal class. */
export function voltageClass(v: number): number {
  if (v >= 40) return 48;
  if (v >= 20) return 24;
  return 12;
}

export function selectInverterSize(systemKw: number, peakLoadKw?: number): number {
  const base = Math.max(systemKw, peakLoadKw ?? systemKw * 0.4);
  // Commercial ratings are included so a large array is not silently sized to
  // a residential inverter; residential targets are unchanged.
  const sizes = [3, 3.6, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 75, 100, 125, 150, 200];
  return sizes.find((s) => s >= base * 1.1) ?? sizes[sizes.length - 1];
}

export function billToKwh(monthlyBill: number, ratePerKwh: number): number {
  if (ratePerKwh <= 0) return 0;
  return monthlyBill / ratePerKwh;
}

export function kwhToBill(monthlyKwh: number, ratePerKwh: number): number {
  return monthlyKwh * ratePerKwh;
}

export function dailyKwhFromMonthly(monthlyKwh: number): number {
  return monthlyKwh / 30;
}
