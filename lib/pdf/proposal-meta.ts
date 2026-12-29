import type { EstimateResult } from "@/types";
import { BATTERY_BACKUP_HOURS, LABOR_LINE_LABEL } from "@/config/constants";
import { systemTypeLabel, inverterTypeCategory } from "@/lib/solar/inverter-types";
import { BOS_CATEGORY_LABEL, BOS_CATEGORY_ORDER } from "@/lib/bos/recommend";
import type { BosLine } from "@/types/bos";

export type ProposalPdfVariant = "standard" | "client";

export interface ProposalPdfMeta {
  generatedAt: Date;
  isCustomized: boolean;
  projectId?: string;
  variant?: ProposalPdfVariant;
}

export function batteryPreferenceLabel(pref: EstimateResult["inputs"]["batteryPreference"]): string {
  switch (pref) {
    case "none":
      return "No battery";
    case "backup_4h":
      return "4-hour backup";
    case "backup_8h":
      return "8-hour backup";
    case "overnight":
      return "Overnight backup";
    default:
      return pref;
  }
}

/** Display label from live proposal hardware — not wizard systemType alone. */
export function proposalSystemTypeLabel(result: EstimateResult): string {
  if (!result.recommendedBattery) return "Grid-Tied (No Battery)";
  return systemTypeLabel(result.inputs.systemType);
}

/** Battery goal for summaries — reflects removed battery on tuned proposals. */
export function proposalBatteryPreferenceLabel(result: EstimateResult): string {
  if (!result.recommendedBattery) return "No battery";
  return batteryPreferenceLabel(result.inputs.batteryPreference);
}

export interface ClientProposalSnapshotRow {
  label: string;
  value: string;
}

/** Highlight block for Compute Client proposals — PDF and print only. */
export function clientProposalSnapshot(
  result: EstimateResult,
  format: {
    formatCurrency: (n: number) => string;
    formatKw: (n: number) => string;
    formatKwh: (n: number) => string;
    formatYears: (years: number | null) => string;
  }
): ClientProposalSnapshotRow[] | null {
  if (!result.clientView) return null;
  return [
    { label: "System Size", value: format.formatKw(result.systemSizeKw) },
    { label: "Daily Production", value: format.formatKwh(result.production.dailyKwh) },
    { label: "Monthly Savings", value: format.formatCurrency(result.savings.monthly) },
    { label: "Annual Savings", value: format.formatCurrency(result.savings.annual) },
    { label: "Payback Period", value: format.formatYears(result.financial.paybackYears) },
    { label: "Total Investment", value: format.formatCurrency(result.financial.totalCost) },
  ];
}

export function bosLinesByCategory(result: EstimateResult): { category: string; label: string; lines: BosLine[] }[] {
  const lines = result.bos?.lines ?? [];
  return BOS_CATEGORY_ORDER.map((category) => ({
    category,
    label: BOS_CATEGORY_LABEL[category],
    lines: lines.filter((l) => l.category === category),
  })).filter((g) => g.lines.length > 0);
}

export function bosCatalogSubtotal(result: EstimateResult): number {
  return (result.bos?.lines ?? []).reduce((sum, l) => sum + l.lineTotal, 0);
}

export function roofTypeLabel(roof: EstimateResult["inputs"]["roofType"]): string {
  const labels: Record<string, string> = {
    FLAT: "Flat roof",
    PITCHED: "Pitched roof",
    METAL: "Metal roof",
    TILE: "Tile roof",
    CONCRETE: "Concrete roof",
  };
  return labels[roof] ?? roof;
}

export function consumptionLabel(result: EstimateResult): string {
  const { inputs, monthlyKwh } = result;
  if (inputs.inputMode === "bill" && inputs.monthlyBill) {
    return `₱${inputs.monthlyBill.toLocaleString("en-PH")}/month bill (~${monthlyKwh.toFixed(0)} kWh)`;
  }
  if (inputs.monthlyKwh) {
    return `${inputs.monthlyKwh.toLocaleString("en-PH")} kWh/month`;
  }
  return `${monthlyKwh.toFixed(0)} kWh/month (estimated)`;
}

