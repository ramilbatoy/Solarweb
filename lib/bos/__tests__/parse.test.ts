import { describe, expect, it } from "vitest";
import { parseAccessory, parseCompactBreaker } from "@/lib/bos/parse";
import type { BosAccessoryRef } from "@/types/bos";

function acc(name: string, extra: Partial<BosAccessoryRef> = {}): BosAccessoryRef {
  return {
    id: name,
    source: extra.source ?? "cable",
    name,
    sku: name,
    uom: extra.uom ?? "pcs",
    sellingPrice: extra.sellingPrice ?? 1,
    ...extra,
  };
}

describe("parseCompactBreaker", () => {
  it("decodes glued pole+amp catalog shorthand", () => {
    expect(parseCompactBreaker("216A")).toEqual({ poles: 2, amps: 16 });
    expect(parseCompactBreaker("363A")).toEqual({ poles: 3, amps: 63 });
    expect(parseCompactBreaker("2100A")).toEqual({ poles: 2, amps: 100 });
  });

  it("leaves a genuine 160A rating to the standard parser (not 1P 60A)", () => {
    expect(parseCompactBreaker("160A")).toBeNull();
  });
});

describe("parseAccessory", () => {
  it("reads rail length", () => {
    const p = parseAccessory(acc("Aluminum Railing 3.5m", { source: "mounting", kitType: "railing" }));
    expect(p.kind).toBe("rail");
    expect(p.lengthM).toBe(3.5);
  });

  it("does not treat wrenches as clamps", () => {
    expect(parseAccessory(acc("Mid Clamp Wrench", { kitType: "clamp" })).kind).toBe("tool");
    expect(parseAccessory(acc("End Clamp Wrench", { kitType: "clamp" })).isTool).toBe(true);
    expect(parseAccessory(acc("L-Foot Wrench", { kitType: "bracket" })).kind).toBe("tool");
  });

  it("classifies installable mid clamps, end clamps, and L-feet", () => {
    expect(parseAccessory(acc("Mid Clamp", { source: "mounting", kitType: "clamp" })).kind).toBe("mid-clamp");
    expect(parseAccessory(acc("End Clamp", { source: "mounting", kitType: "clamp" })).kind).toBe("end-clamp");
    expect(parseAccessory(acc("L-Foot", { source: "mounting", kitType: "bracket" })).kind).toBe("l-foot");
  });

  it("parses multi-rating DC MCBs", () => {
    const p = parseAccessory(acc("DC MCB YCB8-63PV 2P 16A/20A/25/32A/40A"));
    expect(p.kind).toBe("dc-breaker");
    expect(p.poles).toBe(2);
    expect(p.currentRatingsA).toEqual([16, 20, 25, 32, 40]);
  });

  it("parses PV cable size and meter UOM", () => {
    const p = parseAccessory(
      acc("TUV approved 1*6mm2 solar cable 1500V", { uom: "meter", cableType: "cable", sizeGauge: "6mm2" })
    );
    expect(p.kind).toBe("pv-cable");
    expect(p.mm2).toBe(6);
    expect(p.cores).toBe(1);
  });

  it("classifies THHN as AC cable", () => {
    const p = parseAccessory(acc("5.5mm2 THHN Black or Red Per Meter", { source: "mounting", uom: "meter" }));
    expect(p.kind).toBe("ac-cable");
    expect(p.mm2).toBe(5.5);
  });

  it("parses an explicit 160A MCCB as 160 A", () => {
    const p = parseAccessory(acc("AC MCCB 160A"));
    expect(p.currentRatingsA).toContain(160);
    expect(p.currentRatingsA).not.toContain(60);
  });

  it("reads DC SPD voltage", () => {
    const p = parseAccessory(acc("DC SPD 216KA 600V", { cableType: "spd" }));
    expect(p.kind).toBe("dc-spd");
    expect(p.voltageV).toBe(600);
  });

  it("parses combiner input count", () => {
    const p = parseAccessory(acc("PV Combiner 4-string"));
    expect(p.kind).toBe("combiner");
    expect(p.inputCount).toBe(4);
  });

  it("classifies a PV isolation switch as an isolator even when 'MC4' is in the name", () => {
    const p = parseAccessory(acc("PV Isolation Switch YCISC8-32XPV E2 MC4"));
    expect(p.kind).toBe("isolator");
  });

  it("still classifies a plain MC4 connector as mc4", () => {
    expect(parseAccessory(acc("MC4-1000V")).kind).toBe("mc4");
    expect(parseAccessory(acc("MC-4 1500V 30A Black")).kind).toBe("mc4");
  });

  it("classifies AC isolators and residual-current devices", () => {
    expect(parseAccessory(acc("AC Isolator 40A 2P")).kind).toBe("ac-isolator");
    expect(parseAccessory(acc("RCBO 40A 2P")).kind).toBe("rcbo");
    expect(parseAccessory(acc("RCD 40A 30mA")).kind).toBe("rcd");
  });
});
