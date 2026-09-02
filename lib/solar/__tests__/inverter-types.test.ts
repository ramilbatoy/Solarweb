import { describe, expect, it } from "vitest";
import { CATALOG_FALLBACK } from "@/lib/catalog/fallback";
import { pickInverter } from "@/lib/solar/cost";
import {
  inverterMatchesSystemType,
  inverterTypeCategory,
  proposalInverterPool,
  suitedSystemTypesForInputs,
  systemTypeToInverterFilter,
} from "@/lib/solar/inverter-types";
import { runEstimate } from "@/lib/solar/estimate";
import type { CalculatorInputs } from "@/types";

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

describe("inverter type helpers", () => {
  it("maps calculator system types to proposal filters", () => {
    expect(systemTypeToInverterFilter("GRID_TIE")).toBe("all");
    expect(systemTypeToInverterFilter("HYBRID")).toBe("hybrid");
    expect(systemTypeToInverterFilter("OFF_GRID")).toBe("off-grid");
  });

  it("classifies grid-tie, on-grid, and hybrid inverters", () => {
    expect(inverterTypeCategory({ type: "grid-tie", model: "10kW Grid-tie" })).toBe("grid-tie");
    expect(inverterTypeCategory({ type: "hybrid", model: "Hybrid 6kW" })).toBe("hybrid");
    expect(inverterTypeCategory({ type: "off-grid", model: "Sonar 6kW Off-grid" })).toBe("off-grid");
    expect(inverterTypeCategory({ type: "hybrid", model: "6kW 1ph Hybrid On-grid" })).toBe("hybrid");
    expect(inverterTypeCategory({ type: "hybrid", model: "6kW 1ph Hybrid Off-grid" })).toBe("off-grid");
    expect(inverterTypeCategory({ type: "grid-tie", model: "HPS-5000D On-grid 1ph" })).toBe("on-grid");
  });

  it("matches on-grid string inverters to GRID_TIE, not HYBRID", () => {
    const onGridString = { type: "grid-tie", model: "HPS-5000D On-grid 1ph" };
    expect(inverterMatchesSystemType(onGridString, "GRID_TIE")).toBe(true);
    expect(inverterMatchesSystemType(onGridString, "HYBRID")).toBe(false);
  });

  it("matches Hybrid On-grid SKUs to HYBRID (battery-capable), not GRID_TIE", () => {
    const hybridOnGrid = { type: "hybrid", model: "6kW 1ph Hybrid On-grid" };
    expect(inverterMatchesSystemType(hybridOnGrid, "HYBRID")).toBe(true);
    expect(inverterMatchesSystemType(hybridOnGrid, "GRID_TIE")).toBe(false);
    expect(inverterMatchesSystemType(hybridOnGrid, "OFF_GRID")).toBe(true);
  });

  it("matches inverters to calculator Step 5 system type", () => {
    const grid = { type: "grid-tie", model: "10kW Grid-tie" };
    const hybrid = { type: "hybrid", model: "Hybrid 6kW" };
    const off = { type: "off-grid", model: "Off-grid 6kW" };

    expect(inverterMatchesSystemType(grid, "GRID_TIE")).toBe(true);
    expect(inverterMatchesSystemType(hybrid, "GRID_TIE")).toBe(false);
    expect(inverterMatchesSystemType(hybrid, "HYBRID")).toBe(true);
    expect(inverterMatchesSystemType(off, "OFF_GRID")).toBe(true);
    expect(inverterMatchesSystemType(hybrid, "OFF_GRID")).toBe(true);
  });
});