export function energyCoveragePct(result: EstimateResult): number {
  if (result.dailyKwh <= 0) return 100;
  return Math.round((result.production.dailyKwh / result.dailyKwh) * 100);
}

export function backupHoursEstimate(result: EstimateResult): number | null {
  if (!result.recommendedBattery || result.dailyKwh <= 0) return null;
  const dod = result.constants?.batteryUsableDod ?? 0.85;
  const usableKwh =
    (result.batteryUnits ?? 1) * result.recommendedBattery.capacityKwh * dod;
  const avgKw = result.dailyKwh / 24;
  return avgKw > 0 ? Math.round((usableKwh / avgKw) * 10) / 10 : null;
}

export function proposalStatusLine(meta: ProposalPdfMeta, result: EstimateResult): string {
  if (meta.isCustomized || result.tuned) {
    return "Customized configuration — reflects your latest panel, inverter, and battery choices.";
  }
  return "Initial estimate — tune components on the proposal page, then download again for an updated PDF.";
}

export interface BillOfMaterialsLine {
  id: string;
  role: "panel" | "inverter" | "battery";
  title: string;
  product: string;
  specs: string;
  quantity: number;
  /** Catalog SRP per unit. */
  unitPrice: number;
  /** Catalog SRP × qty (list price). */
  catalogLineTotal: number;
  /** Amount used in the estimate cost breakdown (may differ when budget-capped). */
  quotedLineTotal: number;
}

export interface ProposalCostSummary {
  lines: BillOfMaterialsLine[];
  catalogHardwareSubtotal: number;
  quotedHardwareSubtotal: number;
  installationSubtotal: number;
  totalInstalled: number;
  /** True when estimate hardware total is below catalog SRP (e.g. budget cap). */
  isBudgetAdjusted: boolean;
  hardwareLines: { label: string; amount: number }[];
  installationLines: { label: string; amount: number; category: string }[];
}

const HARDWARE_CATEGORIES = new Set(["panels", "inverter", "battery"]);
const INSTALL_CATEGORIES = new Set(["bos", "labor", "permits", "roof"]);

function breakdownAmount(
  result: EstimateResult,
  category: "panels" | "inverter" | "battery"
): number | null {
  const breakdown = result.breakdown ?? [];
  const line = breakdown.find((item) => item.category === category);
  return line != null ? line.amount : null;
}

function sumCategories(result: EstimateResult, categories: Set<string>): number {
  return (result.breakdown ?? [])
    .filter((item) => categories.has(item.category))
    .reduce((sum, item) => sum + item.amount, 0);
}

