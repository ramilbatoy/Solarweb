import type { InverterRef, SystemType, CalculatorInputs, EstimateOrigin } from "@/types";

export type InverterTypeFilter = "all" | "hybrid" | "grid-tie" | "on-grid" | "off-grid";

export const ALL_INVERTER_TYPE_FILTERS: InverterTypeFilter[] = [
  "all",
  "hybrid",
  "grid-tie",
  "on-grid",
  "off-grid",
];

/** Bucket inverters for the proposal-page filter (hybrid / grid-tie / on-grid / off-grid). */
export function inverterTypeCategory(
  inverter: Pick<InverterRef, "type" | "model">
): Exclude<InverterTypeFilter, "all"> {
  const t = inverter.type.toLowerCase();
  const m = inverter.model.toLowerCase();

  // Off-grid first — "Hybrid Off-grid" is an islanded unit, not a backup hybrid.
  if (t.includes("off") || /off[\s-]?grid/.test(m)) return "off-grid";
  // Hybrid before on-grid — "Hybrid On-grid" is a battery-capable hybrid, not a string inverter.
  if (t.includes("hybrid") || /hybrid|\bhyb\b/.test(m)) return "hybrid";
  if (/on[\s-]?grid/.test(m) || t.includes("on-grid")) return "on-grid";
  if (t.includes("grid") || /grid\s*tie|gridtie|\bgt\b/.test(m)) return "grid-tie";
  return "grid-tie";
}

/** Map calculator Step 5 (power availability) to the proposal inverter filter. */
export function systemTypeToInverterFilter(systemType: SystemType): InverterTypeFilter {
  switch (systemType) {
    case "GRID_TIE":
      // Grid-tie systems span both grid-tie and on-grid SKUs — show all compatible.
      return "all";
    case "HYBRID":
      return "hybrid";
    case "OFF_GRID":
      return "off-grid";
    default:
      return "all";
  }
}

/** Filter chips that are meaningful for the chosen system type. */
export function inverterFiltersForSystemType(
  systemType: SystemType
): InverterTypeFilter[] {
  switch (systemType) {
    case "GRID_TIE":
      return ["all", "grid-tie", "on-grid"];
    case "HYBRID":
      return ["all", "hybrid"];
    case "OFF_GRID":
      return ["all", "off-grid", "hybrid"];
    default:
      return ["all", "hybrid", "grid-tie", "on-grid", "off-grid"];
  }
}

export function systemTypeLabel(systemType: SystemType): string {
  switch (systemType) {
    case "GRID_TIE":
      return "Grid-Tie (On-Grid)";
    case "HYBRID":
      return "Hybrid";
    case "OFF_GRID":
      return "Off-Grid";
    default:
      return "Solar";
  }
}

/** Whether an inverter is suitable for the system type chosen on calculator Step 5. */
export function inverterMatchesSystemType(
  inverter: Pick<InverterRef, "type" | "model">,
  systemType: SystemType
): boolean {
  const cat = inverterTypeCategory(inverter);
  switch (systemType) {
    case "GRID_TIE":
      return cat === "grid-tie" || cat === "on-grid";
    case "HYBRID":
      return cat === "hybrid";
    case "OFF_GRID":
      return cat === "off-grid" || cat === "hybrid";
    default:
      return true;
  }
}

export function filterInvertersByType(
  inverters: InverterRef[],
  filter: InverterTypeFilter
): InverterRef[] {
  if (filter === "all") return inverters;
  return inverters.filter((i) => inverterTypeCategory(i) === filter);
}

/** Limit the proposal inverter list to types compatible with Step 5. */
export function invertersForSystemType(
  inverters: InverterRef[],
  systemType: SystemType
): InverterRef[] {
  const matched = inverters.filter((i) => inverterMatchesSystemType(i, systemType));
  return matched.length ? matched : inverters;
}

/**
 * Infer which system architectures fit the client's inputs (bill, backup, net metering).
 * Used for quick estimate and other flows without an explicit Step 5 choice.
 */
export function suitedSystemTypesForInputs(inputs: CalculatorInputs): SystemType[] {
  const types = new Set<SystemType>();

  if (inputs.batteryPreference !== "none") {
    types.add("HYBRID");
    if (inputs.batteryPreference === "overnight") {
      types.add("OFF_GRID");
    }
  }

  if (inputs.batteryPreference === "none" || inputs.netMetering === true) {
    types.add("GRID_TIE");
  }

  if (inputs.systemType === "OFF_GRID") {
    types.add("OFF_GRID");
  }
  if (inputs.systemType === "HYBRID") {
    types.add("HYBRID");
  }
  if (inputs.systemType === "GRID_TIE") {
    types.add("GRID_TIE");
  }

  return types.size ? [...types] : ["HYBRID"];
}

/** All inverter SKUs compatible with any architecture inferred from client data. */
export function invertersSuitedForClient(
  inverters: InverterRef[],
  inputs: CalculatorInputs
): InverterRef[] {
  const suitedTypes = suitedSystemTypesForInputs(inputs);
  const matched = inverters.filter((inv) =>
    suitedTypes.some((st) => inverterMatchesSystemType(inv, st))
  );
  return matched.length ? matched : inverters;
}

export function resolveEstimateOrigin(origin?: EstimateOrigin): EstimateOrigin {
  return origin ?? "calculator";
}

/**
 * Inverter pool for proposal tuning and optimizers.
 * Calculator: Step 5 system type only. Quick/other: all types suited to gathered data.
 */
export function proposalInverterPool(
  inverters: InverterRef[],
  inputs: CalculatorInputs,
  origin?: EstimateOrigin
): InverterRef[] {
  if (resolveEstimateOrigin(origin) === "calculator") {
    return invertersForSystemType(inverters, inputs.systemType);
  }
  return invertersSuitedForClient(inverters, inputs);
}

/** Filter chips shown on the proposal page for the active entry flow. */
export function inverterFiltersForProposal(
  inputs: CalculatorInputs,
  origin: EstimateOrigin | undefined,
  pool: InverterRef[]
): InverterTypeFilter[] {
  if (resolveEstimateOrigin(origin) === "calculator") {
    return inverterFiltersForSystemType(inputs.systemType);
  }

  const filters: InverterTypeFilter[] = ["all"];
  const categories = new Set(pool.map((inv) => inverterTypeCategory(inv)));
  for (const id of ["hybrid", "grid-tie", "on-grid", "off-grid"] as const) {
    if (categories.has(id)) filters.push(id);
  }
  return filters;
}

/** Default inverter filter chip when opening or after Best solution. */
export function defaultInverterFilterForProposal(
  inputs: CalculatorInputs,
  origin: EstimateOrigin | undefined
): InverterTypeFilter {
  if (resolveEstimateOrigin(origin) === "calculator") {
    return systemTypeToInverterFilter(inputs.systemType);
  }
  return "all";
}
