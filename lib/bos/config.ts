import type { RoofType } from "@/types";
import type { BosInputs } from "@/types/bos";

/**
 * Engineering assumptions for mounting / wiring / protection.
 * Manufacturer specs on the selected panel or inverter always win over these.
 */
export const BOS_DEFAULTS = {
  panelsPerRow: 6,
  /** Typical 550–620 W module, short side along the rail row (portrait). */
  panelWidthM: 1.134,
  panelLengthM: 2.279,
  panelGapM: 0.02,
  railEndOverhangM: 0.05,
  /** Rails per row (top + bottom). */
  railsPerRow: 2,
  mountingPointSpacingM: 1.2,
  mountingPointSpacingByRoof: {
    FLAT: 1.2,
    PITCHED: 1.0,
    METAL: 1.2,
    TILE: 0.8,
    CONCRETE: 1.1,
  } as Record<RoofType, number>,
  groundingClipsPerPanel: 1,
  groundingLugsPerRow: 1,
  groundingRods: 1,

  dcRouteLengthM: 30,
  acRouteLengthM: 20,
  earthRouteLengthM: 15,
  /** Extra length for drops, slack, and service loops. 1.10 = +10%. */
  cableLengthAllowance: 1.1,
  maxVoltageDropPct: 0.03,
  copperResistivityOhmMm2PerM: 0.0175,

  breakerDesignFactor: 1.25,
  dcCurrentDesignFactor: 1.25,
  /** Cold-temperature Voc margin applied to inverter max DC voltage. */
  vocHeadroom: 0.9,
  /**
   * Planning estimate for crystalline-silicon Voc temperature coefficient (1/°C).
   * Manufacturer `vocTempCoeff` / `tempCoeffVoc` always wins.
   */
  defaultVocTempCoeffPerC: -0.0027,
  /**
   * Planning estimate for Philippine site minimum ambient temperature (°C).
   * Used only when the proposal does not supply `minAmbientTempC`.
   */
  defaultMinAmbientTempC: 15,
  defaultMpptCount: 2,
  defaultMaxStringsPerMppt: 2,
  /**
   * Maximum MPPT INPUT current (not per-string operating current). Must be
   * consistent with `defaultMaxStringsPerMppt`: two ~14–15 A modern strings on
   * one MPPT draw ~30 A, so a 16 A default contradicted the 2-string default and
   * produced false "mppt-current-exceeded" errors. Manufacturer specs
   * (`mpptCurrentA` / `maxMpptCurrent`) always override this estimate.
   */
  defaultMpptCurrentA: 30,
  defaultMpptMinV: 120,
  defaultMpptMaxV: 450,
  defaultMaxDcVoltage1ph: 500,
  defaultMaxDcVoltage3ph: 1000,
  defaultMaxSeriesFuseA: 25,
  dcOversizingRatio: 1.5,
  nominalAcVoltage1ph: 230,
  nominalAcVoltage3ph: 400,
  powerFactor: 1,
  inverterCount: 1,

  /**
   * Hybrid / off-grid inverters typically include a DC disconnect.
   * Grid-tie string inverters usually need an external array isolator.
   */
  hybridHasIntegratedDcIsolator: true,
  alwaysRecommendDcSpd: true,
  alwaysRecommendAcSpd: true,
  alwaysRecommendArrayDcIsolator: false,
  /**
   * External combiner box when this many (or more) strings land on one MPPT.
   * Two parallel strings use a T-branch / Y-connector instead.
   */
  combinerMinParallelStrings: 3,

  /** Ampacity used for conductor selection (A). Conservative in-conduit values. */
  cableAmpacityA: {
    3.5: 20,
    4: 32,
    5.5: 30,
    6: 41,
    8: 50,
    10: 57,
    16: 76,
    25: 101,
    35: 123,
    50: 148,
  } as Record<number, number>,
} as const;

export type BosConfig = {
  -readonly [K in keyof typeof BOS_DEFAULTS]: (typeof BOS_DEFAULTS)[K];
};

export function resolveBosConfig(overrides?: Partial<BosConfig>): BosConfig {
  return { ...BOS_DEFAULTS, ...overrides };
}

export function defaultBosInputs(overrides?: Partial<BosInputs>): BosInputs {
  return {
    dcRouteLengthM: overrides?.dcRouteLengthM ?? BOS_DEFAULTS.dcRouteLengthM,
    acRouteLengthM: overrides?.acRouteLengthM ?? BOS_DEFAULTS.acRouteLengthM,
    earthRouteLengthM: overrides?.earthRouteLengthM ?? BOS_DEFAULTS.earthRouteLengthM,
    panelsPerRow: overrides?.panelsPerRow ?? BOS_DEFAULTS.panelsPerRow,
    inverterCount: overrides?.inverterCount ?? BOS_DEFAULTS.inverterCount,
    panelOrientation: overrides?.panelOrientation ?? "portrait",
    minAmbientTempC: overrides?.minAmbientTempC,
    suppressedRoles: [...(overrides?.suppressedRoles ?? [])],
  };
}

export function mountingSpacingM(roofType: RoofType, config: BosConfig = BOS_DEFAULTS): number {
  return config.mountingPointSpacingByRoof[roofType] ?? config.mountingPointSpacingM;
}
