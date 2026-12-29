export type BosLineOrigin = "AUTO" | "AUTO_MODIFIED" | "MANUAL";

export type BosPanelOrientation = "portrait" | "landscape";

export type BosCompatibilityStatus = "compatible" | "incompatible" | "unverified";

export type BosCategory =
  | "mounting"
  | "dc_wiring"
  | "dc_protection"
  | "ac_wiring"
  | "ac_protection"
  | "grounding"
  | "other";

export type BosProductSource = "mounting" | "cable";

/** Catalog accessory exposed to the estimate engine (kits + cables + electrical). */
export interface BosAccessoryRef {
  id: string;
  source: BosProductSource;
  name: string;
  sku: string;
  uom: string;
  sellingPrice: number;
  kitType?: string | null;
  cableType?: string | null;
  sizeGauge?: string | null;
}

export interface BosInputs {
  /** Estimated one-way array-to-inverter DC route (meters). */
  dcRouteLengthM: number;
  /** Estimated one-way inverter-to-panelboard AC route (meters). */
  acRouteLengthM: number;
  /** Estimated earth conductor run (meters). */
  earthRouteLengthM: number;
  /** Panels assumed per rail row when no layout is stored. */
  panelsPerRow: number;
  inverterCount: number;
  /** Portrait uses the short side along the rail; landscape uses the long side. */
  panelOrientation?: BosPanelOrientation;
  /** Site minimum ambient temperature for cold-Voc. Omit to use the documented estimate. */
  minAmbientTempC?: number;
  /** AUTO line ids the user removed on this proposal. Recalc will not restore them. */
  suppressedRoles?: string[];
}

export interface BosWarning {
  code: string;
  message: string;
  severity: "warning" | "error";
}

export interface BosLine {
  /** Stable role key for AUTO lines (`rail`, `ac-breaker`, …). Manual lines use a unique id. */
  id: string;
  role: string;
  category: BosCategory;
  productId: string | null;
  productSource: BosProductSource | null;
  productName: string;
  uom: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  reason: string;
  origin: BosLineOrigin;
  /** True when a length/quantity is an estimate rather than a measured run. */
  estimated?: boolean;
  warning?: string;
  /** Engine suggestion retained when the user has overridden this AUTO line. */
  suggestedQuantity?: number;
  suggestedProductId?: string | null;
  suggestedProductName?: string;
  suggestedReason?: string;
  compatibilityStatus?: BosCompatibilityStatus;
  verificationRequired?: boolean;
}

export interface StringArrangement {
  panelCount: number;
  panelsPerString: number;
  stringCount: number;
  mpptCount: number;
  stringsPerMppt: number;
  vocString: number;
  /** Cold-temperature string Voc used for inverter max-DC checks. */
  vocColdString: number;
  vmpString: number;
  iscString: number;
  impString: number;
  maxArrayVoltage: number;
  phase: 1 | 3;
  acVoltage: number;
  acCurrent: number;
  designDcCurrent: number;
  designAcCurrent: number;
  fusingRequired: boolean;
}

export interface BosRecommendation {
  inputs: BosInputs;
  lines: BosLine[];
  warnings: BosWarning[];
  strings: StringArrangement;
  sellingTotal: number;
}
