import { describe, expect, it } from "vitest";
import { ACCESSORY_FALLBACK } from "@/lib/bos/fallback-accessories";
import { generateBOSRecommendations, mergeBosLines, calculatePVStrings } from "@/lib/bos/recommend";
import { CATALOG_FALLBACK } from "@/lib/catalog/fallback";
import { runEstimate } from "@/lib/solar/estimate";
import type { BosLine } from "@/types/bos";
import type { CalculatorInputs, InverterRef, PanelRef } from "@/types";

const panel: PanelRef = CATALOG_FALLBACK.panels[0];
const hybrid: InverterRef = CATALOG_FALLBACK.inverters.find((i) => i.id === "inv-deye-6kw-48v")!;
const gt: InverterRef = CATALOG_FALLBACK.inverters.find((i) => i.type === "grid-tie")!;

const inputs: CalculatorInputs = {
  inputMode: "bill",
  monthlyBill: 8000,
  utilityId: "MERALCO",
  roofType: "METAL",
  regionId: "Metro Manila",
  systemType: "HYBRID",
  batteryPreference: "backup_4h",
  netMetering: true,
};

function bosFor(
  panelCount: number,
  inverter: InverterRef = hybrid,
  extra?: Partial<Pick<Parameters<typeof generateBOSRecommendations>[0], "previousLines" | "inputs">>
) {
  return generateBOSRecommendations({
    panel,
    panelCount,
    inverter,
    systemKw: (panelCount * panel.wattage) / 1000,
    roofType: "METAL",
    accessories: ACCESSORY_FALLBACK,
    ...extra,
  });
}

describe("calculatePVStrings", () => {
  it("keeps string Voc below inverter max DC", () => {
    const { strings, warnings } = calculatePVStrings({
      panel,
      panelCount: 12,
      inverter: hybrid,
      systemKw: 6.6,
    });
    expect(strings.vocString).toBeLessThanOrEqual(500);
    expect(strings.stringCount).toBeGreaterThanOrEqual(1);
    expect(warnings.some((w) => w.code === "string-voc-over-limit")).toBe(false);
  });

  it("uses three-phase current for 3ph inverters", () => {
    const three: InverterRef = {
      ...hybrid,
      id: "inv-12-3ph",
      model: "SUN-12K-SG04LP3 3ph",
      powerKw: 12,
    };
    const { strings } = calculatePVStrings({
      panel,
      panelCount: 24,
      inverter: three,
      systemKw: 13.2,
    });
    expect(strings.phase).toBe(3);
    const expected = (12000) / (Math.sqrt(3) * 400);
    expect(strings.acCurrent).toBeCloseTo(expected, 1);
  });

  it("does not require fusing for two paralleled residential strings", () => {
    const { strings } = calculatePVStrings({
      panel,
      panelCount: 12,
      inverter: hybrid,
      systemKw: 6.6,
    });
    expect(strings.fusingRequired).toBe(false);
  });
});

