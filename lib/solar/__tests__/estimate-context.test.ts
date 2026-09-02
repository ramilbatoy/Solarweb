import { mergeConstantsFromDb, defaultConstants } from "@/lib/solar/estimate-constants";
import { describe, it, expect } from "vitest";

describe("mergeConstantsFromDb", () => {
  it("overrides defaults with DB rows", () => {
    const merged = mergeConstantsFromDb([
      { key: "performanceRatio", value: 0.82 },
      { key: "laborPct", value: 0.18 },
      { key: "unknownKey", value: 999 },
    ]);

    expect(merged.performanceRatio).toBe(0.82);
    expect(merged.laborPct).toBe(0.18);
    expect(merged.laborPerKw).toBe(defaultConstants().laborPerKw);
    expect(merged.panelWattageDefault).toBe(defaultConstants().panelWattageDefault);
  });

  it("parses string numeric values", () => {
    const merged = mergeConstantsFromDb([
      { key: "permitsFees", value: "20000" },
    ]);
    expect(merged.permitsFees).toBe(20000);
  });
});
