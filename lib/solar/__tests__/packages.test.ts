import { describe, expect, it } from "vitest";
import { CATALOG_FALLBACK } from "@/lib/catalog/fallback";
import { buildSolarPackages } from "@/lib/solar/packages";

describe("buildSolarPackages", () => {
  it("builds six tiers with positive costs from catalog", () => {
    const packages = buildSolarPackages(CATALOG_FALLBACK);
    expect(packages).toHaveLength(6);
    for (const pkg of packages) {
      expect(pkg.systemKw).toBeGreaterThan(0);
      expect(pkg.panelCount).toBeGreaterThan(0);
      expect(pkg.estimatedCost).toBeGreaterThan(0);
      expect(pkg.inverterBrand).toBeTruthy();
    }
  });

  it("scales cost with system size", () => {
    const packages = buildSolarPackages(CATALOG_FALLBACK);
    const starter = packages[0];
    const estate = packages[packages.length - 1];
    expect(estate.estimatedCost).toBeGreaterThan(starter.estimatedCost);
    expect(estate.panelCount).toBeGreaterThan(starter.panelCount);
  });
});
