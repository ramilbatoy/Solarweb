import { describe, expect, it } from "vitest";
import { classifyInverterType } from "@/lib/catalog/import";
import { INVERTER_TYPE_TOKENS, specTokens } from "@/lib/catalog/normalize";

describe("classifyInverterType", () => {
  it("treats the HOOG series as hybrid", () => {
    expect(classifyInverterType("Megarevo 6KW HOOG Inverter")).toBe("hybrid");
  });

  it("still separates off-grid, hybrid and grid-tie", () => {
    expect(classifyInverterType("Luxpower Sonar 6kw Offgrid")).toBe("off-grid");
    expect(classifyInverterType("GW3000-ES-20 Goodwe HYB 1ph 3kw")).toBe("hybrid");
    expect(classifyInverterType("Solax inverter 10kw Gridtie")).toBe("grid-tie");
  });
});

describe("specTokens", () => {
  it("drops filler and canonicalizes compound architecture words", () => {
    expect(specTokens("Solax Inverter 6kW Gridtie")).toEqual(["solax", "6kw", "gridtie"]);
    expect(specTokens("6kW Grid-tie")).toEqual(["6kw", "gridtie"]);
  });

  it("expands the kilo shorthand so GW6K lines up with GW6000", () => {
    expect(specTokens("Hybrid GW6K 6kW 1ph")).toContain("gw6000");
    expect(specTokens("GW6000-ES-20 HYB 1ph 6kW")).toContain("gw6000");
  });

  it("leaves a decimal rating alone", () => {
    expect(specTokens("SUN-3.6K-SG03LP1")).toContain("3.6k");
  });

  it("reduces the same unit to the same tokens once type words are dropped", () => {
    const drop = [...INVERTER_TYPE_TOKENS, "goodwe"];
    expect(specTokens("GW3000-XS-11 Goodwe Grid-Tied 1ph 3kW", drop)).toEqual(
      specTokens("GW3000-XS-11 GT 1ph 3kW", drop)
    );
  });

  it("keeps genuinely different units apart", () => {
    const drop = [...INVERTER_TYPE_TOKENS, "livoltek"];
    expect(specTokens("10kW Grid-tied Zero Export", drop)).not.toEqual(
      specTokens("10kW 1ph GT", drop)
    );
  });
});
