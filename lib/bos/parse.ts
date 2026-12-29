import type { BosAccessoryRef } from "@/types/bos";

const STANDARD_BREAKER_A = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 225, 250];

export interface ParsedAccessory {
  mm2: number | null;
  cores: 1 | 2 | null;
  lengthM: number | null;
  rollMeters: number | null;
  currentRatingsA: number[];
  poles: number | null;
  voltageV: number | null;
  domain: "dc" | "ac" | "battery" | "unknown";
  kind:
    | "rail"
    | "splice"
    | "mid-clamp"
    | "end-clamp"
    | "l-foot"
    | "hook"
    | "pv-cable"
    | "ac-cable"
    | "battery-cable"
    | "earth-cable"
    | "mc4"
    | "t-branch"
    | "y-connector"
    | "fused-connector"
    | "dc-breaker"
    | "ac-breaker"
    | "dc-spd"
    | "ac-spd"
    | "isolator"
    | "ac-isolator"
    | "rcd"
    | "rcbo"
    | "combiner"
    | "grounding-clip"
    | "grounding-lug"
    | "grounding-rod"
    | "earth-cable"
    | "tool"
    | "other";
  isTool: boolean;
  isCompleteMountingKit: boolean;
  /** Combiner / branch input count when the name states it (e.g. 4-string, 2 to 1). */
  inputCount: number | null;
}

function textOf(product: Pick<BosAccessoryRef, "name" | "uom" | "sizeGauge" | "kitType" | "cableType">): string {
  return [product.name, product.sizeGauge, product.kitType, product.cableType, product.uom]
    .filter(Boolean)
    .join(" ");
}

