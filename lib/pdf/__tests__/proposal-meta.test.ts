import { describe, expect, it } from "vitest";
import {
  buildBillOfMaterials,
  clientNameDisplay,
  clientProposalSnapshot,
  proposalAssumptionsLines,
  proposalBatteryPreferenceLabel,
  proposalInstallationLinesForDisplay,
  proposalSystemTypeLabel,
  summarizeProposalCosts,
} from "@/lib/pdf/proposal-meta";
import { LABOR_LINE_LABEL } from "@/config/constants";
import { runEstimate } from "@/lib/solar/estimate";
import { applyClientViewMarkup } from "@/lib/solar/client-view";
import { CATALOG_FALLBACK } from "@/lib/catalog/fallback";
import type { CalculatorInputs } from "@/types";
import { formatCurrency, formatKw, formatKwh, formatYears } from "@/utils/format";

const baseInputs: CalculatorInputs = {
  inputMode: "bill",
  monthlyBill: 5500,
  utilityId: "MERALCO",
  roofType: "METAL",
  regionId: "Metro Manila",
  systemType: "HYBRID",
  batteryPreference: "backup_8h",
  netMetering: true,
};

describe("buildBillOfMaterials", () => {
  it("lists panel qty, unit SRP, and line total", () => {
    const result = runEstimate(baseInputs, CATALOG_FALLBACK);
    const bom = buildBillOfMaterials(result);
    const panels = bom.find((l) => l.role === "panel")!;

    expect(panels.quantity).toBe(result.panelCount);
    expect(panels.unitPrice).toBe(result.recommendedPanel.pricePhp);
    expect(panels.catalogLineTotal).toBe(
      result.panelCount * result.recommendedPanel.pricePhp
    );
    expect(panels.quotedLineTotal).toBe(
      result.breakdown.find((b) => b.category === "panels")!.amount
    );
  });

  it("includes battery units and total kWh", () => {
    const result = runEstimate(baseInputs, CATALOG_FALLBACK);
    const bom = buildBillOfMaterials(result);
    const battery = bom.find((l) => l.role === "battery");

    expect(battery).toBeDefined();
    const units = result.batteryUnits ?? 1;
    expect(battery!.quantity).toBe(units);
    expect(battery!.catalogLineTotal).toBe(units * result.recommendedBattery!.pricePhp);
    expect(battery!.quotedLineTotal).toBe(
      result.breakdown.find((b) => b.category === "battery")!.amount
    );
    expect(battery!.specs).toContain(
      `${(units * result.recommendedBattery!.capacityKwh).toFixed(1)}kWh`
    );
  });

  it("inverter line is single unit at catalog SRP", () => {
    const result = runEstimate(baseInputs, CATALOG_FALLBACK);
    const inv = buildBillOfMaterials(result).find((l) => l.role === "inverter")!;

    expect(inv.quantity).toBe(1);
    expect(inv.catalogLineTotal).toBe(result.recommendedInverter.pricePhp);
    expect(inv.quotedLineTotal).toBe(
      result.breakdown.find((b) => b.category === "inverter")!.amount
    );
  });
});

describe("summarizeProposalCosts", () => {
  it("hardware subtotal matches breakdown hardware categories", () => {
    const result = runEstimate(baseInputs, CATALOG_FALLBACK);
    const costs = summarizeProposalCosts(result);

    const fromBreakdown = result.breakdown
      .filter((b) => ["panels", "inverter", "battery"].includes(b.category))
      .reduce((s, b) => s + b.amount, 0);

    expect(costs.quotedHardwareSubtotal).toBe(fromBreakdown);
    expect(costs.quotedHardwareSubtotal).toBe(
      costs.lines.reduce((s, l) => s + l.quotedLineTotal, 0)
    );
  });

  it("total installed equals hardware plus installation subtotals", () => {
    const result = runEstimate(baseInputs, CATALOG_FALLBACK);
    const costs = summarizeProposalCosts(result);

    expect(costs.totalInstalled).toBe(result.financial.totalCost);
    expect(costs.quotedHardwareSubtotal + costs.installationSubtotal).toBeCloseTo(
      costs.totalInstalled,
      0
    );
  });

  it("flags budget adjustment when hardware is scaled below catalog SRP", () => {
    const result = runEstimate(
      { ...baseInputs, budgetMax: 200_000 },
      CATALOG_FALLBACK
    );
    const costs = summarizeProposalCosts(result);

    if (costs.quotedHardwareSubtotal < costs.catalogHardwareSubtotal) {
      expect(costs.isBudgetAdjusted).toBe(true);
    }
  });

  it("handles results with missing breakdown (falls back to catalog totals)", () => {
    const result = runEstimate(baseInputs, CATALOG_FALLBACK);
    const partial = { ...result, breakdown: undefined } as unknown as typeof result;
    const costs = summarizeProposalCosts(partial);

    expect(costs.lines.length).toBeGreaterThan(0);
    expect(costs.quotedHardwareSubtotal).toBe(costs.catalogHardwareSubtotal);
    expect(costs.hardwareLines).toEqual([]);
  });
});