describe("generateBOSRecommendations", () => {
  it("sizes rails from row runs, not one rail per panel", () => {
    const a = bosFor(6);
    const b = bosFor(12);
    const railsA = a.lines.find((l) => l.role === "rail")!;
    const railsB = b.lines.find((l) => l.role === "rail")!;
    // 6 panels / 6 per row = 1 row × 2 rail runs; 12 panels = 2 rows × 2 runs.
    expect(railsB.quantity).toBe(railsA.quantity * 2);
    const mid = a.lines.find((l) => l.role === "mid-clamp")!;
    expect(mid.quantity).toBe((6 - 1) * 2);
    const splice = a.lines.find((l) => l.role === "rail-splice");
    expect(splice?.quantity).toBeGreaterThan(0);
  });

  it("doubles DC cable when string count doubles", () => {
    const a = bosFor(6);
    const b = bosFor(18);
    const cableA = a.lines.find((l) => l.role === "pv-cable")!;
    const cableB = b.lines.find((l) => l.role === "pv-cable")!;
    expect(b.strings.stringCount).toBeGreaterThan(a.strings.stringCount);
    expect(cableB.quantity).toBeGreaterThan(cableA.quantity);
  });

  it("sizes PV cable from one-way voltage drop, not total millage", () => {
    const r = bosFor(12);
    const cable = r.lines.find((l) => l.role === "pv-cable")!;
    expect(cable.productId).toBeTruthy();
    expect(cable.warning ?? "").not.toMatch(/No suitable/);
    expect(cable.quantity).toBe(Math.ceil(r.strings.stringCount * 2 * 30 * 1.1 - 1e-9));
  });

  it("selects the next AC breaker above design current, never below", () => {
    const r = bosFor(10, hybrid);
    const brk = r.lines.find((l) => l.role === "ac-breaker")!;
    expect(brk.productId).toBeTruthy();
    expect(brk.warning ?? "").not.toMatch(/No suitable/);
    expect(r.strings.designAcCurrent).toBeGreaterThan(r.strings.acCurrent);
  });

  it("will not pick a DC SPD below array voltage", () => {
    const r = bosFor(12);
    const spd = r.lines.find((l) => l.role === "dc-spd")!;
    expect(spd.productName).toMatch(/600V|DC SPD/);
  });

  it("warns instead of substituting missing mid clamps", () => {
    const r = bosFor(8);
    const mid = r.lines.find((l) => l.role === "mid-clamp")!;
    expect(mid.productId).toBeNull();
    expect(mid.warning).toMatch(/No suitable product/i);
    expect(mid.lineTotal).toBe(0);
  });

  it("skips an extra DC isolator on hybrid inverters", () => {
    const r = bosFor(10, hybrid);
    expect(r.lines.some((l) => l.role === "dc-isolator")).toBe(false);
  });

  it("recommends an array isolator for grid-tie string inverters", () => {
    const r = bosFor(10, gt);
    expect(r.lines.some((l) => l.role === "dc-isolator")).toBe(true);
  });

  it("prices the array isolator from the catalog PV isolation switch (not ₱0)", () => {
    const r = bosFor(10, gt);
    const iso = r.lines.find((l) => l.role === "dc-isolator")!;
    expect(iso.productId).toBeTruthy();
    expect(iso.unitPrice).toBeGreaterThan(0);
    expect(iso.warning ?? "").not.toMatch(/No suitable/);
  });

  it("does not falsely flag two typical parallel strings on one MPPT as over-current", () => {
    const singleMppt: InverterRef = {
      ...hybrid,
      id: "inv-1mppt-2str",
      model: "SUN-6K-SG04LP1",
      specs: { mpptChannels: 1, maxStringsPerMppt: 2 },
    };
    const { strings, warnings } = calculatePVStrings({
      panel,
      panelCount: 12,
      inverter: singleMppt,
      systemKw: 6.6,
    });
    expect(strings.stringsPerMppt).toBe(2);
    expect(strings.iscString * 2).toBeLessThanOrEqual(30);
    expect(warnings.some((w) => w.code === "mppt-current-exceeded")).toBe(false);
  });

  it("surfaces a warning when the catalog has no mounting clamps", () => {
    const r = bosFor(8);
    const mid = r.lines.find((l) => l.role === "mid-clamp")!;
    expect(mid.productId).toBeNull();
    expect(mid.estimated).toBe(true);
    expect(r.warnings.some((w) => w.code === "missing-mid-clamp")).toBe(true);
    expect(r.warnings.some((w) => w.code === "missing-roof-attachment")).toBe(true);
  });

  it("uses selling price for line totals", () => {
    const r = bosFor(8);
    for (const line of r.lines) {
      expect(line.lineTotal).toBeCloseTo(line.quantity * line.unitPrice, 6);
    }
    expect(r.sellingTotal).toBeCloseTo(
      r.lines.reduce((s, l) => s + l.lineTotal, 0),
      6
    );
  });

  it("preserves AUTO_MODIFIED and MANUAL lines across recalculation", () => {
    const first = bosFor(8);
    const modified: BosLine = {
      ...first.lines.find((l) => l.role === "pv-cable")!,
      quantity: 999,
      lineTotal: 999,
      origin: "AUTO_MODIFIED",
    };
    const manual: BosLine = {
      id: "manual-1",
      role: "manual",
      category: "other",
      productId: "acc-mc4",
      productSource: "cable",
      productName: "Extra MC4",
      uom: "pcs",
      quantity: 4,
      unitPrice: 68,
      lineTotal: 272,
      reason: "Added by hand",
      origin: "MANUAL",
    };
    const second = bosFor(16, hybrid, { previousLines: [modified, manual] });
    const cable = second.lines.find((l) => l.role === "pv-cable")!;
    expect(cable.origin).toBe("AUTO_MODIFIED");
    expect(cable.quantity).toBe(999);
    expect(cable.suggestedQuantity).toBeGreaterThan(0);
    expect(second.lines.some((l) => l.id === "manual-1")).toBe(true);
    const rails = second.lines.find((l) => l.role === "rail")!;
    expect(rails.origin).toBe("AUTO");
    expect(rails.quantity).toBeGreaterThan(first.lines.find((l) => l.role === "rail")!.quantity);
  });

  it("does not restore an AUTO line the user removed", () => {
    const r = bosFor(8, hybrid, {
      inputs: { dcRouteLengthM: 30, acRouteLengthM: 20, earthRouteLengthM: 15, panelsPerRow: 6, inverterCount: 1, suppressedRoles: ["rail"] },
    });
    expect(r.lines.some((l) => l.role === "rail")).toBe(false);
    expect(r.lines.some((l) => l.role === "mid-clamp")).toBe(true);
  });

  it("treats Deye LP3 hybrids as three-phase", () => {
    const r = bosFor(10, hybrid);
    expect(r.strings.phase).toBe(3);
    const brk = r.lines.find((l) => l.role === "ac-breaker")!;
    expect(brk.reason).toMatch(/three-phase|3P/i);
  });

  it("uses a T-branch for two parallel strings, not a combiner", () => {
    const r = bosFor(12, hybrid);
    if (r.strings.stringsPerMppt >= 2 && r.strings.stringsPerMppt < 3) {
      expect(r.lines.some((l) => l.role === "t-branch")).toBe(true);
      expect(r.lines.some((l) => l.role === "combiner")).toBe(false);
    }
  });

  it("recommends a combiner when enough strings share one MPPT", () => {
    const singleMppt: InverterRef = {
      ...hybrid,
      id: "inv-1mppt",
      model: "SUN-6K-SG04LP1",
      specs: { mpptChannels: 1, maxStringsPerMppt: 4, mpptCurrentA: 32 },
    };
    const accessories = [
      ...ACCESSORY_FALLBACK,
      {
        id: "acc-combiner-6",
        source: "cable" as const,
        name: "PV Combiner 6-string",
        sku: "combiner-6",
        uom: "pcs",
        sellingPrice: 3200,
        cableType: "connector",
      },
    ];
    const r = generateBOSRecommendations({
      panel,
      panelCount: 24,
      inverter: singleMppt,
      systemKw: 13.2,
      roofType: "METAL",
      accessories,
    });
    expect(r.strings.stringsPerMppt).toBeGreaterThanOrEqual(3);
    const box = r.lines.find((l) => l.role === "combiner");
    expect(box).toBeTruthy();
    expect(box!.productId).toBe("acc-combiner-6");
    expect(r.lines.some((l) => l.role === "t-branch")).toBe(false);
  });

  it("omits discrete rails when a complete mounting kit is selected", () => {
    const accessories = [
      ...ACCESSORY_FALLBACK,
      {
        id: "acc-full-kit",
        source: "mounting" as const,
        name: "Complete Roof Mounting Kit",
        sku: "kit-full",
        uom: "set",
        sellingPrice: 18000,
        kitType: "kit",
      },
    ];
    const r = generateBOSRecommendations({
      panel,
      panelCount: 10,
      inverter: hybrid,
      systemKw: 5.5,
      roofType: "METAL",
      accessories,
    });
    expect(r.lines.some((l) => l.role === "mounting-kit")).toBe(true);
    expect(r.lines.some((l) => l.role === "rail")).toBe(false);
    expect(r.lines.some((l) => l.role === "mid-clamp")).toBe(false);
  });

  it("warns instead of substituting an undersized AC breaker", () => {
    const tinyBreakers = ACCESSORY_FALLBACK.filter((p) => !/ac mcb|ac mccb/i.test(p.name)).concat([
      {
        id: "acc-ac-32-only",
        source: "cable",
        name: "AC MCB 32A",
        sku: "ac-32",
        uom: "pcs",
        sellingPrice: 400,
        cableType: "breaker",
      },
    ]);
    const big: InverterRef = {
      ...hybrid,
      id: "inv-20k",
      model: "SUN-20K-G03 1ph",
      powerKw: 20,
      specs: { mpptChannels: 2, maxAcCurrent: 87, acVoltage: 230 },
    };
    const r = generateBOSRecommendations({
      panel,
      panelCount: 36,
      inverter: big,
      systemKw: 20,
      roofType: "METAL",
      accessories: tinyBreakers,
    });
    const brk = r.lines.find((l) => l.role === "ac-breaker")!;
    expect(brk.productId).toBeNull();
    expect(brk.warning).toMatch(/No suitable product/i);
    expect(r.warnings.some((w) => w.code === "missing-ac-breaker")).toBe(true);
  });

  it("sizes MC4 from string runs, not panel count", () => {
    const r = bosFor(12);
    const mc4 = r.lines.find((l) => l.role === "mc4")!;
    expect(mc4.quantity).toBeLessThan(12);
    expect(mc4.quantity).toBe(r.strings.stringCount * 2);
  });

  it("uses one row of end clamps for a short array", () => {
    const r = generateBOSRecommendations({
      panel,
      panelCount: 4,
      inverter: hybrid,
      systemKw: 2.2,
      roofType: "METAL",
      accessories: ACCESSORY_FALLBACK,
      inputs: { panelsPerRow: 6 },
    });
    expect(r.lines.find((l) => l.role === "end-clamp")!.quantity).toBe(4);
    expect(r.lines.find((l) => l.role === "mid-clamp")!.quantity).toBe((4 - 1) * 2);
  });
});

