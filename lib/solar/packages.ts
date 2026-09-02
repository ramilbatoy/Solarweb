import type { SolarPackage } from "@/types";
import { CALCULATOR_DEFAULTS } from "@/config/constants";
import {
  pickPanel,
  pickInverter,
  pickBattery,
  calculateSystemCost,
  type CatalogProducts,
} from "@/lib/solar/cost";
import { busVoltage } from "@/lib/solar/sizing";
import type { EstimateConstants } from "@/lib/solar/estimate-constants";
import { generateBOSRecommendations } from "@/lib/bos/recommend";

export interface PackageTemplate {
  id: string;
  targetKw: number;
  description: string;
  backupHours?: number;
}

/** Common Philippine home-size tiers — panel count and cost are derived from the live catalog. */
export const PACKAGE_TEMPLATES: PackageTemplate[] = [
  { id: "starter", targetKw: 1, description: "Starter — condo, small apartment" },
  { id: "small", targetKw: 2, description: "Small home — 1–2 rooms" },
  { id: "medium", targetKw: 3.2, description: "Medium home — typical family" },
  { id: "large", targetKw: 5, description: "Large home — with AC" },
  { id: "premium", targetKw: 6.2, description: "Premium — multiple AC units" },
  { id: "estate", targetKw: 10, description: "Large estate or small business" },
];

export interface PackageQuote extends SolarPackage {
  panelBrand: string;
  panelModel: string;
  panelWattage: number;
  panelUnitPrice: number;
  inverterBrand: string;
  inverterModel: string;
  inverterPowerKw: number;
  inverterType: string;
  batteryOption?: {
    label: string;
    units: number;
    addOnCost: number;
    totalWithBattery: number;
  };
}

function panelCountForTarget(targetKw: number, panelWattage: number): number {
  if (targetKw <= 0 || panelWattage <= 0) return 1;
  return Math.max(1, Math.ceil((targetKw * 1000) / panelWattage));
}

function systemKwFromPanels(count: number, panelWattage: number): number {
  return Math.round(((count * panelWattage) / 1000) * 100) / 100;
}

/** Build package quotes from the active product catalog and calculator constants. */
export function buildSolarPackages(
  catalog: CatalogProducts,
  constants?: Partial<EstimateConstants>
): PackageQuote[] {
  const laborPerKw = constants?.laborPerKw ?? CALCULATOR_DEFAULTS.laborPerKw;
  const permitsFees = constants?.permitsFees ?? CALCULATOR_DEFAULTS.permitsFees;
  const batteryUsableDod = constants?.batteryUsableDod ?? CALCULATOR_DEFAULTS.batteryUsableDod;
  const psh = constants?.peakSunHoursDefault ?? CALCULATOR_DEFAULTS.peakSunHoursDefault;
  const performanceRatio = constants?.performanceRatio ?? CALCULATOR_DEFAULTS.performanceRatio;

  const { panel, unitPrice } = pickPanel(catalog);

  return PACKAGE_TEMPLATES.map((tpl) => {
    const panelCount = panelCountForTarget(tpl.targetKw, panel.wattage);
    const systemKw = systemKwFromPanels(panelCount, panel.wattage);
    const peakLoadKw = systemKw * 1.3;

    const { inverter } = pickInverter(systemKw, peakLoadKw, "HYBRID", catalog);
    const nominalVoltage = inverter.voltage;
    const displayVoltage = busVoltage(nominalVoltage);

    const bos = generateBOSRecommendations({
      panel,
      panelCount,
      inverter,
      systemKw,
      roofType: "METAL",
      accessories: catalog.accessories ?? [],
    });

    const baseCost = calculateSystemCost({
      systemKw,
      panelCount,
      panelWattage: panel.wattage,
      panelUnitPrice: unitPrice,
      inverter,
      batteryCost: 0,
      roofFactor: 1,
      laborPerKw,
      permitsFees,
      bosCost: bos.sellingTotal,
    });

    const dailyKwh = systemKw * psh * performanceRatio;
    const backupHours = tpl.backupHours ?? 4;
    const batteryPick = pickBattery(
      backupHours,
      dailyKwh,
      nominalVoltage,
      catalog,
      batteryUsableDod
    );

    let batteryOption: PackageQuote["batteryOption"];
    if (batteryPick) {
      const withBattery = calculateSystemCost({
        systemKw,
        panelCount,
        panelWattage: panel.wattage,
        panelUnitPrice: unitPrice,
        inverter,
        batteryCost: batteryPick.totalPrice,
        batteryLabel: `${batteryPick.units}× ${batteryPick.battery.brand} ${batteryPick.battery.model}`,
        roofFactor: 1,
        laborPerKw,
        permitsFees,
        bosCost: bos.sellingTotal,
      });
      batteryOption = {
        label: `${batteryPick.units}× ${batteryPick.battery.brand} ${batteryPick.battery.model} (${batteryPick.battery.capacityKwh} kWh)`,
        units: batteryPick.units,
        addOnCost: batteryPick.totalPrice,
        totalWithBattery: withBattery.totalCost,
      };
    }

    return {
      id: tpl.id,
      name: `${systemKw} kW`,
      systemKw,
      voltage: displayVoltage,
      panelCount,
      description: tpl.description,
      estimatedCost: baseCost.totalCost,
      panelBrand: panel.brand,
      panelModel: panel.model,
      panelWattage: panel.wattage,
      panelUnitPrice: unitPrice,
      inverterBrand: inverter.brand,
      inverterModel: inverter.model,
      inverterPowerKw: inverter.powerKw,
      inverterType: inverter.type,
      batteryOption,
    };
  });
}
