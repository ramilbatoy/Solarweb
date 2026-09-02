import type { BosAccessoryRef } from "@/types/bos";
import { BOS_DEFAULTS, type BosConfig } from "@/lib/bos/config";
import {
  coversCurrent,
  isMeterSold,
  maxRatingA,
  parseAccessory,
  type ParsedAccessory,
} from "@/lib/bos/parse";

export interface IndexedAccessory {
  product: BosAccessoryRef;
  parsed: ParsedAccessory;
}

export function indexAccessories(products: BosAccessoryRef[]): IndexedAccessory[] {
  return products.map((product) => ({ product, parsed: parseAccessory(product) }));
}

export function ofKind(index: IndexedAccessory[], kind: ParsedAccessory["kind"]): IndexedAccessory[] {
  return index.filter((item) => item.parsed.kind === kind && !item.parsed.isTool);
}

function cheaper(a: BosAccessoryRef, b: BosAccessoryRef): number {
  return a.sellingPrice - b.sellingPrice || a.name.localeCompare(b.name);
}

/** Smallest product whose rating meets `requiredA`, then cheapest. Never undersize. */
export function pickNextCurrent(
  index: IndexedAccessory[],
  requiredA: number,
  opts: {
    kind: ParsedAccessory["kind"];
    minVoltageV?: number;
    poles?: number | null;
  }
): IndexedAccessory | null {
  const pool = ofKind(index, opts.kind).filter((item) => {
    if (!coversCurrent(item.parsed, requiredA)) return false;
    if (opts.minVoltageV != null && item.parsed.voltageV != null && item.parsed.voltageV + 1e-9 < opts.minVoltageV) {
      return false;
    }
    if (opts.poles != null && item.parsed.poles != null && item.parsed.poles !== opts.poles) {
      return false;
    }
    return true;
  });
  if (!pool.length) return null;
  pool.sort((a, b) => {
    const aMax = maxRatingA(a.parsed) ?? Infinity;
    const bMax = maxRatingA(b.parsed) ?? Infinity;
    const aCover = a.parsed.currentRatingsA.find((n) => n >= requiredA) ?? aMax;
    const bCover = b.parsed.currentRatingsA.find((n) => n >= requiredA) ?? bMax;
    if (aCover !== bCover) return aCover - bCover;
    return cheaper(a.product, b.product);
  });
  return pool[0];
}

export function pickFirst(index: IndexedAccessory[], kind: ParsedAccessory["kind"]): IndexedAccessory | null {
  const pool = ofKind(index, kind).sort((a, b) => cheaper(a.product, b.product));
  return pool[0] ?? null;
}

export function pickSpd(
  index: IndexedAccessory[],
  kind: "dc-spd" | "ac-spd",
  minVoltageV: number
): IndexedAccessory | null {
  const pool = ofKind(index, kind).filter(
    (item) => item.parsed.voltageV == null || item.parsed.voltageV + 1e-9 >= minVoltageV
  );
  if (!pool.length) return null;
  pool.sort((a, b) => {
    const av = a.parsed.voltageV ?? 0;
    const bv = b.parsed.voltageV ?? 0;
    if (av !== bv) return av - bv;
    return cheaper(a.product, b.product);
  });
  return pool[0];
}

export function nearestMm2(required: number, available: number[]): number | null {
  const ok = available.filter((n) => n + 1e-9 >= required).sort((a, b) => a - b);
  return ok[0] ?? null;
}

export function ampacityA(mm2: number, config: BosConfig = BOS_DEFAULTS): number {
  const table = config.cableAmpacityA;
  if (table[mm2] != null) return table[mm2];
  const keys = Object.keys(table)
    .map(Number)
    .sort((a, b) => a - b);
  for (const k of keys) {
    if (k >= mm2) return table[k];
  }
  return table[keys[keys.length - 1]] ?? 0;
}

export function voltageDropPct(params: {
  currentA: number;
  lengthM: number;
  mm2: number;
  operatingVoltage: number;
  phase: 1 | 3;
  config?: BosConfig;
}): number {
  const config = params.config ?? BOS_DEFAULTS;
  if (params.mm2 <= 0 || params.operatingVoltage <= 0) return Infinity;
  const r = config.copperResistivityOhmMm2PerM / params.mm2;
  const drop =
    params.phase === 3
      ? Math.sqrt(3) * params.currentA * r * params.lengthM
      : 2 * params.currentA * r * params.lengthM;
  return drop / params.operatingVoltage;
}

