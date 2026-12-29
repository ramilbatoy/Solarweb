import { describe, expect, it } from "vitest";
import { assessBosProductCompatibility } from "@/lib/bos/compatibility";
import type { BosAccessoryRef, StringArrangement } from "@/types/bos";

const strings: StringArrangement = {
  panelCount: 12,
  panelsPerString: 6,
  stringCount: 2,
  mpptCount: 2,
  stringsPerMppt: 1,
  vocString: 300,
  vocColdString: 320,
  vmpString: 250,
  iscString: 14,
  impString: 13,
  maxArrayVoltage: 320,
  phase: 1,
  acVoltage: 230,
  acCurrent: 26,
  designDcCurrent: 17.5,
  designAcCurrent: 32.5,
  fusingRequired: false,
};

function acc(name: string, extra: Partial<BosAccessoryRef> = {}): BosAccessoryRef {
  return {
    id: name,
    source: "cable",
    name,
    sku: name,
    uom: "pcs",
    sellingPrice: 100,
    cableType: "breaker",
    ...extra,
  };
}

describe("assessBosProductCompatibility", () => {
  it("rejects an undersized AC breaker", () => {
    const result = assessBosProductCompatibility({
      role: "ac-breaker",
      product: acc("AC MCB 20A"),
      strings,
    });
    expect(result.status).toBe("incompatible");
    expect(result.warning).toMatch(/below the AC design current/);
  });

  it("accepts the next AC breaker at or above design current", () => {
    const result = assessBosProductCompatibility({
      role: "ac-breaker",
      product: acc("AC MCB YCB7-63N 2P 16A/20A/25/32A/40A"),
      strings,
    });
    expect(result.status).toBe("compatible");
  });

  it("rejects a DC SPD below cold string voltage", () => {
    const result = assessBosProductCompatibility({
      role: "dc-spd",
      product: acc("DC SPD 20/40KA 275V", { cableType: "spd" }),
      strings,
    });
    expect(result.status).toBe("incompatible");
  });

  it("marks a DC SPD with no voltage as unverified", () => {
    const result = assessBosProductCompatibility({
      role: "dc-spd",
      product: acc("DC SPD 20/40KA", { cableType: "spd" }),
      strings,
    });
    expect(result.status).toBe("unverified");
  });
});
