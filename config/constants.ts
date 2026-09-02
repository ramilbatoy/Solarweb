/** Philippines solar calculation defaults — 2026 market data */
export const CALCULATOR_DEFAULTS = {
  performanceRatio: 0.8,
  selfConsumptionPct: 0.6,
  panelWattageDefault: 550,
  installCostPerKw: 65000,
  annualDegradation: 0.005,
  annualRateEscalation: 0.05,
  analysisYears: 25,
  omCostPerYear: 5000,
  discountRate: 0.04,
  defaultExportCredit: 5.0,
  peakSunHoursDefault: 4.5,
  batteryUsableDod: 0.85,
  /** Labor line = systemKw × laborPerKw + permitsFees (see calculateSystemCost). */
  laborPerKw: 10_000,
  /** @deprecated Unused for labor — kept for legacy DB rows. */
  laborPct: 0.15,
  /** Folded into the labor line (not shown separately). */
  permitsFees: 15000,
} as const;

/** Proposal / PDF / print label — labor includes permits & transportation. */
export const LABOR_LINE_LABEL = "Installation labor / transportation";

/** Client-view markup applied by "Compute Client" on selected cost lines. */
export const CLIENT_VIEW_MARKUP = 0.2;
export const CLIENT_VIEW_CATEGORIES = ["panels", "inverter", "bos", "labor"] as const;

export const ROOF_INSTALL_FACTORS = {
  FLAT: 1.0,
  PITCHED: 0.98,
  METAL: 0.95,
  TILE: 1.05,
  CONCRETE: 1.0,
} as const;

export const BATTERY_BACKUP_HOURS = {
  none: 0,
  backup_4h: 4,
  backup_8h: 8,
  overnight: 12,
} as const;

export const SYSTEM_VOLTAGE_THRESHOLDS = {
  small: { maxKw: 2, voltage: 12 },
  medium: { maxKw: 5, voltage: 24 },
  large: { maxKw: Infinity, voltage: 48 },
} as const;