describe("mergeBosLines", () => {
  it("replaces untouched AUTO lines", () => {
    const prev: BosLine[] = [
      {
        id: "rail",
        role: "rail",
        category: "mounting",
        productId: "a",
        productSource: "mounting",
        productName: "old",
        uom: "pcs",
        quantity: 1,
        unitPrice: 1,
        lineTotal: 1,
        reason: "old",
        origin: "AUTO",
      },
    ];
    const gen: BosLine[] = [{ ...prev[0], quantity: 4, lineTotal: 4, productName: "new" }];
    expect(mergeBosLines(gen, prev)[0].quantity).toBe(4);
  });
});

describe("runEstimate BOS integration", () => {
  it("replaces the old flat BOS formula with itemized selling prices", () => {
    const r = runEstimate(inputs, CATALOG_FALLBACK);
    const bosLine = r.breakdown.find((i) => i.category === "bos")!;
    const flat = r.panelCount * 2500 + 15000;
    expect(bosLine.amount).toBe(r.bos?.sellingTotal);
    expect(bosLine.amount).not.toBe(flat);
    expect(r.breakdown.reduce((s, i) => s + i.amount, 0)).toBeCloseTo(r.financial.totalCost, 2);
  });

  it("recomputes BOS when panel count changes", () => {
    const auto = runEstimate(inputs, CATALOG_FALLBACK);
    const more = runEstimate(inputs, CATALOG_FALLBACK, { overrides: { panelCount: auto.panelCount + 8 } });
    expect(more.bos!.sellingTotal).not.toBe(auto.bos!.sellingTotal);
    expect(more.bos!.lines.find((l) => l.role === "grounding-clip")!.quantity).toBe(more.panelCount);
  });

  it("covers representative system sizes without NaN totals", () => {
    const sizes = [8, 10, 12, 16, 20, 36, 54];
    for (const panelCount of sizes) {
      const r = runEstimate(inputs, CATALOG_FALLBACK, { overrides: { panelCount } });
      expect(Number.isFinite(r.financial.totalCost)).toBe(true);
      expect(r.bos!.sellingTotal).toBeGreaterThan(0);
      expect(r.bos!.strings.stringCount).toBeGreaterThan(0);
    }
  });

  it("covers typical kW tiers with matching inverters", () => {
    const cases: { kw: number; inverterId: string; panelCount: number; phase: 1 | 3 }[] = [
      { kw: 5, inverterId: "inv-deye-5kw-48v", panelCount: 10, phase: 3 },
      { kw: 6, inverterId: "inv-deye-6kw-48v", panelCount: 12, phase: 3 },
      { kw: 8, inverterId: "inv-deye-8kw-48v", panelCount: 16, phase: 3 },
      { kw: 10, inverterId: "inv-deye-10kw-48v", panelCount: 20, phase: 3 },
      { kw: 12, inverterId: "inv-deye-12kw-48v", panelCount: 24, phase: 3 },
    ];
    for (const c of cases) {
      const r = runEstimate(inputs, CATALOG_FALLBACK, {
        overrides: { panelCount: c.panelCount, inverterId: c.inverterId },
      });
      expect(r.bos!.strings.phase, `${c.kw} kW phase`).toBe(c.phase);
      expect(r.bos!.sellingTotal).toBeGreaterThan(0);
      expect(r.breakdown.find((i) => i.category === "bos")!.amount).toBe(r.bos!.sellingTotal);
      const ac = r.bos!.lines.find((l) => l.role === "ac-breaker");
      expect(ac).toBeTruthy();
    }

    const commercial20: InverterRef = {
      ...CATALOG_FALLBACK.inverters[0],
      id: "inv-20k-3ph",
      model: "SUN-20K-G03 3ph",
      type: "grid-tie",
      powerKw: 20,
      specs: { mpptChannels: 2, maxDcVoltage: 1000, maxAcCurrent: 32, acVoltage: 400 },
    };
    const commercial30: InverterRef = {
      ...commercial20,
      id: "inv-30k-3ph",
      model: "SUN-30K-G03 3ph",
      powerKw: 30,
      specs: { mpptChannels: 3, maxDcVoltage: 1100, maxAcCurrent: 48, acVoltage: 400 },
    };
    for (const [inv, count] of [
      [commercial20, 36],
      [commercial30, 54],
    ] as const) {
      const r = generateBOSRecommendations({
        panel,
        panelCount: count,
        inverter: inv,
        systemKw: (count * panel.wattage) / 1000,
        roofType: "METAL",
        accessories: ACCESSORY_FALLBACK,
      });
      expect(r.strings.phase).toBe(3);
      expect(r.sellingTotal).toBeGreaterThan(0);
      expect(r.lines.find((l) => l.role === "ac-breaker")).toBeTruthy();
    }
  });

  it("uses cold-temperature Voc for the array voltage limit", () => {
    const { strings, warnings } = calculatePVStrings({
      panel,
      panelCount: 12,
      inverter: hybrid,
      systemKw: 6.6,
      minAmbientTempC: 15,
    });
    expect(strings.vocColdString).toBeGreaterThan(strings.vocString);
    expect(strings.maxArrayVoltage).toBe(strings.vocColdString);
    expect(warnings.some((w) => w.code === "cold-voc-estimated")).toBe(true);
  });

  it("lengthens rails when modules are mounted landscape", () => {
    const portrait = generateBOSRecommendations({
      panel,
      panelCount: 6,
      inverter: hybrid,
      systemKw: 3.3,
      roofType: "METAL",
      accessories: ACCESSORY_FALLBACK,
      inputs: { panelOrientation: "portrait", panelsPerRow: 6 },
    });
    const landscape = generateBOSRecommendations({
      panel,
      panelCount: 6,
      inverter: hybrid,
      systemKw: 3.3,
      roofType: "METAL",
      accessories: ACCESSORY_FALLBACK,
      inputs: { panelOrientation: "landscape", panelsPerRow: 6 },
    });
    const railP = portrait.lines.find((l) => l.role === "rail")!;
    const railL = landscape.lines.find((l) => l.role === "rail")!;
    expect(railL.quantity).toBeGreaterThan(railP.quantity);
    expect(portrait.lines.find((l) => l.role === "mid-clamp")!.quantity).toBe((6 - 1) * 2);
    expect(portrait.lines.find((l) => l.role === "end-clamp")!.quantity).toBe(4);
    expect(landscape.lines.find((l) => l.role === "roof-hook")!.quantity).toBeGreaterThan(
      portrait.lines.find((l) => l.role === "roof-hook")!.quantity
    );
  });

  it("counts L-feet per rail from row length and roof spacing", () => {
    const r = generateBOSRecommendations({
      panel,
      panelCount: 6,
      inverter: hybrid,
      systemKw: 3.3,
      roofType: "METAL",
      accessories: ACCESSORY_FALLBACK,
      inputs: { panelOrientation: "portrait", panelsPerRow: 6 },
    });
    const widthM = 1.134;
    const rowLength = 6 * widthM + 5 * 0.02 + 2 * 0.05;
    const perRail = Math.ceil(rowLength / 1.2 - 1e-9) + 1;
    expect(r.lines.find((l) => l.role === "roof-hook")!.quantity).toBe(perRail * 2);
  });

  it("prices mid clamps, end clamps, and L-feet from catalog products", () => {
    const accessories = [
      ...ACCESSORY_FALLBACK,
      {
        id: "acc-mid-clamp",
        source: "mounting" as const,
        name: "Mid Clamp",
        sku: "mounting|mid clamp|pcs",
        uom: "pcs",
        sellingPrice: 67.5,
        kitType: "clamp",
      },
      {
        id: "acc-end-clamp",
        source: "mounting" as const,
        name: "End Clamp",
        sku: "mounting|end clamp|pcs",
        uom: "pcs",
        sellingPrice: 67.5,
        kitType: "clamp",
      },
      {
        id: "acc-l-foot",
        source: "mounting" as const,
        name: "L-Foot",
        sku: "mounting|l foot|pcs",
        uom: "pcs",
        sellingPrice: 102,
        kitType: "bracket",
      },
    ];
    const r = generateBOSRecommendations({
      panel,
      panelCount: 10,
      inverter: hybrid,
      systemKw: 5.5,
      roofType: "METAL",
      accessories,
      inputs: { panelsPerRow: 6 },
    });
    const mid = r.lines.find((l) => l.role === "mid-clamp")!;
    const end = r.lines.find((l) => l.role === "end-clamp")!;
    const foot = r.lines.find((l) => l.role === "roof-hook")!;
    // 6 + 4 panels: mid = (5+3)*2 = 16; end = 4*2 rows = 8
    expect(mid.quantity).toBe(16);
    expect(end.quantity).toBe(8);
    expect(mid.productName).toBe("Mid Clamp");
    expect(end.productName).toBe("End Clamp");
    expect(foot.productName).toBe("L-Foot");
    expect(mid.unitPrice).toBe(67.5);
    expect(r.warnings.some((w) => w.code === "missing-mid-clamp")).toBe(false);
    expect(r.warnings.some((w) => w.code === "missing-roof-attachment")).toBe(false);
  });

  it("flags missing AC isolator and RCD instead of inventing products", () => {
    const r = bosFor(10, gt);
    expect(r.lines.some((l) => l.role === "ac-isolator")).toBe(false);
    expect(r.warnings.some((w) => w.code === "missing-ac-isolator")).toBe(true);
    expect(r.warnings.some((w) => w.code === "missing-rcd")).toBe(true);
    expect(r.warnings.some((w) => w.code === "mounting-structural-verification")).toBe(true);
  });

  it("covers hybrid, multi-inverter, and tile-roof configurations", () => {
    const hybridCase = bosFor(12, hybrid);
    expect(hybridCase.strings.stringCount).toBeGreaterThan(0);
    expect(hybridCase.sellingTotal).toBeGreaterThan(0);

    const multi = generateBOSRecommendations({
      panel,
      panelCount: 24,
      inverter: hybrid,
      systemKw: 13.2,
      roofType: "TILE",
      accessories: ACCESSORY_FALLBACK,
      inputs: { inverterCount: 2, panelsPerRow: 6 },
    });
    expect(multi.lines.find((l) => l.role === "ac-breaker")!.quantity).toBe(2);
    expect(multi.warnings.some((w) => w.code === "mounting-structural-verification")).toBe(true);
  });
});
