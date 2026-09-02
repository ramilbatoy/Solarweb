import { describe, expect, it } from "vitest";
import { pickBattery, type CatalogProducts } from "@/lib/solar/cost";
import { selectInverterSize, voltageClass, systemSizeKw } from "@/lib/solar/sizing";
import type { BatteryRef } from "@/types";

function battery(over: Partial<BatteryRef> & { id: string }): BatteryRef {
  return {
    brand: "Test",
    model: over.id,
    capacityKwh: 5.12,
    chemistry: "LiFePO4",
    voltage: 48,
    pricePhp: 50000,
    specs: {},
    ...over,
  } as BatteryRef;
}

const catalog = (batteries: BatteryRef[]): CatalogProducts =>
  ({ panels: [], inverters: [], batteries }) as CatalogProducts;

describe("pickBattery voltage compatibility", () => {
  it("never puts a 12V pack on a 48V bus when a 48V option exists", () => {
    const cheap12v = battery({ id: "12v", voltage: 12, capacityKwh: 1.28, pricePhp: 13200 });
    const pack48v = battery({ id: "48v", voltage: 48, capacityKwh: 10.24, pricePhp: 85200 });

    const pick = pickBattery(8, 30, 48, catalog([cheap12v, pack48v]));

    expect(pick).not.toBeNull();
    expect(voltageClass(pick!.battery.voltage)).toBe(48);
  });

  it("sizes units so usable energy covers the requested backup", () => {
    const pack = battery({ id: "48v", voltage: 48, capacityKwh: 5.12, pricePhp: 49200 });
    const pick = pickBattery(8, 24, 48, catalog([pack]), 0.85);

    const needed = (24 / 24) * 8;
    expect(pick!.usableKwh).toBeGreaterThanOrEqual(needed);
    expect(pick!.usableKwh).toBeCloseTo(pick!.units * 5.12 * 0.85, 6);
    expect(pick!.totalPrice).toBe(pick!.units * 49200);
  });

  it("returns nothing when the client removed the battery", () => {
    const pack = battery({ id: "48v" });
    expect(pickBattery(8, 30, 48, catalog([pack]), 0.85, { batteryId: "none" })).toBeNull();
    expect(pickBattery(0, 30, 48, catalog([pack]))).toBeNull();
  });
});

describe("selectInverterSize", () => {
  it("keeps residential targets unchanged", () => {
    expect(selectInverterSize(5, 4)).toBe(6);
    expect(selectInverterSize(8, 6)).toBe(10);
  });

  it("scales past 20kW instead of clamping", () => {
    expect(selectInverterSize(30, 30)).toBe(40);
    expect(selectInverterSize(60, 60)).toBe(75);
  });
});

describe("systemSizeKw", () => {
  it("converts panel watts to kW", () => {
    expect(systemSizeKw(16, 620)).toBeCloseTo(9.92, 10);
    expect(systemSizeKw(0, 620)).toBe(0);
  });
});
