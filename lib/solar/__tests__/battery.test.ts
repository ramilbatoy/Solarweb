import { describe, expect, it } from "vitest";
import { pickBattery, type CatalogProducts } from "@/lib/solar/cost";
import type { BatteryRef } from "@/types";

function battery(partial: Partial<BatteryRef> & { id: string; capacityKwh: number; pricePhp: number }): BatteryRef {
  return {
    brand: "Test",
    model: partial.id,
    chemistry: "LiFePO4",
    voltage: 51,
    ...partial,
  } as BatteryRef;
}

function catalogWith(batteries: BatteryRef[]): CatalogProducts {
  return { panels: [], inverters: [], batteries };
}

describe("pickBattery — best 2-unit preference", () => {
  // need = (dailyKwh/24) * backupHours = (24/24) * 8 = 8 kWh usable
  const backupHours = 8;
  const dailyKwh = 24;

  it("prefers a modular 2-unit pack when reasonably priced", () => {
    const catalog = catalogWith([
      battery({ id: "small", capacityKwh: 5, pricePhp: 40000 }), // 2× = 8.5 usable @ ₱80k
      battery({ id: "large", capacityKwh: 10, pricePhp: 75000 }), // 1× = 8.5 usable @ ₱75k
    ]);
    const pick = pickBattery(backupHours, dailyKwh, 48, catalog);
    expect(pick).not.toBeNull();
    expect(pick!.units).toBe(2);
    expect(pick!.battery.id).toBe("small");
    expect(pick!.usableKwh).toBeGreaterThanOrEqual(pick!.neededUsableKwh);
  });

  it("falls back to a single unit when the 2-unit pack is disproportionately expensive", () => {
    const catalog = catalogWith([
      battery({ id: "big", capacityKwh: 10, pricePhp: 40000 }), // 1× meets need @ ₱40k
      battery({ id: "smallpricey", capacityKwh: 4.8, pricePhp: 50000 }), // 2× = ₱100k
    ]);
    // Cheapest 2-unit meeting need is 2× big = ₱80k > 40k * 1.75 → keep single.
    const pick = pickBattery(backupHours, dailyKwh, 48, catalog);
    expect(pick).not.toBeNull();
    expect(pick!.units).toBe(1);
    expect(pick!.battery.id).toBe("big");
  });

  it("respects preferTwoUnits=false (lowest cost regardless of unit count)", () => {
    const catalog = catalogWith([
      battery({ id: "small", capacityKwh: 5, pricePhp: 40000 }),
      battery({ id: "large", capacityKwh: 10, pricePhp: 75000 }),
    ]);
    const pick = pickBattery(backupHours, dailyKwh, 48, catalog, undefined, undefined, false);
    expect(pick!.units).toBe(1);
    expect(pick!.battery.id).toBe("large");
  });

  it("honors a forced unit count without applying the 2-unit preference", () => {
    const catalog = catalogWith([
      battery({ id: "large", capacityKwh: 10, pricePhp: 75000 }),
    ]);
    const pick = pickBattery(backupHours, dailyKwh, 48, catalog, undefined, {
      batteryId: "large",
      units: 3,
    });
    expect(pick!.units).toBe(3);
  });
});
