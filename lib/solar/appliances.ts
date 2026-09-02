import type { ApplianceInput, ApplianceCompatibility } from "@/types";

const DEFAULT_APPLIANCES: ApplianceInput[] = [
  { name: "Refrigerator", watts: 150, hours: 24 },
  { name: "LED Lights (10 bulbs)", watts: 100, hours: 6 },
  { name: "TV", watts: 120, hours: 5 },
  { name: "Fans (2×)", watts: 150, hours: 8 },
  { name: "1HP Aircon", watts: 1200, hours: 8 },
];

export function checkApplianceCompatibility(
  appliances: ApplianceInput[] | undefined,
  inverterKw: number
): ApplianceCompatibility[] {
  const list = appliances?.length ? appliances : DEFAULT_APPLIANCES;
  const inverterWatts = inverterKw * 1000;
  const surgeFactor = 1.5;

  return list.map((app) => {
    const surgeWatts = app.watts * surgeFactor;
    const compatible = surgeWatts <= inverterWatts;
    return {
      name: app.name,
      watts: app.watts,
      compatible,
      note: compatible
        ? `Runs within ${inverterKw}kW inverter capacity`
        : `May exceed inverter surge capacity (${Math.round(surgeWatts)}W surge)`,
    };
  });
}

export function loadFromAppliances(appliances: ApplianceInput[]): number {
  return appliances.reduce((sum, a) => sum + (a.watts * a.hours) / 1000, 0);
}