describe("pickInverter by system type", () => {
  it("prefers hybrid inverters for HYBRID systems", () => {
    const { inverter } = pickInverter(5, 6, "HYBRID", CATALOG_FALLBACK);
    expect(inverter.type).toBe("hybrid");
  });

  it("prefers grid-tie inverters for GRID_TIE systems", () => {
    const gridCatalog = {
      ...CATALOG_FALLBACK,
      inverters: [
        { id: "gt-6", brand: "Solax", model: "6kW Grid-tie", type: "grid-tie", powerKw: 6, voltage: 48, pricePhp: 27000 },
        ...CATALOG_FALLBACK.inverters,
      ],
    };
    const { inverter } = pickInverter(5, 4, "GRID_TIE", gridCatalog);
    expect(inverter.type).toBe("grid-tie");
  });

  it("keeps hybrid architecture when only smaller hybrids exist (does not switch to grid-tie)", () => {
    const catalog = {
      panels: CATALOG_FALLBACK.panels,
      batteries: CATALOG_FALLBACK.batteries,
      inverters: [
        {
          id: "hy-3",
          brand: "Goodwe",
          model: "GW3000-ES-20 HYB 1ph 3kW",
          type: "hybrid",
          powerKw: 3,
          voltage: 48,
          pricePhp: 45000,
        },
        {
          id: "gt-25",
          brand: "Hypontech",
          model: "HPT-25KL On-grid 3ph LV",
          type: "grid-tie",
          powerKw: 25,
          voltage: 48,
          pricePhp: 127000,
        },
      ],
    };
    const { inverter, oversized } = pickInverter(10, 8, "HYBRID", catalog);
    expect(inverter.id).toBe("hy-3");
    expect(inverterMatchesSystemType(inverter, "HYBRID")).toBe(true);
    expect(oversized).toBe(true);
  });

  it("prefers a 1ph inverter over a 3ph unit when both meet the target", () => {
    const catalog = {
      panels: CATALOG_FALLBACK.panels,
      batteries: CATALOG_FALLBACK.batteries,
      inverters: [
        {
          id: "hy-8-3ph",
          brand: "Deye",
          model: "Hybrid 8kW 3ph",
          type: "hybrid",
          powerKw: 8,
          voltage: 48,
          pricePhp: 50000,
        },
        {
          id: "hy-8-1ph",
          brand: "Goodwe",
          model: "Hybrid 8kW 1ph",
          type: "hybrid",
          powerKw: 8,
          voltage: 48,
          pricePhp: 75000,
        },
      ],
    };
    const { inverter } = pickInverter(5, 6, "HYBRID", catalog);
    expect(inverter.id).toBe("hy-8-1ph");
  });

  it("uses 3ph when no 1ph inverter meets the target kW", () => {
    const catalog = {
      panels: CATALOG_FALLBACK.panels,
      batteries: CATALOG_FALLBACK.batteries,
      inverters: [
        {
          id: "hy-3-1ph",
          brand: "Goodwe",
          model: "Hybrid 3kW 1ph",
          type: "hybrid",
          powerKw: 3,
          voltage: 48,
          pricePhp: 45000,
        },
        {
          id: "hy-12-3ph",
          brand: "Deye",
          model: "Hybrid 12kW 3ph",
          type: "hybrid",
          powerKw: 12,
          voltage: 48,
          pricePhp: 126000,
        },
      ],
    };
    const { inverter } = pickInverter(10, 8, "HYBRID", catalog);
    expect(inverter.id).toBe("hy-12-3ph");
  });
});