function parseMm2(text: string, sizeGauge?: string | null): number | null {
  const fromGauge = sizeGauge?.match(/(\d+(?:\.\d+)?)\s*(?:mm2?|mm²)/i);
  if (fromGauge) return Number(fromGauge[1]);
  const m =
    text.match(/(\d+(?:\.\d+)?)\s*(?:mm2|mm²)/i) ||
    text.match(/[x×*]\s*(\d+(?:\.\d+)?)\s*mm\b/i) ||
    text.match(/#12awg\s*\(\s*(3\.5)\s*mm/i) ||
    text.match(/\b(3\.5|5\.5|8\.00|8)\s*mm2?\b/i);
  if (m) return Number(m[1]);
  const battery = text.match(/\bbattery cable\s+(\d+)\s*mm\b/i);
  return battery ? Number(battery[1]) : null;
}

function parseCores(text: string): 1 | 2 | null {
  const m = text.match(/\b(\d)\s*[x×*]\s*\d/i);
  if (!m) return null;
  const n = Number(m[1]);
  return n === 1 || n === 2 ? n : null;
}

function parseLengthM(text: string, name: string): number | null {
  if (!/rail/i.test(name)) return null;
  const m = name.match(/(\d+(?:\.\d+)?)\s*m\b/i);
  return m ? Number(m[1]) : null;
}

function parseRollMeters(text: string, uom: string): number | null {
  const named = text.match(/(\d+)\s*m\b/i);
  if (/roll|100m/i.test(uom) || /\bper roll\b/i.test(text)) {
    if (named && Number(named[1]) >= 50) return Number(named[1]);
    if (/100m|100\s*m/i.test(text) || /100m/i.test(uom)) return 100;
    return 100;
  }
  return null;
}

/**
 * Catalog shorthand glues pole count onto the amp rating: "216A" = 2P 16A,
 * "363A" = 3P 63A, "2100A" = 2P 100A. Real three-digit breaker sizes (160A+)
 * are left alone when they match the standard list.
 */
export function parseCompactBreaker(raw: string): { poles: number; amps: number } | null {
  const compact = raw.replace(/\s+/g, "").toUpperCase().replace(/S0A/g, "50A");
  const m = compact.match(/(\d)(\d{2,3})A/);
  if (!m) return null;
  const poles = Number(m[1]);
  const amps = Number(m[2]);
  if (poles < 1 || poles > 4) return null;
  if (!STANDARD_BREAKER_A.includes(amps)) return null;
  // A genuine 160A/200A/250A device is written "160A", not "1160A".
  if (amps >= 160 && poles === 1) return { poles: 1, amps };
  if (amps >= 160) return null;
  return { poles, amps };
}

function parseCurrentRatings(text: string): { ratings: number[]; poles: number | null } {
  const normalized = text.replace(/s0a/gi, "50A");
  const slash = [...normalized.matchAll(/(\d{1,3})\s*A?(?:\s*\/\s*(\d{1,3})\s*A?)+/gi)];
  if (slash.length) {
    const ratings = new Set<number>();
    const token = slash[0][0];
    for (const part of token.split("/")) {
      const n = parseInt(part.replace(/[^\d]/g, ""), 10);
      if (STANDARD_BREAKER_A.includes(n)) ratings.add(n);
    }
    const poles = parsePoles(normalized);
    if (ratings.size) return { ratings: [...ratings].sort((a, b) => a - b), poles };
  }

  const listed = [...normalized.matchAll(/(\d{1,3})\s*A\b/gi)].map((m) => Number(m[1]));
  const compactHits = listed
    .map((n) => parseCompactBreaker(`${n}A`))
    .filter((x): x is { poles: number; amps: number } => x != null);

  // Prefer compact decoding when the raw number is not itself a standard size
  // (216 is not a breaker; 63 is).
  const ratings = new Set<number>();
  let poles = parsePoles(normalized);
  for (const n of listed) {
    if (STANDARD_BREAKER_A.includes(n)) {
      ratings.add(n);
      continue;
    }
    const compact = parseCompactBreaker(`${n}A`);
    if (compact) {
      ratings.add(compact.amps);
      poles = poles ?? compact.poles;
    }
  }
  if (!ratings.size && compactHits[0]) {
    ratings.add(compactHits[0].amps);
    poles = poles ?? compactHits[0].poles;
  }
  return { ratings: [...ratings].sort((a, b) => a - b), poles };
}

function parsePoles(text: string): number | null {
  const m = text.match(/(\d)\s*P\b/i);
  return m ? Number(m[1]) : null;
}

function parseVoltage(text: string): number | null {
  const m = text.match(/(\d{2,4})\s*V\b/i);
  return m ? Number(m[1]) : null;
}

function domainOf(text: string): ParsedAccessory["domain"] {
  if (/battery cable|battery breaker|battery terminal/i.test(text)) return "battery";
  if (/\bdc\b|pv\b|solar cable|1500v solar|ycb8|ycs8|ycisc/i.test(text)) return "dc";
  if (/\bac\b|thhn|ycb7|ycs6|440v ac/i.test(text)) return "ac";
  return "unknown";
}

function kindOf(
  product: Pick<BosAccessoryRef, "name" | "kitType" | "cableType">,
  text: string,
  isTool: boolean
): ParsedAccessory["kind"] {
  const name = product.name;
  if (isTool) return "tool";
  if (/rail splice|splice/i.test(name)) return "splice";
  if (/aluminum railing|railing \d/i.test(name) || product.kitType === "railing") return "rail";
  if (/mid clamp/i.test(name)) return "mid-clamp";
  if (/end clamp/i.test(name)) return "end-clamp";
  if (/l-?foot|l foot/i.test(name)) return "l-foot";
  if (/roof hook|hanger/i.test(name)) return "hook";
  if (/grounding clip/i.test(name)) return "grounding-clip";
  if (/grounding lug/i.test(name)) return "grounding-lug";
  if (/grounding rod|earth rod/i.test(name)) return "grounding-rod";
  // Isolators/disconnects must be classified before MC4: a PV isolation switch
  // can carry "MC4" in its name (e.g. "PV Isolation Switch ... E2 MC4") but is a
  // DC disconnect, not a connector.
  if (/rcbo/i.test(name)) return "rcbo";
  if (/\brcd\b|residual current/i.test(name)) return "rcd";
  if (/ac isolat|ac disconnect/i.test(name)) return "ac-isolator";
  if (/isolat|disconnect|pv isolation/i.test(name)) return "isolator";
  if (/combiner/i.test(name)) return "combiner";
  if (/t-branch|t branch/i.test(name)) return "t-branch";
  if (/\by cable\b|y-?connector/i.test(name)) return "y-connector";
  if (/fused connector/i.test(name)) return "fused-connector";
  if (/mc4|mc-4/i.test(name)) return "mc4";
  if (/dc spd/i.test(name) || (product.cableType === "spd" && /\bdc\b/i.test(name))) return "dc-spd";
  if (/ac spd/i.test(name) || (product.cableType === "spd" && /\bac\b/i.test(name))) return "ac-spd";
  if (/dc mcb|dc mccb|dc battery breaker|ycb8/i.test(name)) return "dc-breaker";
  if (/ac mcb|ac mccb|ycb7|ycm1/i.test(name) || (product.cableType === "breaker" && /\bac\b/i.test(name))) {
    return "ac-breaker";
  }
  if (product.cableType === "breaker" && /\bdc\b/i.test(name)) return "dc-breaker";
  if (product.cableType === "breaker") {
    return domainOf(text) === "dc" ? "dc-breaker" : "ac-breaker";
  }
  if (/thhn/i.test(name)) return "ac-cable";
  if (/earth(?:ing)? cable|grounding cable|bare copper/i.test(name)) return "earth-cable";
  if (/battery cable/i.test(name)) return "battery-cable";
  if (/solar cable|pv dc cable|cable & connector|1x4mm|1x6mm|1\*4mm|1\*6mm/i.test(name)) {
    return "pv-cable";
  }
  if (product.cableType === "cable" && domainOf(text) === "dc") return "pv-cable";
  if (product.cableType === "cable" && domainOf(text) === "ac") return "ac-cable";
  return "other";
}

export function parseAccessory(product: BosAccessoryRef): ParsedAccessory {
  const text = textOf(product);
  const isTool = /\bwrench\b|tool kit/i.test(product.name);
  const { ratings, poles } = parseCurrentRatings(text);
  const kind = kindOf(product, text, isTool);
  const uom = product.uom.toLowerCase();
  const isMeter = /meter|^m$|^lm$/i.test(uom) || /per meter/i.test(product.name);
  return {
    mm2: parseMm2(text, product.sizeGauge),
    cores: parseCores(text),
    lengthM: parseLengthM(text, product.name),
    rollMeters: isMeter ? null : parseRollMeters(text, product.uom),
    currentRatingsA: ratings,
    poles: poles,
    voltageV: parseVoltage(text),
    domain: domainOf(text),
    kind,
    isTool,
    isCompleteMountingKit:
      !isTool && /mounting kit/i.test(product.name) && !/rail|clamp|hook|splice/i.test(product.name),
    inputCount: parseInputCount(text, kind),
  };
}

function parseInputCount(text: string, kind: ParsedAccessory["kind"]): number | null {
  if (kind !== "combiner" && kind !== "t-branch" && kind !== "y-connector") return null;
  const m =
    text.match(/(\d+)\s*(?:to|in)\s*1/i) ||
    text.match(/(\d+)\s*[- ]?(?:string|input|way|in)\b/i) ||
    text.match(/\b(\d+)\s*in\s*1\b/i);
  return m ? Number(m[1]) : null;
}

export function maxRatingA(parsed: ParsedAccessory): number | null {
  if (!parsed.currentRatingsA.length) return null;
  return parsed.currentRatingsA[parsed.currentRatingsA.length - 1];
}

export function coversCurrent(parsed: ParsedAccessory, requiredA: number): boolean {
  return parsed.currentRatingsA.some((a) => a + 1e-9 >= requiredA);
}

export function isMeterSold(product: BosAccessoryRef, parsed: ParsedAccessory): boolean {
  if (parsed.rollMeters) return false;
  return /meter|^m$/i.test(product.uom) || /per meter/i.test(product.name);
}