export function pickCable(params: {
  index: IndexedAccessory[];
  kind: "pv-cable" | "ac-cable" | "earth-cable" | "battery-cable";
  requiredA: number;
  /** Purchased length (all runs). */
  lengthM: number;
  operatingVoltage: number;
  phase: 1 | 3;
  /**
   * One-way route used for voltage-drop. The 1-phase formula already doubles
   * for go-and-return. Defaults to `lengthM` when omitted.
   */
  voltageDropLengthM?: number;
  preferMm2?: number[];
  config?: BosConfig;
}): { item: IndexedAccessory; quantity: number; mm2: number; asRolls: boolean } | null {
  const config = params.config ?? BOS_DEFAULTS;
  const vdLength = params.voltageDropLengthM ?? params.lengthM;
  let pool =
    params.kind === "earth-cable"
      ? [
          ...ofKind(params.index, "earth-cable"),
          ...ofKind(params.index, "ac-cable").filter((item) => /thhn/i.test(item.product.name)),
        ]
      : ofKind(params.index, params.kind);
  if (params.kind === "earth-cable" && !pool.length) {
    pool = ofKind(params.index, "ac-cable");
  }
  if (!pool.length) return null;

  const sizes = [...new Set(pool.map((item) => item.parsed.mm2).filter((n): n is number => n != null))].sort(
    (a, b) => a - b
  );
  let chosenMm2: number | null = null;
  for (const mm2 of sizes) {
    if (ampacityA(mm2, config) + 1e-9 < params.requiredA) continue;
    const drop = voltageDropPct({
      currentA: params.requiredA,
      lengthM: vdLength,
      mm2,
      operatingVoltage: params.operatingVoltage,
      phase: params.phase,
      config,
    });
    if (drop <= config.maxVoltageDropPct + 1e-12) {
      chosenMm2 = mm2;
      break;
    }
  }
  if (chosenMm2 == null) return null;

  const sized = pool.filter((item) => item.parsed.mm2 === chosenMm2);
  const singles = sized.filter((item) => item.parsed.cores !== 2);
  const candidates = singles.length ? singles : sized;
  const meters = candidates.filter((item) => isMeterSold(item.product, item.parsed));
  const use = (meters.length ? meters : candidates).sort((a, b) => cheaper(a.product, b.product))[0];
  if (!use) return null;

  const asRolls = !isMeterSold(use.product, use.parsed) && (use.parsed.rollMeters ?? 0) > 0;
  const pack = asRolls ? use.parsed.rollMeters! : 1;
  const purchaseM = Math.max(0, params.lengthM);
  const quantity = asRolls
    ? Math.max(1, Math.ceil(purchaseM / pack - 1e-9))
    : Math.max(1, Math.ceil(purchaseM - 1e-9));
  return { item: use, quantity, mm2: chosenMm2, asRolls };
}

/** Choose rail length that covers a row at the lowest rail+splice cost. */
export function pickRailPlan(
  index: IndexedAccessory[],
  rowLengthM: number,
  rowCount: number
): {
  rail: IndexedAccessory;
  sectionsPerRow: number;
  splicesPerRow: number;
  totalSections: number;
  totalSplices: number;
} | null {
  const rails = ofKind(index, "rail").filter((item) => (item.parsed.lengthM ?? 0) > 0);
  if (!rails.length) return null;
  const splice = pickFirst(index, "splice");
  const splicePrice = splice?.product.sellingPrice ?? 0;

  let best: {
    rail: IndexedAccessory;
    sectionsPerRow: number;
    splicesPerRow: number;
    cost: number;
  } | null = null;

  for (const rail of rails) {
    const len = rail.parsed.lengthM!;
    const sectionsPerRow = Math.max(1, Math.ceil(rowLengthM / len - 1e-9));
    const splicesPerRow = Math.max(0, sectionsPerRow - 1);
    const cost =
      sectionsPerRow * rail.product.sellingPrice * rowCount + splicesPerRow * splicePrice * rowCount;
    if (!best || cost < best.cost - 1e-6 || (Math.abs(cost - best.cost) < 1e-6 && len > (best.rail.parsed.lengthM ?? 0))) {
      best = { rail, sectionsPerRow, splicesPerRow, cost };
    }
  }
  if (!best) return null;
  return {
    rail: best.rail,
    sectionsPerRow: best.sectionsPerRow,
    splicesPerRow: best.splicesPerRow,
    totalSections: best.sectionsPerRow * rowCount,
    totalSplices: best.splicesPerRow * rowCount,
  };
}

/** Smallest combiner whose stated input count covers `minInputs`. Never undersize. */
export function pickCombiner(
  index: IndexedAccessory[],
  minInputs: number
): IndexedAccessory | null {
  const pool = ofKind(index, "combiner");
  if (!pool.length) return null;
  const sized = pool.filter(
    (item) => item.parsed.inputCount == null || item.parsed.inputCount + 1e-9 >= minInputs
  );
  if (!sized.length) return null;
  sized.sort((a, b) => {
    const ai = a.parsed.inputCount ?? 999;
    const bi = b.parsed.inputCount ?? 999;
    if (ai !== bi) return ai - bi;
    return cheaper(a.product, b.product);
  });
  return sized[0];
}
