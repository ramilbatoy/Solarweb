import type { CostLineItem, EstimateResult } from "@/types";
import {
  CALCULATOR_DEFAULTS,
  CLIENT_VIEW_CATEGORIES,
  CLIENT_VIEW_MARKUP,
} from "@/config/constants";
import { runFinancialModelFromSavings } from "@/lib/financial/model";

const MARKUP_SET = new Set<string>(CLIENT_VIEW_CATEGORIES);

function markupAmount(amount: number): number {
  return Math.round(amount * (1 + CLIENT_VIEW_MARKUP));
}

/** Whole pesos only; empty / invalid / negative → 0. */
export function sanitizeLaborAdjustment(value: unknown): number {
  const n = typeof value === "number" ? value : Number(String(value).replace(/[^\d.]/g, ""));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(Math.round(n), 10_000_000);
}

function withRecalculatedTotals(
  result: EstimateResult,
  breakdown: CostLineItem[],
  laborAdjustment: number
): EstimateResult {
  const totalCost = breakdown.reduce((sum, item) => sum + item.amount, 0);
  const financial = runFinancialModelFromSavings({
    systemCost: totalCost,
    annualSavingsYear1: result.savings.annual,
    annualProductionKwh: result.production.annualKwh,
    annualRateEscalation:
      result.constants?.annualRateEscalation ?? CALCULATOR_DEFAULTS.annualRateEscalation,
    analysisYears: result.constants?.analysisYears ?? CALCULATOR_DEFAULTS.analysisYears,
    omCostPerYear: result.constants?.omCostPerYear ?? CALCULATOR_DEFAULTS.omCostPerYear,
    degradationRate: result.constants?.annualDegradation ?? CALCULATOR_DEFAULTS.annualDegradation,
    discountRate: result.constants?.discountRate ?? CALCULATOR_DEFAULTS.discountRate,
  });

  const panelQuoted = breakdown.find((i) => i.category === "panels")?.amount;
  const inverterQuoted = breakdown.find((i) => i.category === "inverter")?.amount;

  return {
    ...result,
    breakdown,
    recommendedPanel:
      panelQuoted != null ? { ...result.recommendedPanel, pricePhp: panelQuoted } : result.recommendedPanel,
    recommendedInverter:
      inverterQuoted != null
        ? { ...result.recommendedInverter, pricePhp: inverterQuoted }
        : result.recommendedInverter,
    financial: { ...financial, totalCost },
    clientView: true,
    laborAdjustment,
  };
}

/**
 * Client-facing proposal: +20% on panels, inverter, BOS, and labor, then an
 * optional labor adjustment. Recalculates installed total, payback, and ROI.
 * Production and bill savings stay the same (same physical system).
 *
 * Safe to call on an engine result (no `clientView` flag). Re-applying on an
 * already marked result updates the adjustment without stacking the 20%.
 */
export function applyClientViewMarkup(
  result: EstimateResult,
  laborAdjustment?: number
): EstimateResult {
  const adj = sanitizeLaborAdjustment(laborAdjustment ?? result.laborAdjustment ?? 0);
  const previousAdj = result.clientView ? sanitizeLaborAdjustment(result.laborAdjustment ?? 0) : 0;

  const breakdown = (result.breakdown ?? []).map((item) => {
    if (item.category === "labor") {
      const baseLabor = result.clientView
        ? item.amount - previousAdj
        : markupAmount(item.amount);
      return { ...item, amount: baseLabor + adj };
    }
    if (result.clientView || !MARKUP_SET.has(item.category)) return item;
    return { ...item, amount: markupAmount(item.amount) };
  });

  return withRecalculatedTotals(result, breakdown, adj);
}
