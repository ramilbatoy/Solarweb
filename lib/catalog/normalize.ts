/** Shared string/spec helpers for catalog import matching. */

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/\u00a0/g, " ")
    .replace(/[\r\n]+/g, " ")
    .replace(/[^a-z0-9.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeBrand(brand: string): string {
  const n = normalizeText(brand)
    .replace(/\bsolar\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const aliases: Record<string, string> = {
    jinko: "jinko",
    canadian: "canadian",
    longi: "longi",
    phlsolar: "phlsolar",
    alpsolar: "alpsolar",
    alp: "alpsolar",
    solis: "solis",
    goodwe: "goodwe",
    deye: "deye",
    srne: "srne",
    greewatt: "greewatt",
  };
  return aliases[n] ?? n;
}

export function brandsMatch(a: string, b: string): boolean {
  const na = normalizeBrand(a);
  const nb = normalizeBrand(b);
  if (!na || !nb) return false;
  return na === nb || na.includes(nb) || nb.includes(na);
}

/**
 * Spec-insensitive key for model comparison: "Powerwall 51.2V 100AH" and
 * "Powerwall 51.2v100ah" must compare equal. Also repairs a bare `324h`
 * (missing the `a` in `324ah`) so typos do not fork a product.
 */
export function compactSpec(value: string): string {
  return normalizeText(value)
    .replace(/(\d)\s*h\b/g, "$1ah")
    .replace(/(\d)\s*a\s*h\b/g, "$1ah")
    .replace(/\s+/g, "");
}

/** Words that carry no product identity. */
const FILLER_TOKENS = ["inverter", "battery", "unit", "pcs", "with", "and", "the", "type", "for"];

/**
 * Architecture words. Safe to ignore when the caller already compares the
 * product's `type` column, and doing so lets "GW3000-XS-11 GT 1ph 3kW" match
 * "GW3000-XS-11 Goodwe Grid-Tied 1ph 3kW".
 */
export const INVERTER_TYPE_TOKENS = ["gridtie", "gt", "hybrid", "hyb", "offgrid", "ongrid"];

/**
 * Canonical spelling for spec text: repairs unit typos, collapses compound
 * architecture words, and expands the "6K" shorthand to "6000" so a vendor's
 * "GW6K" lines up with the same unit listed as "GW6000-ES-20".
 */
function canonicalizeSpecText(value: string): string {
  return normalizeText(value)
    .replace(/(\d)\s*a\s*h\b/g, "$1ah")
    .replace(/(\d)\s*h\b/g, "$1ah")
    .replace(/\bgrid\s*tie(d)?\b/g, "gridtie")
    .replace(/\boff\s*grid\b/g, "offgrid")
    .replace(/\bon\s*grid\b/g, "ongrid")
    .replace(/(?<![\d.])(\d+)k\b/g, "$1000");
}

/**
 * Significant spec tokens of a model string. Used to decide whether one model
 * name is the same product described in more words ("Wall/Wheel 280AH" vs
 * "Wall/Wheel type 280AH").
 */
export function specTokens(value: string, drop?: Iterable<string>): string[] {
  const ignored = new Set([...FILLER_TOKENS, ...(drop ?? [])]);
  return canonicalizeSpecText(value)
    .split(" ")
    .filter((token) => token && !ignored.has(token));
}

/** Amp-hour rating, used as a battery identity signal (100AH vs 200AH). */
export function parseAh(description: string): number | null {
  const m = repairSpacedDecimals(description).match(/(\d+(?:\.\d+)?)\s*a?h\b/i);
  if (!m) return null;
  if (/kwh/i.test(m[0])) return null;
  return Number(m[1]);
}

/** Enclosure/form keywords that distinguish otherwise identical batteries. */
export function batteryForm(description: string): string {
  const d = normalizeText(description);
  const tags: string[] = [];
  if (/\bpowerwall\b/.test(d)) tags.push("powerwall");
  if (/\bstackable\b|\bstack\b/.test(d)) tags.push("stackable");
  if (/\bwheel\b/.test(d)) tags.push("wheel");
  if (/\bwall\b/.test(d) && !/\bpowerwall\b/.test(d)) tags.push("wall");
  if (/\bfloor\b/.test(d)) tags.push("floor");
  if (/\brack\b/.test(d)) tags.push("rack");
  return tags.sort().join("+");
}

/** 1ph vs 3ph must never be merged, even at the same kW rating. */
export function inverterPhase(description: string): 1 | 3 | null {
  const d = normalizeText(description);
  if (/\b3\s*ph\b|\b3p\b|\bthree phase\b/.test(d)) return 3;
  if (/\b1\s*ph\b|\b1p\b|\bsingle phase\b/.test(d)) return 1;
  return null;
}

/**
 * AC phase for recommendation. Named 1ph/3ph and Deye/Sunsynk LP1/LP3 win.
 * Unlabelled residential SKUs default to single-phase.
 */
export function inverterAcPhase(inverter: { model: string; type?: string }): 1 | 3 {
  const blob = `${inverter.model} ${inverter.type ?? ""}`;
  const named = inverterPhase(inverter.model) ?? inverterPhase(inverter.type ?? "");
  if (named) return named;
  if (/sg\d*lp3/i.test(blob) || /hp3/i.test(blob)) return 3;
  if (/sg\d*lp1/i.test(blob) || /hp1/i.test(blob)) return 1;
  return 1;
}

/** Brand A–Z, then model, for proposal pickers. */
export function compareByBrand<T extends { brand: string; model?: string }>(a: T, b: T): number {
  const brand = a.brand.localeCompare(b.brand, undefined, { sensitivity: "base" });
  if (brand !== 0) return brand;
  return (a.model ?? "").localeCompare(b.model ?? "", undefined, { sensitivity: "base" });
}

/** Two optional signals conflict only when both are known and differ. */
export function optionalMatch<T>(a: T | null | undefined, b: T | null | undefined): boolean {
  if (a == null || b == null) return true;
  if (a === "" || b === "") return true;
  return a === b;
}

function repairSpacedDecimals(value: string): string {
  return value.replace(/(\d)\s+\.(\d)/g, "$1.$2").replace(/(\d+)\.\s+(\d+)/g, "$1.$2");
}

/**
 * Consistent unit casing so imported names match the existing catalog style
 * ("51.2v100ah" → "51.2V 100AH", "6kw" → "6kW").
 */
export function prettifySpecText(value: string): string {
  return repairSpacedDecimals(value)
    .replace(/(\d)\s*v(?=\d)/gi, "$1V ")
    .replace(/(\d)\s*v\b/gi, "$1V")
    .replace(/(\d)\s*a\s*h\b/gi, "$1AH")
    .replace(/(\d{2,})\s*h\b/gi, "$1AH")
    .replace(/(\d)\s*kwh\b/gi, "$1kWh")
    .replace(/(\d)\s*kwp\b/gi, "$1kWp")
    .replace(/(\d)\s*kw\b/gi, "$1kW")
    .replace(/(\d)\s*w\b/gi, "$1W")
    .replace(/\s+/g, " ")
    .trim();
}

export function catalogSku(parts: Array<string | number | null | undefined>): string {
  return parts
    .map((p) => normalizeText(String(p ?? "")))
    .filter(Boolean)
    .join("|")
    .slice(0, 180);
}

export function parseMoney(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value * 100) / 100;
  const n = Number(String(value ?? "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

export function parseSizeKw(size: unknown, description: string): number | null {
  const n = parseMoney(size);
  if (n >= 100) return Math.round((n / 1000) * 100) / 100; // watts in SIZE column
  if (n > 0 && n < 100) return n;
  const m = description.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*kw/i);
  return m ? Number(m[1]) : null;
}

export function parseWattage(size: unknown, description: string): number | null {
  const n = parseMoney(size);
  if (n >= 100 && n <= 2000) return Math.round(n);
  const m = description.replace(/,/g, "").match(/(\d{3,4})\s*w/i);
  return m ? Number(m[1]) : null;
}

/**
 * Battery bus voltage from a description. Handles values glued to the Ah
 * rating ("51.2v314ah", "12.8v100ah") where a word boundary never appears.
 * Prefers a plausible DC bus value so an inverter's AC rating ("400V") does
 * not masquerade as the battery voltage.
 */
export function parseVoltage(description: string): number | null {
  const matches = [...repairSpacedDecimals(description).matchAll(/(\d+(?:\.\d+)?)\s*v(?![a-z])/gi)]
    .map((m) => Number(m[1]))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (!matches.length) return null;
  return matches.find((n) => n >= 10 && n <= 60) ?? matches[0];
}

/** Real LiFePO4 bus voltage for the nominal class a raw voltage belongs to. */
export function busVoltageFor(rawVoltage: number | null | undefined): number {
  const v = Number(rawVoltage);
  if (!Number.isFinite(v) || v <= 0) return 51.2;
  if (v >= 40) return 51.2;
  if (v >= 20) return 25.6;
  return 12.8;
}

/**
 * Usable-agnostic rated capacity. An explicit kWh figure wins; otherwise Ah is
 * converted at the battery's own bus voltage — a 12.8V 100Ah pack is 1.28 kWh,
 * not 5.12 kWh.
 */
export function parseCapacityKwh(description: string, voltage?: number | null): number | null {
  const cleaned = repairSpacedDecimals(description);
  const kwh = cleaned.match(/(\d+(?:\.\d+)?)\s*kwh/i);
  if (kwh) return Number(kwh[1]);
  const ah = parseAh(cleaned);
  if (ah == null) return null;
  const bus = busVoltageFor(voltage ?? parseVoltage(cleaned));
  return Math.round(((ah * bus) / 1000) * 100) / 100;
}

export function almostEqual(a: number, b: number, tol = 0.05): boolean {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return Math.abs(a - b) <= Math.max(tol, Math.abs(b) * 0.02);
}