/** Full proposal cost view — ties BOM catalog SRP to estimate breakdown totals. */
export function summarizeProposalCosts(result: EstimateResult): ProposalCostSummary {
  const lines = buildBillOfMaterials(result);
  const breakdown = result.breakdown ?? [];
  const catalogHardwareSubtotal = lines.reduce((sum, line) => sum + line.catalogLineTotal, 0);
  const quotedFromBreakdown = sumCategories(result, HARDWARE_CATEGORIES);
  const quotedHardwareSubtotal =
    breakdown.length > 0 ? quotedFromBreakdown : catalogHardwareSubtotal;
  const installationSubtotal = sumCategories(result, INSTALL_CATEGORIES);

  return {
    lines,
    catalogHardwareSubtotal,
    quotedHardwareSubtotal,
    installationSubtotal,
    totalInstalled: result.financial?.totalCost ?? quotedHardwareSubtotal + installationSubtotal,
    isBudgetAdjusted: quotedHardwareSubtotal < catalogHardwareSubtotal - 1,
    hardwareLines: breakdown
      .filter((item) => HARDWARE_CATEGORIES.has(item.category))
      .map((item) => ({ label: item.label, amount: item.amount })),
    installationLines: foldPermitsIntoLaborLines(
      breakdown
        .filter((item) => INSTALL_CATEGORIES.has(item.category))
        .map((item) => ({ label: item.label, amount: item.amount, category: item.category }))
    ),
  };
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Hardware bill of materials — shared by proposal UI, PDF, and print view. */
export function buildBillOfMaterials(result: EstimateResult): BillOfMaterialsLine[] {
  const lines: BillOfMaterialsLine[] = [];
  const panel = result.recommendedPanel;
  const panelCatalogTotal = panel.pricePhp * result.panelCount;
  const panelQuoted = breakdownAmount(result, "panels") ?? panelCatalogTotal;

  lines.push({
    id: "panels",
    role: "panel",
    title: "Solar Panels",
    product: `${panel.brand} ${panel.model}`,
    specs: `${panel.wattage}W · ${formatKwLocal(result.systemSizeKw)} array`,
    quantity: result.panelCount,
    unitPrice: panel.pricePhp,
    catalogLineTotal: panelCatalogTotal,
    quotedLineTotal: panelQuoted,
  });

  const inv = result.recommendedInverter;
  const invCat = inverterTypeCategory(inv);
  const invQuoted = breakdownAmount(result, "inverter") ?? inv.pricePhp;

  lines.push({
    id: "inverter",
    role: "inverter",
    title: `${capitalize(invCat)} Inverter`,
    product: `${inv.brand} ${inv.model}`,
    specs: `${inv.powerKw}kW rated · ${result.systemVoltage}V system bus`,
    quantity: 1,
    unitPrice: inv.pricePhp,
    catalogLineTotal: inv.pricePhp,
    quotedLineTotal: invQuoted,
  });

  if (result.recommendedBattery) {
    const b = result.recommendedBattery;
    const units = result.batteryUnits ?? 1;
    const totalKwh = units * b.capacityKwh;
    const batCatalogTotal = b.pricePhp * units;
    const batQuoted = breakdownAmount(result, "battery") ?? batCatalogTotal;

    lines.push({
      id: "battery",
      role: "battery",
      title: "Battery Storage",
      product: `${b.brand} ${b.model}`,
      specs: `${totalKwh.toFixed(1)}kWh LiFePO4 · ${b.voltage}V nominal`,
      quantity: units,
      unitPrice: b.pricePhp,
      catalogLineTotal: batCatalogTotal,
      quotedLineTotal: batQuoted,
    });
  }

  return lines;
}

function formatKwLocal(kw: number): string {
  return `${kw.toFixed(1)} kW`;
}

/** @deprecated Use buildBillOfMaterials — kept for simple one-line summaries. */
export function componentDetailLines(result: EstimateResult): {
  panels: string;
  inverter: string;
  battery: string | null;
} {
  const bom = buildBillOfMaterials(result);
  const panelLine = bom.find((l) => l.role === "panel")!;
  const invLine = bom.find((l) => l.role === "inverter")!;
  const batLine = bom.find((l) => l.role === "battery");

  return {
    panels: `${panelLine.quantity}× ${panelLine.product} (${result.recommendedPanel.wattage}W) — ${formatPhp(panelLine.quotedLineTotal)}`,
    inverter: `${invLine.product} · ${invLine.specs} — ${formatPhp(invLine.quotedLineTotal)}`,
    battery: batLine
      ? `${batLine.quantity}× ${batLine.product} · ${batLine.specs} — ${formatPhp(batLine.quotedLineTotal)}`
      : null,
  };
}

function formatPhp(amount: number): string {
  return `₱${amount.toLocaleString("en-PH")}`;
}

export function clientNameDisplay(result: EstimateResult): string | null {
  const name = result.inputs.clientName?.trim();
  return name || null;
}

function isPermitsLine(item: { label: string; category?: string }): boolean {
  return item.category === "permits" || /^permits/i.test(item.label);
}

/** Merge permits into labor and use the shared proposal labor label. */
export function foldPermitsIntoLaborLines(
  lines: { label: string; amount: number; category: string }[]
): { label: string; amount: number; category: string }[] {
  const permitsTotal = lines.filter(isPermitsLine).reduce((sum, item) => sum + item.amount, 0);
  const rest = lines.filter((item) => !isPermitsLine(item));
  const laborIdx = rest.findIndex((item) => item.category === "labor");

  if (laborIdx >= 0) {
    const labor = rest[laborIdx];
    rest[laborIdx] = {
      ...labor,
      label: LABOR_LINE_LABEL,
      amount: labor.amount + permitsTotal,
    };
    return rest;
  }

  if (Math.abs(permitsTotal) >= 1) {
    rest.push({ category: "labor", label: LABOR_LINE_LABEL, amount: permitsTotal });
  }
  return rest;
}

/** Installation rows for PDF/print — permits folded into labor; roof labels/signs normalized. */
export function proposalInstallationLinesForDisplay(
  lines: { label: string; amount: number; category?: string }[],
  laborAdjustment = 0
): { label: string; amount: number }[] {
  const adj = laborAdjustment > 0 ? Math.round(laborAdjustment) : 0;
  const folded = foldPermitsIntoLaborLines(
    lines.map((item) => ({
      label: item.label,
      amount: item.amount,
      category: item.category ?? "",
    }))
  );
  const mapped: { label: string; amount: number }[] = [];
  for (const item of folded) {
    const label =
      item.category === "labor"
        ? LABOR_LINE_LABEL
        : item.label.replace(/\s*\([+-]?\d+%\)\s*$/, "").trim();
    if (item.category === "labor" && adj > 0) {
      mapped.push({ label, amount: Math.abs(item.amount - adj) });
      mapped.push({ label: "Adjustment", amount: adj });
    } else {
      mapped.push({ label, amount: Math.abs(item.amount) });
    }
  }
  return mapped;
}

/** Assumptions for PDF/print — omits utility, region, and net metering. */
export function proposalAssumptionsLines(result: EstimateResult): string[] {
  const costs = summarizeProposalCosts(result);
  const lines = [
    `Peak sun hours: ${result.psh} h/day`,
    `Utility rate: ₱${result.utilityRate}/kWh · System type: ${proposalSystemTypeLabel(result)}`,
    `Battery goal: ${proposalBatteryPreferenceLabel(result)}${
      result.recommendedBattery
        ? ` (target ${BATTERY_BACKUP_HOURS[result.inputs.batteryPreference]}h where applicable)`
        : ""
    }`,
    `Roof: ${roofTypeLabel(result.inputs.roofType)}`,
    `Hardware (estimate): ${formatPhp(costs.quotedHardwareSubtotal)} · Installation: ${formatPhp(costs.installationSubtotal)} · Total: ${formatPhp(costs.totalInstalled)}`,
    `Production: ${result.productionSource === "pvgis" ? "PVGIS satellite data" : "Engineering model"} · Catalog: ${result.dataSource === "database" ? "Live DB SRP" : "Reference seed"}`,
  ];
  if (costs.isBudgetAdjusted) {
    lines.push(
      `Budget adjustment applied — hardware quoted at ${formatPhp(costs.quotedHardwareSubtotal)} vs catalog SRP ${formatPhp(costs.catalogHardwareSubtotal)}.`
    );
  }
  return lines;
}

/** Full assumptions including utility/region — used on-screen where space allows. */
export function assumptionsLines(result: EstimateResult): string[] {
  const costs = summarizeProposalCosts(result);
  const lines = [
    `Peak sun hours: ${result.psh} h/day · Utility: ${result.inputs.utilityId} · Region: ${result.inputs.regionId}`,
    `Utility rate: ₱${result.utilityRate}/kWh · System type: ${proposalSystemTypeLabel(result)}`,
    `Battery goal: ${proposalBatteryPreferenceLabel(result)}${
      result.recommendedBattery
        ? ` (target ${BATTERY_BACKUP_HOURS[result.inputs.batteryPreference]}h where applicable)`
        : ""
    }`,
    `Roof: ${roofTypeLabel(result.inputs.roofType)} · Net metering: ${result.inputs.netMetering === true ? "Yes" : "No"}`,
    `Hardware (estimate): ${formatPhp(costs.quotedHardwareSubtotal)} · Installation & fees: ${formatPhp(costs.installationSubtotal)} · Total: ${formatPhp(costs.totalInstalled)}`,
    `Production: ${result.productionSource === "pvgis" ? "PVGIS satellite data" : "Engineering model"} · Catalog: ${result.dataSource === "database" ? "Live DB SRP" : "Reference seed"}`,
  ];
  if (costs.isBudgetAdjusted) {
    lines.push(
      `Budget adjustment applied — hardware quoted at ${formatPhp(costs.quotedHardwareSubtotal)} vs catalog SRP ${formatPhp(costs.catalogHardwareSubtotal)}.`
    );
  }
  return lines;
}
