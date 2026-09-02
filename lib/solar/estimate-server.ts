import type { CalculatorInputs, EstimateResult } from "@/types";
import {
  runEstimate,
  computeArraySizing,
  type ProductionOverride,
  type ComponentOverrides,
} from "@/lib/solar/estimate";
import { loadEstimateContext, type EstimateContext } from "@/lib/db/estimate-context";
import { fetchPVGISProduction } from "@/lib/pvgis/client";
import type { PricingMode } from "@/lib/pricing/active-price";

/**
 * Server-side estimate using PostgreSQL rates, regions, constants, and catalog.
 * When the resolved city has coordinates, production is queried from PVGIS
 * (real satellite irradiance) instead of the flat PSH × PR model.
 *
 * Kept separate from `estimate.ts` so the pure `runEstimate` can be imported by
 * client components without pulling Prisma/PVGIS into the browser bundle.
 */
export async function runEstimateAsync(
  inputs: CalculatorInputs,
  context?: EstimateContext,
  overrides?: ComponentOverrides,
  pricingMode: PricingMode = "selling"
): Promise<EstimateResult> {
  const ctx = context ?? (await loadEstimateContext(inputs, pricingMode));
  const productionOverride = await resolvePVGISProduction(inputs, ctx, overrides);

  return runEstimate(inputs, ctx.catalog, {
    referenceData: ctx.referenceData,
    constants: ctx.constants,
    productionOverride,
    overrides,
  });
}

async function resolvePVGISProduction(
  inputs: CalculatorInputs,
  ctx: EstimateContext,
  overrides?: ComponentOverrides
): Promise<ProductionOverride | undefined> {
  const { lat, lng } = ctx.referenceData;
  if (typeof lat !== "number" || typeof lng !== "number") return undefined;

  const { systemKw } = computeArraySizing(
    inputs,
    ctx.referenceData,
    ctx.constants,
    ctx.catalog,
    overrides
  );
  if (systemKw <= 0) return undefined;

  try {
    const pv = await fetchPVGISProduction({ lat, lon: lng, peakPowerKw: systemKw });
    if (pv.annualKwh <= 0) return undefined;
    return {
      annualKwh: pv.annualKwh,
      monthlyKwh: pv.monthly.map((m) => m.E_m),
      source: pv.source,
    };
  } catch {
    return undefined;
  }
}
