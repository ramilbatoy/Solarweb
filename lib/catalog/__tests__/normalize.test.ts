import { describe, expect, it } from "vitest";
import {
  batteryForm,
  brandsMatch,
  catalogSku,
  compactSpec,
  inverterPhase,
  inverterAcPhase,
  compareByBrand,
  normalizeText,
  parseAh,
  parseCapacityKwh,
  parseMoney,
  parseSizeKw,
  parseVoltage,
  parseWattage,
  prettifySpecText,
  specTokens,
} from "@/lib/catalog/normalize";

describe("normalizeText", () => {
  it("trims, lowercases, and collapses punctuation", () => {
    expect(normalizeText("  Jinko  Tiger-Neo  ")).toBe("jinko tiger neo");
  });
});

describe("brandsMatch", () => {
  it("treats Alp / AlpSolar as the same brand", () => {
    expect(brandsMatch("AlpSolar", "ALP")).toBe(true);
  });
});

describe("catalogSku", () => {
  it("is stable for the same description + uom", () => {
    const a = catalogSku(["cable", "PV Cable 6mm2", "meter", "ABC"]);
    const b = catalogSku(["cable", "pv cable  6mm2", "meter", "abc"]);
    expect(a).toBe(b);
  });

  it("keeps roll vs meter as distinct skus", () => {
    const roll = catalogSku(["cable", "PV Cable 6mm2", "roll", "ABC"]);
    const meter = catalogSku(["cable", "PV Cable 6mm2", "meter", "ABC"]);
    expect(roll).not.toBe(meter);
  });
});

describe("parsers", () => {
  it("parses money and wattage", () => {
    expect(parseMoney("12,500.50")).toBe(12500.5);
    expect(parseWattage(550, "Jinko 550W")).toBe(550);
  });

  it("converts inverter SIZE watts to kW", () => {
    expect(parseSizeKw(12000, "")).toBe(12);
    expect(parseSizeKw(5, "Solis 5kW")).toBe(5);
  });

  it("parses battery kWh including spaced decimals", () => {
    expect(parseCapacityKwh("AlpSolar 16. 07kWh")).toBe(16.07);
    expect(parseCapacityKwh("Deye 51.2V 200Ah")).toBe(10.24);
  });
});

describe("parseVoltage", () => {
  it("reads a voltage glued to the Ah rating", () => {
    expect(parseVoltage("LVFU 12.8v100ah")).toBe(12.8);
    expect(parseVoltage("PHLSolar Powerwall 51.2v200ah")).toBe(51.2);
  });

  it("ignores an AC rating when a DC bus value is present", () => {
    expect(parseVoltage("Deye 3P 400V 12kw Hybrid LV Batt")).toBe(400);
    expect(parseVoltage("Hybrid 400V 48v batt")).toBe(48);
  });
});

describe("parseCapacityKwh", () => {
  it("converts Ah at the battery's own bus voltage, not a fixed 51.2V", () => {
    expect(parseCapacityKwh("LVFU 12.8v100ah")).toBe(1.28);
    expect(parseCapacityKwh("LVFU 12.8v200ah")).toBe(2.56);
    expect(parseCapacityKwh("LVFU 25.6v100ah")).toBe(2.56);
    expect(parseCapacityKwh("LVFU 25.6v200ah")).toBe(5.12);
  });

  it("snaps an approximate bus voltage to its nominal class", () => {
    expect(parseCapacityKwh("51v 314ah BNN battery")).toBe(16.08);
  });

  it("recovers from a missing 'a' in the Ah unit", () => {
    expect(parseCapacityKwh("CST Wheel mounted 51.2v324h")).toBe(16.59);
  });

  it("defaults to the 48V class when no voltage is stated", () => {
    expect(parseCapacityKwh("Calidad 280AH regular not IP65")).toBe(14.34);
  });
});

describe("identity helpers", () => {
  it("compacts spacing and unit typos so the same model compares equal", () => {
    expect(compactSpec("Powerwall 51.2V 100AH")).toBe(compactSpec("Powerwall 51.2v100ah"));
    expect(compactSpec("Wheel Mounted 51.2V 324AH")).toBe(compactSpec("Wheel mounted 51.2v324h"));
  });

  it("keeps different Ah ratings apart", () => {
    expect(parseAh("Powerwall 51.2V 100AH")).toBe(100);
    expect(parseAh("Powerwall 51.2V 200AH")).toBe(200);
    expect(parseAh("Deye Hybrid 6kw 1ph")).toBeNull();
  });

  it("separates enclosure forms", () => {
    expect(batteryForm("LVFU Powerwall 51.2v100ah")).toBe("powerwall");
    expect(batteryForm("LVFU Stackable 51.2v100ah")).toBe("stackable");
    expect(batteryForm("PHLSolar Wall/Wheel type 51.2v280ah")).toBe(
      batteryForm("PHLSolar Wall/Wheel 51.2V 280AH")
    );
  });

  it("detects single vs three phase", () => {
    expect(inverterPhase("Deye Hybrid 12kw 1ph")).toBe(1);
    expect(inverterPhase("Deye Hybrid 12kW 3ph")).toBe(3);
    expect(inverterPhase("Deye 3P 400V 12kw Hybrid LV Batt")).toBe(3);
    expect(inverterPhase("SRNE Hybrid 6kw")).toBeNull();
  });

  it("defaults unlabelled inverters to single-phase and honors LP1/LP3", () => {
    expect(inverterAcPhase({ model: "Hybrid 8kW", type: "hybrid" })).toBe(1);
    expect(inverterAcPhase({ model: "SUN-6K-SG04LP1", type: "hybrid" })).toBe(1);
    expect(inverterAcPhase({ model: "SUN-6K-SG04LP3", type: "hybrid" })).toBe(3);
    expect(inverterAcPhase({ model: "Hybrid 12kW 1ph", type: "hybrid" })).toBe(1);
  });

  it("sorts catalog rows by brand then model", () => {
    const rows = [
      { brand: "SRNE", model: "B" },
      { brand: "Deye", model: "Hybrid 8kW" },
      { brand: "Deye", model: "Hybrid 6kW" },
    ];
    expect([...rows].sort(compareByBrand).map((r) => `${r.brand} ${r.model}`)).toEqual([
      "Deye Hybrid 6kW",
      "Deye Hybrid 8kW",
      "SRNE B",
    ]);
  });

  it("tokenizes specs for subset comparison, ignoring filler words", () => {
    expect(specTokens("Wall/Wheel type 51.2V 280AH")).toEqual(["wall", "wheel", "51.2v", "280ah"]);
    expect(specTokens("Wheel mounted 324h")).toContain("324ah");
  });
});

describe("prettifySpecText", () => {
  it("normalizes unit casing and spacing", () => {
    expect(prettifySpecText("Powerwall 51.2v100ah")).toBe("Powerwall 51.2V 100AH");
    expect(prettifySpecText("Hybrid 6kw 1ph")).toBe("Hybrid 6kW 1ph");
    expect(prettifySpecText("620w panel")).toBe("620W panel");
    expect(prettifySpecText("16. 07kWh 314ah")).toBe("16.07kWh 314AH");
  });
});
