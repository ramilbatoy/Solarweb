import type { BosRecommendation } from "@/types/bos";

export type {
  BosAccessoryRef,
  BosCategory,
  BosInputs,
  BosLine,
  BosLineOrigin,
  BosRecommendation,
  BosWarning,
} from "@/types/bos";

export type SystemType = "GRID_TIE" | "HYBRID" | "OFF_GRID";
export type EstimateOrigin = "calculator" | "quick";
export type RoofType = "FLAT" | "PITCHED" | "METAL" | "TILE" | "CONCRETE";
export type BatteryPreference = "none" | "backup_4h" | "backup_8h" | "overnight";
export type InputMode = "bill" | "kwh";

export interface ApplianceInput {
  name: string;
  watts: number;
  hours: number;
}

export interface CalculatorInputs {
  inputMode: InputMode;
  /** Optional client name for the proposal (saved with project). */
  clientName?: string;
  monthlyBill?: number;
  monthlyKwh?: number;
  utilityId: string;
  roofType: RoofType;
  cityId?: string;
  regionId: string;
  systemType: SystemType;
  batteryPreference: BatteryPreference;
  budgetMax?: number;
  appliances?: ApplianceInput[];
  netMetering?: boolean;
}

export interface ProductRef {
  id: string;
  brand: string;
  model: string;
  pricePhp: number;
  specs?: Record<string, unknown>;
}

export interface PanelRef extends ProductRef {
  wattage: number;
}

export interface InverterRef extends ProductRef {
  powerKw: number;
  voltage: number;
  type: string;
}

export interface BatteryRef extends ProductRef {
  capacityKwh: number;
  chemistry: string;
  voltage: number;
}

export interface ProductionEstimate {
  dailyKwh: number;
  monthlyKwh: number[];
  annualKwh: number;
}

export interface SavingsEstimate {
  monthly: number;
  annual: number;
  selfConsumed: number;
  exportCredit: number;
  billBefore: number;
  billAfter: number;
}

export interface CostLineItem {
  category: string;
  label: string;
  amount: number;
}

export interface YearlyCashflowRow {
  year: number;
  productionKwh: number;
  revenue: number;
  om: number;
  net: number;
  cumulativeNet: number;
}

export interface FinancialResult {
  totalCost: number;
  annualSavingsYear1: number;
  paybackYears: number | null;
  roi25: number | null;
  irr: number | null;
  npvDiscounted: number;
  monthlySavings: number;
  cashflows: YearlyCashflowRow[];
}

export interface AIRecommendation {
  id: string;
  title: string;
  reason: string;
  impact: string;
  learnMoreSlug?: string;
  priority: "high" | "medium" | "low";
}

export interface ApplianceCompatibility {
  name: string;
  watts: number;
  compatible: boolean;
  note: string;
}

export interface EstimateResult {
  systemSizeKw: number;
  panelCount: number;
  systemVoltage: number;
  batteryUnits?: number;
  recommendedPanel: PanelRef;
  recommendedInverter: InverterRef;
  recommendedBattery: BatteryRef | null;
  production: ProductionEstimate;
  savings: SavingsEstimate;
  financial: FinancialResult;
  breakdown: CostLineItem[];
  recommendations: AIRecommendation[];
  compatibility: ApplianceCompatibility[];
  inputs: CalculatorInputs;
  monthlyKwh: number;
  dailyKwh: number;
  psh: number;
  utilityRate: number;
  exportCredit?: number;
  fixedMonthlyCharge?: number;
  dataSource?: "database" | "seed";
  productionSource?: "pvgis" | "model";
  /** Calculator constants used, so the client can recompute on the fly. */
  constants?: Record<string, number>;
  /** Calculator wizard vs quick-estimate entry — drives proposal inverter filtering. */
  estimateOrigin?: EstimateOrigin;
  /** True when the user customized hardware on the proposal page. */
  tuned?: boolean;
  /** True when Compute Client (+20% markup) is the active proposal view. */
  clientView?: boolean;
  /** Extra pesos added to installation labor in client view only. */
  laborAdjustment?: number;
  /** Itemized mounting / wiring / protection for this proposal. */
  bos?: BosRecommendation;
}

export interface PVGISMonthlyRow {
  month: number;
  E_d: number;
  E_m: number;
  H_d: number;
  H_m: number;
}

export interface PVGISResult {
  annualKwh: number;
  monthly: PVGISMonthlyRow[];
  dailyAverageKwh: number;
  source: "pvgis" | "fallback";
}

export interface FinancialInputs {
  systemCost: number;
  annualProductionKwh: number;
  retailElectricityRatePerKwh: number;
  annualRateEscalation: number;
  analysisYears: number;
  federalTaxCreditRate?: number;
  omCostPerYear?: number;
  degradationRate?: number;
  discountRate?: number;
}

export interface UtilityInfo {
  id: string;
  name: string;
  shortCode: string;
  region: string;
  ratePerKwh: number;
  exportCredit: number;
  fixedMonthlyCharge?: number;
}

export interface RegionInfo {
  id: string;
  name: string;
  psh: number;
  cities: CityInfo[];
}

export interface CityInfo {
  id: string;
  name: string;
  regionId: string;
  lat?: number | null;
  lng?: number | null;
}

export interface SolarPackage {
  id: string;
  name: string;
  systemKw: number;
  voltage: number;
  panelCount: number;
  description: string;
  estimatedCost: number;
}
