import { describe, expect, it } from "vitest";
import {
  pickActivePrice,
  resolvePricingMode,
  stripSupplierPrice,
  toActivePricePhp,
} from "@/lib/pricing/active-price";

describe("resolvePricingMode", () => {
  it("defaults to selling for everyone", () => {
    expect(resolvePricingMode("ADMIN")).toBe("selling");
    expect(resolvePricingMode("USER", "selling")).toBe("selling");
    expect(resolvePricingMode(undefined, "supplier")).toBe("selling");
  });

  it("ignores supplier mode from non-admins", () => {
    expect(resolvePricingMode("USER", "supplier")).toBe("selling");
    expect(resolvePricingMode(null, "supplier")).toBe("selling");
  });

  it("allows supplier mode only for admins", () => {
    expect(resolvePricingMode("ADMIN", "supplier")).toBe("supplier");
  });
});

describe("pickActivePrice", () => {
  it("uses selling price by default", () => {
    expect(pickActivePrice(1200, 800, "selling")).toBe(1200);
  });

  it("uses supplier price in supplier mode when present", () => {
    expect(pickActivePrice(1200, 800, "supplier")).toBe(800);
  });

  it("falls back to selling when supplier is missing", () => {
    expect(pickActivePrice(1200, 0, "supplier")).toBe(1200);
    expect(pickActivePrice(1200, null, "supplier")).toBe(1200);
  });
});

describe("toActivePricePhp", () => {
  it("maps DB selling/supplier onto the engine pricePhp field", () => {
    expect(toActivePricePhp({ pricePhp: 100, supplierPrice: 70 }, "selling")).toBe(100);
    expect(toActivePricePhp({ pricePhp: 100, supplierPrice: 70 }, "supplier")).toBe(70);
  });
});

describe("stripSupplierPrice", () => {
  it("removes supplierPrice unless includeSupplier is true", () => {
    const row = { id: "1", pricePhp: 100, supplierPrice: 70 };
    expect(stripSupplierPrice(row, false)).toEqual({ id: "1", pricePhp: 100 });
    expect(stripSupplierPrice(row, true)).toEqual(row);
  });
});
