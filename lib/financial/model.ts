import type { FinancialInputs, FinancialResult, YearlyCashflowRow } from "@/types";

function npv(rate: number, flows: number[]): number {
  return flows.reduce((acc, cf, t) => acc + cf / Math.pow(1 + rate, t), 0);
}

export function computeIRR(
  cashflows: number[],
  low = -0.999,
  high = 5,
  iterations = 80
): number | null {
  const vLow = npv(low, cashflows);
  const vHigh = npv(high, cashflows);
  if (!Number.isFinite(vLow) || !Number.isFinite(vHigh)) return null;
  if (vLow * vHigh > 0) return null;

  let a = low;
  let b = high;
  for (let i = 0; i < iterations; i++) {
    const mid = (a + b) / 2;
    const v = npv(mid, cashflows);
    if (!Number.isFinite(v)) return null;
    if (Math.abs(v) < 1e-6) return mid;
    if (npv(a, cashflows) * v <= 0) b = mid;
    else a = mid;
  }
  return (a + b) / 2;
}

export interface SavingsBasedFinancialInput {
  systemCost: number;
  annualSavingsYear1: number;
  annualProductionKwh: number;
  annualRateEscalation: number;
  analysisYears: number;
  omCostPerYear?: number;
  degradationRate?: number;
  discountRate?: number;
}

/**
 * Financial model driven by year-1 savings (net metering aware),
 * with production degradation reducing savings over time.
 */
export function runFinancialModelFromSavings(
  input: SavingsBasedFinancialInput
): FinancialResult {
  const {
    systemCost,
    annualSavingsYear1,
    annualProductionKwh,
    annualRateEscalation,
    analysisYears,
    omCostPerYear = 0,
    degradationRate = 0.005,
    discountRate = 0.04,
  } = input;

  const netInitial = -systemCost;
  const rows: YearlyCashflowRow[] = [];
  const irrSeries: number[] = [netInitial];
  let cumulative = netInitial;
  let totalNet = netInitial;
  let npvAccum = netInitial;

  for (let year = 1; year <= analysisYears; year++) {
    const productionFactor = Math.pow(1 - degradationRate, year - 1);
    const rateEscalation = Math.pow(1 + annualRateEscalation, year - 1);
    const degradedProduction = annualProductionKwh * productionFactor;
    const savingsScale =
      annualProductionKwh > 0 ? degradedProduction / annualProductionKwh : productionFactor;

    const revenue = annualSavingsYear1 * savingsScale * rateEscalation;
    const om = omCostPerYear * rateEscalation;
    const net = revenue - om;

    cumulative += net;
    totalNet += net;
    npvAccum += net / Math.pow(1 + discountRate, year);
    irrSeries.push(net);

    rows.push({
      year,
      productionKwh: degradedProduction,
      revenue,
      om,
      net,
      cumulativeNet: cumulative,
    });
  }

  const paybackYears =
    annualSavingsYear1 > 0 ? systemCost / annualSavingsYear1 : null;

  return {
    totalCost: systemCost,
    annualSavingsYear1,
    paybackYears,
    roi25: systemCost > 0 ? totalNet / systemCost : null,
    irr: computeIRR(irrSeries),
    npvDiscounted: npvAccum,
    monthlySavings: annualSavingsYear1 / 12,
    cashflows: rows,
  };
}

/** Legacy production-only model — kept for specialized calculators. */
export function runFinancialModel(input: FinancialInputs): FinancialResult {
  const annualSavingsYear1 =
    input.annualProductionKwh * input.retailElectricityRatePerKwh -
    (input.omCostPerYear ?? 0);

  return runFinancialModelFromSavings({
    systemCost: input.systemCost,
    annualSavingsYear1,
    annualProductionKwh: input.annualProductionKwh,
    annualRateEscalation: input.annualRateEscalation,
    analysisYears: input.analysisYears,
    omCostPerYear: input.omCostPerYear,
    degradationRate: input.degradationRate,
    discountRate: input.discountRate,
  });
}

export function estimateSavings(params: {
  annualProductionKwh: number;
  annualConsumptionKwh: number;
  monthlyBill: number;
  utilityRate: number;
  exportCredit: number;
  selfConsumptionPct: number;
  netMetering: boolean;
  fixedMonthlyCharge?: number;
}): {
  monthly: number;
  annual: number;
  selfConsumedKwh: number;
  exportedKwh: number;
  selfConsumed: number;
  exportCredit: number;
  billBefore: number;
  billAfter: number;
  offsetPctOfBill: number;
} {
  const {
    annualProductionKwh,
    annualConsumptionKwh,
    monthlyBill,
    utilityRate,
    exportCredit,
    selfConsumptionPct,
    netMetering,
    fixedMonthlyCharge = 0,
  } = params;

  // Cannot self-consume or offset more than you produce or consume
  const maxSelfKwh = Math.min(
    annualProductionKwh * selfConsumptionPct,
    annualConsumptionKwh
  );
  const exportedKwh = netMetering
    ? Math.max(0, annualProductionKwh - maxSelfKwh)
    : 0;

  const selfSavings = maxSelfKwh * utilityRate;
  const exportSavings = exportedKwh * exportCredit;
  const annual = selfSavings + exportSavings;
  const monthly = annual / 12;

  // Solar offsets the variable (per-kWh) part of the bill only; the fixed
  // metering/supply charge is always payable, so it floors the after-bill.
  const billAfter = Math.max(fixedMonthlyCharge, monthlyBill - monthly);
  const offsetPctOfBill = monthlyBill > 0 ? Math.min(1, monthly / monthlyBill) : 0;

  return {
    monthly,
    annual,
    selfConsumedKwh: maxSelfKwh,
    exportedKwh,
    selfConsumed: selfSavings,
    exportCredit: exportSavings,
    billBefore: monthlyBill,
    billAfter,
    offsetPctOfBill,
  };
}
