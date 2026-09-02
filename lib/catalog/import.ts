import type { PrismaClient } from "@prisma/client";
import {
  PRICE_LIST_PANELS,
  PRICE_LIST_INVERTERS,
  PRICE_LIST_BATTERIES,
} from "@/data/catalog-price-list";

export type ImportProductType = "panel" | "inverter" | "battery";

export interface ImportRow {
  type: ImportProductType;
  brand: string;
  model: string;
  srp: number;
  wattage?: number;
  efficiency?: number;
  powerKw?: number;
  inverterType?: string;
  voltage?: number;
  capacityKwh?: number;
  chemistry?: string;
}

export interface ImportResult {
  created: number;
  updated: number;
  skipped: number;
  errors: string[];
}

/** Upsert panels, inverters, and batteries from the price-list PDF extract. */
export async function seedPriceListCatalog(prisma: PrismaClient): Promise<ImportResult> {
  const rows: ImportRow[] = [
    ...PRICE_LIST_PANELS.map((p) => ({
      type: "panel" as const,
      brand: p.brand,
      model: p.model,
      srp: p.srp,
      wattage: p.wattage,
      efficiency: p.efficiency,
    })),
    ...PRICE_LIST_INVERTERS.map((i) => ({
      type: "inverter" as const,
      brand: i.brand,
      model: i.model,
      srp: i.srp,
      powerKw: i.powerKw,
      inverterType: i.type,
      voltage: i.voltage,
    })),
    ...PRICE_LIST_BATTERIES.map((b) => ({
      type: "battery" as const,
      brand: b.brand,
      model: b.model,
      srp: b.srp,
      capacityKwh: b.capacityKwh,
      voltage: b.voltage,
      chemistry: b.chemistry,
    })),
  ];
  return importRows(prisma, rows, { priceBasis: "supplier" });
}

export interface ImportOptions {
  /**
   * Whether the row's `srp` figure is a customer-facing price or a supplier
   * cost. The curated PDF price list is a supplier cost — its SRP column is
   * identical to the workbook's SUPPLIER PRICE for every overlapping product —
   * so the selling price has to be derived with the workbook markup.
   */
  priceBasis?: "selling" | "supplier";
  /** Markup applied when `priceBasis` is "supplier" (workbook cell G1). */
  markup?: number;
}

/** Never let a lower-precedence source overwrite authoritative workbook data. */
function isWorkbookSourced(specs: unknown): boolean {
  return (
    !!specs &&
    typeof specs === "object" &&
    (specs as { source?: unknown }).source === "updated.xlsx"
  );
}

export async function importRows(
  prisma: PrismaClient,
  rows: ImportRow[],
  options: ImportOptions = {}
): Promise<ImportResult> {
  const result: ImportResult = { created: 0, updated: 0, skipped: 0, errors: [] };
  const { priceBasis = "selling", markup = 0.2 } = options;
  const prices = (srp: number) =>
    priceBasis === "supplier"
      ? { pricePhp: Math.ceil(srp * (1 + markup)), supplierPrice: srp }
      : { pricePhp: srp, supplierPrice: 0 };

  for (const row of rows) {
    try {
      if (!row.brand?.trim() || !row.model?.trim() || !row.srp || row.srp <= 0) {
        result.skipped++;
        continue;
      }

      if (row.type === "panel") {
        const existing = await prisma.panel.findUnique({
          where: { brand_model: { brand: row.brand, model: row.model } },
        });
        const data = {
          brand: row.brand.trim(),
          model: row.model.trim(),
          wattage: row.wattage ?? extractWattage(row.model) ?? 550,
          efficiency: row.efficiency ?? extractEfficiency(row.model) ?? 22.5,
          ...prices(row.srp),
          isActive: true,
        };
        if (existing && isWorkbookSourced(existing.specs)) {
          result.skipped++;
        } else if (existing) {
          await prisma.panel.update({ where: { id: existing.id }, data });
          result.updated++;
        } else {
          await prisma.panel.create({ data });
          result.created++;
        }
      } else if (row.type === "inverter") {
        const existing = await prisma.inverter.findUnique({
          where: { brand_model: { brand: row.brand, model: row.model } },
        });
        const data = {
          brand: row.brand.trim(),
          model: row.model.trim(),
          type: row.inverterType ?? classifyInverterType(row.model),
          powerKw: row.powerKw ?? extractPowerKw(row.model) ?? 5,
          voltage: normalizeVoltage(row.voltage ?? extractVoltage(row.model)),
          ...prices(row.srp),
          isActive: true,
        };
        if (existing && isWorkbookSourced(existing.specs)) {
          result.skipped++;
        } else if (existing) {
          await prisma.inverter.update({ where: { id: existing.id }, data });
          result.updated++;
        } else {
          await prisma.inverter.create({ data });
          result.created++;
        }
      } else if (row.type === "battery") {
        const existing = await prisma.battery.findUnique({
          where: { brand_model: { brand: row.brand, model: row.model } },
        });
        const data = {
          brand: row.brand.trim(),
          model: row.model.trim(),
          capacityKwh: row.capacityKwh ?? extractCapacityKwh(row.model) ?? 5,
          voltage: normalizeVoltage(row.voltage ?? extractVoltage(row.model)),
          chemistry: row.chemistry ?? "LiFePO4",
          ...prices(row.srp),
          isActive: true,
        };
        if (existing && isWorkbookSourced(existing.specs)) {
          result.skipped++;
        } else if (existing) {
          await prisma.battery.update({ where: { id: existing.id }, data });
          result.updated++;
        } else {
          await prisma.battery.create({ data });
          result.created++;
        }
      } else {
        result.skipped++;
      }
    } catch (e) {
      result.errors.push(
        `${row.type} ${row.brand} ${row.model}: ${e instanceof Error ? e.message : "failed"}`
      );
    }
  }

  return result;
}