describe("proposal PDF helpers", () => {
  it("returns client name when set on inputs", () => {
    const result = runEstimate({ ...baseInputs, clientName: " Juan Dela Cruz " }, CATALOG_FALLBACK);

    expect(clientNameDisplay(result)).toBe("Juan Dela Cruz");
  });

  it("folds permits into labor and strips +/- from installation display lines", () => {
    const lines = proposalInstallationLinesForDisplay([
      { label: "Permits & fees", amount: 15000, category: "permits" },
      { label: "Installation labor", amount: 80000, category: "labor" },
      { label: "Roof complexity (-5%)", amount: -4000, category: "roof" },
    ]);

    expect(lines).toHaveLength(2);
    expect(lines[0].label).toBe(LABOR_LINE_LABEL);
    expect(lines[0].amount).toBe(95000);
    expect(lines[1].label).toBe("Roof complexity");
    expect(lines[1].amount).toBe(4000);
  });

  it("splits client labor adjustment onto its own print/PDF line", () => {
    const lines = proposalInstallationLinesForDisplay(
      [
        { label: "Installation labor / transportation", amount: 69200, category: "labor" },
        { label: "Mounting, wiring, protection", amount: 39000, category: "bos" },
      ],
      5000
    );

    expect(lines[0].label).toBe(LABOR_LINE_LABEL);
    expect(lines[0].amount).toBe(64200);
    expect(lines[1]).toEqual({ label: "Adjustment", amount: 5000 });
    expect(lines[2].label).toBe("Mounting, wiring, protection");
  });

  it("omits a separate permits line from live proposal cost summary", () => {
    const result = runEstimate(baseInputs, CATALOG_FALLBACK);
    const costs = summarizeProposalCosts(result);

    expect(costs.installationLines.some((l) => l.category === "permits")).toBe(false);
    expect(costs.installationLines.some((l) => /permits/i.test(l.label))).toBe(false);
    const labor = costs.installationLines.find((l) => l.category === "labor");
    expect(labor?.label).toBe(LABOR_LINE_LABEL);
    const permits = result.constants?.permitsFees ?? 15_000;
    const laborOnly = Math.round(result.systemSizeKw * (result.constants?.laborPerKw ?? 10_000));
    expect(labor?.amount).toBe(laborOnly + permits);
  });

  it("omits utility, region, and net metering from proposal assumptions", () => {
    const result = runEstimate(baseInputs, CATALOG_FALLBACK);
    const text = proposalAssumptionsLines(result).join(" ");

    expect(text).not.toMatch(/Net metering/i);
    expect(text).not.toMatch(/Region:/i);
    expect(text).not.toMatch(/Utility: MERALCO/i);
  });

  it("labels grid-tied no-battery when recommendedBattery is null", () => {
    const withBattery = runEstimate(baseInputs, CATALOG_FALLBACK);
    expect(proposalSystemTypeLabel(withBattery)).not.toBe("Grid-Tied (No Battery)");
    expect(proposalBatteryPreferenceLabel(withBattery)).not.toBe("No battery");

    const noBattery = runEstimate(baseInputs, CATALOG_FALLBACK, {
      overrides: { batteryId: "none" },
    });
    expect(noBattery.recommendedBattery).toBeNull();
    expect(proposalSystemTypeLabel(noBattery)).toBe("Grid-Tied (No Battery)");
    expect(proposalBatteryPreferenceLabel(noBattery)).toBe("No battery");
    expect(buildBillOfMaterials(noBattery).find((l) => l.role === "battery")).toBeUndefined();
    expect(proposalAssumptionsLines(noBattery).join(" ")).toContain("Grid-Tied (No Battery)");
  });

  it("builds a client snapshot only after Compute Client markup", () => {
    const raw = runEstimate(baseInputs, CATALOG_FALLBACK);
    expect(clientProposalSnapshot(raw, { formatCurrency, formatKw, formatKwh, formatYears })).toBeNull();

    const client = applyClientViewMarkup(raw);
    const rows = clientProposalSnapshot(client, {
      formatCurrency,
      formatKw,
      formatKwh,
      formatYears,
    });
    expect(rows?.map((r) => r.label)).toEqual([
      "System Size",
      "Daily Production",
      "Monthly Savings",
      "Annual Savings",
      "Payback Period",
      "Total Investment",
    ]);
    expect(rows?.[5].value).toBe(formatCurrency(client.financial.totalCost));
  });
});