describe("runEstimate respects system type", () => {
  it("recommends hybrid inverter for HYBRID input", () => {
    const result = runEstimate(baseInputs, CATALOG_FALLBACK);
    expect(result.inputs.systemType).toBe("HYBRID");
    expect(inverterMatchesSystemType(result.recommendedInverter, "HYBRID")).toBe(true);
  });

  it("recommends grid-compatible inverter for GRID_TIE input", () => {
    const gridCatalog = {
      ...CATALOG_FALLBACK,
      inverters: [
        {
          id: "gt-6",
          brand: "Solax",
          model: "6kW Grid-tie",
          type: "grid-tie",
          powerKw: 6,
          voltage: 48,
          pricePhp: 27000,
        },
        ...CATALOG_FALLBACK.inverters,
      ],
    };
    const result = runEstimate(
      { ...baseInputs, systemType: "GRID_TIE", batteryPreference: "none" },
      gridCatalog
    );
    expect(inverterMatchesSystemType(result.recommendedInverter, "GRID_TIE")).toBe(true);
  });

  it("picks a grid-tie inverter from the fallback catalog for GRID_TIE", () => {
    const result = runEstimate(
      { ...baseInputs, systemType: "GRID_TIE", batteryPreference: "none" },
      CATALOG_FALLBACK
    );
    expect(inverterMatchesSystemType(result.recommendedInverter, "GRID_TIE")).toBe(true);
    expect(result.recommendedInverter.type).toBe("grid-tie");
  });

  it("re-picks a Step 5-compatible inverter when the forced id is outside the pool", () => {
    const mixed = {
      ...CATALOG_FALLBACK,
      inverters: [
        {
          id: "gt-6",
          brand: "Solax",
          model: "6kW Grid-tie",
          type: "grid-tie",
          powerKw: 6,
          voltage: 48,
          pricePhp: 27000,
        },
        ...CATALOG_FALLBACK.inverters,
      ],
    };
    const hybridPool = mixed.inverters.filter((i) => inverterMatchesSystemType(i, "HYBRID"));
    const result = runEstimate(baseInputs, mixed, {
      overrides: { inverterId: "gt-6" },
      inverterPool: hybridPool,
    });
    expect(result.recommendedInverter.id).not.toBe("gt-6");
    expect(inverterMatchesSystemType(result.recommendedInverter, "HYBRID")).toBe(true);
  });
});

describe("proposal inverter pools", () => {
  const mixedCatalog = {
    ...CATALOG_FALLBACK,
    inverters: [
      {
        id: "gt-6",
        brand: "Solax",
        model: "6kW Grid-tie",
        type: "grid-tie",
        powerKw: 6,
        voltage: 48,
        pricePhp: 27000,
      },
      ...CATALOG_FALLBACK.inverters,
    ],
  };

  it("calculator flow limits to Step 5 system type", () => {
    const pool = proposalInverterPool(mixedCatalog.inverters, baseInputs, "calculator");
    expect(pool.every((i) => inverterMatchesSystemType(i, "HYBRID"))).toBe(true);
    expect(pool.some((i) => i.type === "grid-tie")).toBe(false);
  });

  it("does not infer GRID_TIE from omitted net metering when a battery is wanted", () => {
    const omitted = { ...baseInputs };
    delete omitted.netMetering;
    expect(suitedSystemTypesForInputs(omitted)).not.toContain("GRID_TIE");
    expect(suitedSystemTypesForInputs({ ...baseInputs, netMetering: false })).not.toContain(
      "GRID_TIE"
    );
  });

  it("quick estimate includes all architectures suited to client data", () => {
    const suited = suitedSystemTypesForInputs(baseInputs);
    expect(suited).toContain("HYBRID");
    expect(suited).toContain("GRID_TIE");

    const pool = proposalInverterPool(mixedCatalog.inverters, baseInputs, "quick");
    expect(pool.some((i) => i.type === "grid-tie")).toBe(true);
    expect(pool.some((i) => i.type === "hybrid")).toBe(true);
  });

  it("calculator GRID_TIE pool excludes hybrid SKUs including Hybrid On-grid", () => {
    const inverters = [
      {
        id: "gt-6",
        brand: "Solax",
        model: "6kW Grid-tie",
        type: "grid-tie" as const,
        powerKw: 6,
        voltage: 48,
        pricePhp: 27000,
      },
      {
        id: "hy-on",
        brand: "Livoltek",
        model: "6kW 1ph Hybrid On-grid",
        type: "hybrid" as const,
        powerKw: 6,
        voltage: 48,
        pricePhp: 41000,
      },
      {
        id: "on-str",
        brand: "Hypontech",
        model: "HPS-5000D On-grid 1ph",
        type: "grid-tie" as const,
        powerKw: 5,
        voltage: 48,
        pricePhp: 22000,
      },
    ];
    const pool = proposalInverterPool(
      inverters,
      { ...baseInputs, systemType: "GRID_TIE", batteryPreference: "none" },
      "calculator"
    );
    expect(pool.some((i) => i.id === "gt-6")).toBe(true);
    expect(pool.some((i) => i.id === "on-str")).toBe(true);
    expect(pool.some((i) => i.id === "hy-on")).toBe(false);
  });
});