export function classifyProductType(description: string): ImportProductType | null {
  const d = description.toLowerCase();
  if (isAccessory(d)) return null;
  if (/\b(panel|watt|w\b|\d{3}w)/i.test(d) && !/inverter|battery|powerwall/i.test(d)) {
    if (/\d{3}w/i.test(d) || /mono|bifacial|tier\s*1/i.test(d)) return "panel";
  }
  if (/inverter|grid\s*tie|gridtie|hybrid|on-grid|offgrid|off-grid|gw\d|deye|goodwe/i.test(d)) {
    return "inverter";
  }
  if (/battery|powerwall|lifepo4|\d+ah|kwh/i.test(d) && !/inverter|setup|prefab|cable/i.test(d)) {
    return "battery";
  }
  if (/\d{3}w/i.test(d)) return "panel";
  return null;
}

function isAccessory(d: string): boolean {
  return /cable|mcb|mccb|spd|connector|clamp|railing|conduit|tape|nipple|hub|meter|gland|breaker|tool kit|distribution box|mc4|prefab setup|setup \(no batt|t-branch|y cable|elastoseal|moulding|hdpe|thhn|grounding rod|splicer|lug|bushing|elbow|adapter|locknut|coupling|wrench|solar cable|tox with/i.test(
    d
  );
}

export function extractBrand(description: string): string {
  const known = [
    "Phlsolar", "PHLSolar", "Powitt", "Gokin", "Longi", "Solax", "Foxess", "Hypontech",
    "Megarevo", "Luxpower", "Sunways", "Goodwe", "Deye", "Livoltek", "LVFU", "SRNE",
    "CST", "WIPUVO", "Jinko", "Trina", "Canadian Solar", "AlpSolar", "Solis", "Greewatt",
    "Growatt", "Oliter", "Calidad", "Tongwei", "Runergy", "SunGrow", "BNN", "Canadian",
    "Pylontech", "LVTOPSUN",
  ];
  for (const b of known) {
    if (description.toLowerCase().includes(b.toLowerCase())) return b === "PHLSolar" ? "PHLSolar" : b;
  }
  // Skip leading spec tokens ("51v 314ah BNN battery") so a voltage or
  // capacity never becomes the brand.
  const words = description.split(/\s+/).filter(Boolean);
  const firstName = words.find((w) => /^[a-z]/i.test(w) && !/^\d/.test(w) && w.length > 1);
  return firstName ?? words[0] ?? "Unknown";
}

export function extractWattage(text: string): number | null {
  const m = text.match(/(\d{3,4})\s*w/i);
  return m ? Number(m[1]) : null;
}

export function extractEfficiency(text: string): number | null {
  const m = text.match(/(\d{2}(?:\.\d)?)\s*%/);
  return m ? Number(m[1]) : null;
}

export function extractPowerKw(text: string): number | null {
  const m = text.match(/(\d+(?:\.\d+)?)\s*(?:kwp?|kw)\b/i);
  return m ? Number(m[1]) : null;
}

export function extractCapacityKwh(text: string): number | null {
  const kwh = text.match(/(\d+(?:\.\d+)?)\s*kwh/i);
  if (kwh) return Number(kwh[1]);
  const ah = text.match(/(\d+(?:\.\d+)?)\s*ah/i);
  const volts = extractVoltage(text) ?? 51.2;
  if (ah) return Math.round(((Number(ah[1]) * volts) / 1000) * 100) / 100;
  return null;
}

export function extractVoltage(text: string): number | null {
  const m = text.match(/(\d+(?:\.\d+)?)\s*v\b/i);
  if (!m) return null;
  return normalizeVoltage(Number(m[1]));
}

export function normalizeVoltage(v: number | null | undefined): number {
  if (!v) return 48;
  if (v >= 45) return 48;
  if (v >= 22) return 24;
  return 12;
}

export function classifyInverterType(text: string): string {
  const d = text.toLowerCase();
  if (/off[\s-]?grid|offgrid/i.test(d)) return "off-grid";
  // HOOG = "hybrid on/off grid", the vendor's name for its hybrid series.
  if (/hybrid|hyb\b|hoog/i.test(d)) return "hybrid";
  return "grid-tie";
}

export function parseCsvRows(csvText: string): ImportRow[] {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
  if (lines.length < 2) return [];

  const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const idx = (name: string) => header.indexOf(name);

  return lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const type = (cols[idx("type")] ?? "").toLowerCase() as ImportProductType;
    const srp = Number(cols[idx("srp")] ?? cols[idx("price")] ?? 0);
    return {
      type,
      brand: cols[idx("brand")] ?? "",
      model: cols[idx("model")] ?? "",
      srp,
      wattage: num(cols[idx("wattage")]),
      efficiency: num(cols[idx("efficiency")]),
      powerKw: num(cols[idx("power_kw")] ?? cols[idx("powerkw")]),
      inverterType: cols[idx("inverter_type")] ?? cols[idx("invertertype")],
      voltage: num(cols[idx("voltage")]),
      capacityKwh: num(cols[idx("capacity_kwh")] ?? cols[idx("capacitykwh")]),
      chemistry: cols[idx("chemistry")] ?? undefined,
    };
  }).filter((r) => r.type && r.brand && r.model && r.srp > 0);
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (const ch of line) {
    if (ch === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (ch === "," && !inQuotes) {
      result.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  result.push(cur.trim());
  return result;
}

function num(v: string | undefined): number | undefined {
  if (!v) return undefined;
  const n = Number(v.replace(/,/g, ""));
  return Number.isFinite(n) ? n : undefined;
}

/** Parse price-list style PDF text (SRP + DESCRIPTION columns). */
export function parsePdfPriceListText(text: string): ImportRow[] {
  const rows: ImportRow[] = [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  const priceRe = /P\s*([\d,]+(?:\.\d{2})?)/i;
  const descriptions: string[] = [];
  const prices: number[] = [];

  for (const line of lines) {
    if (/^confidential|^page \d|^item #|^description|^-- \d+ of/i.test(line)) continue;
    const priceMatch = line.match(priceRe);
    if (priceMatch && /unit|set|pair|pcs|meter|roll|box|pack/i.test(line)) {
      prices.push(Number(priceMatch[1].replace(/,/g, "")));
      continue;
    }
    if (line.length > 8 && !/^\d+$/.test(line)) {
      descriptions.push(line.replace(/\s+/g, " "));
    }
  }

  const count = Math.min(prices.length, descriptions.length);
  for (let i = 0; i < count; i++) {
    const desc = descriptions[i];
    const type = classifyProductType(desc);
    if (!type) continue;
    const brand = extractBrand(desc);
    rows.push({
      type,
      brand,
      model: desc.replace(new RegExp(`^${brand}\\s*`, "i"), "").trim() || desc,
      srp: prices[i],
      wattage: extractWattage(desc) ?? undefined,
      efficiency: extractEfficiency(desc) ?? undefined,
      powerKw: extractPowerKw(desc) ?? undefined,
      inverterType: type === "inverter" ? classifyInverterType(desc) : undefined,
      voltage: extractVoltage(desc) ?? undefined,
      capacityKwh: type === "battery" ? extractCapacityKwh(desc) ?? undefined : undefined,
      chemistry: type === "battery" ? "LiFePO4" : undefined,
    });
  }

  return rows;
}

export const SAMPLE_CSV = `# SolarWeb product import format — use SRP as the price column
type,brand,model,srp,wattage,efficiency,power_kw,voltage,capacity_kwh,chemistry,inverter_type
panel,Phlsolar,625W Mono Bifacial N-type Tier 1,6500,625,22.5,,,,
panel,Powitt,610W Mono Bifacial N-type Tier 1,6300,610,22.5,,,,
inverter,Solax,10kW Grid-tie,27000,,,10,48,,,grid-tie
inverter,Deye,Hybrid 6kW 1ph,45000,,,6,48,,,hybrid
battery,LVFU,Powerwall 51.2V 100AH,22000,,,,51,5.12,LiFePO4,
battery,Livoltek,BLF51-5R32001 IP65 100AH,75000,,,,51,5.12,LiFePO4,
`;
