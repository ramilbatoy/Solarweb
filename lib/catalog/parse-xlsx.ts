import * as XLSX from "xlsx";
import {
  catalogSku,
  parseCapacityKwh,
  parseMoney,
  parseSizeKw,
  parseVoltage,
  parseWattage,
  prettifySpecText,
} from "@/lib/catalog/normalize";
import {
  classifyInverterType,
  extractBrand,
  extractEfficiency,
  normalizeVoltage,
} from "@/lib/catalog/import";

export type ExcelProductKind = "panel" | "inverter" | "battery" | "mounting" | "cable";

export interface ExcelCatalogRow {
  kind: ExcelProductKind;
  description: string;
  uom: string;
  supplierPrice: number;
  sellingPrice: number;
  size: unknown;
  vendor: string;
  priceDate: string;
  brand: string;
  model: string;
  sku: string;
  wattage?: number;
  efficiency?: number;
  powerKw?: number;
  inverterType?: string;
  voltage?: number;
  capacityKwh?: number;
  chemistry?: string;
  kitType?: string;
  cableType?: string;
  sizeGauge?: string;
}

const SHEET_KIND: Record<string, ExcelProductKind> = {
  "Price-Inverters": "inverter",
  "Price-Solar_Panels": "panel",
  "Price-Batteries": "battery",
  "Price-Mounting_Kit": "mounting",
  "Price-Cables": "cable",
};

function cell(row: unknown[], i: number): unknown {
  return row[i] ?? "";
}

function str(value: unknown): string {
  return String(value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/[\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function inferKitType(description: string): string {
  const d = description.toLowerCase();
  if (/rail/.test(d)) return "railing";
  if (/clamp/.test(d)) return "clamp";
  if (/hook|hanger|bracket/.test(d)) return "bracket";
  if (/ground/.test(d)) return "grounding";
  if (/screw|bolt|nut/.test(d)) return "fastener";
  return "accessory";
}

function inferCableType(description: string): string {
  const d = description.toLowerCase();
  if (/cable|wire/.test(d)) return "cable";
  if (/mcb|mccb|breaker/.test(d)) return "breaker";
  if (/spd/.test(d)) return "spd";
  if (/mc4|connector|gland/.test(d)) return "connector";
  if (/ats|transfer/.test(d)) return "switch";
  if (/distribution box/.test(d)) return "enclosure";
  return "accessory";
}

function inferGauge(description: string): string | undefined {
  const m = description.match(/(\d+\s*[x×*]\s*\d+\s*mm2?|\d+\s*mm2?)/i);
  return m ? m[1].replace(/\s+/g, "") : undefined;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface WorkbookConflict {
  sku: string;
  description: string;
  uom: string;
  keptSellingPrice: number;
  droppedSellingPrice: number;
}

/**
 * The workbook repeats a few products with different prices (data entry
 * duplicates). Keep the last occurrence — lowest row wins as the most recent
 * edit — and report the dropped rows instead of creating twin products.
 */
export function dedupeCatalogRows(rows: ExcelCatalogRow[]): {
  rows: ExcelCatalogRow[];
  conflicts: WorkbookConflict[];
} {
  const bySku = new Map<string, ExcelCatalogRow>();
  const conflicts: WorkbookConflict[] = [];

  for (const row of rows) {
    const previous = bySku.get(row.sku);
    if (previous) {
      conflicts.push({
        sku: row.sku,
        description: row.description,
        uom: row.uom,
        keptSellingPrice: row.sellingPrice,
        droppedSellingPrice: previous.sellingPrice,
      });
    }
    bySku.set(row.sku, row);
  }

  return { rows: [...bySku.values()], conflicts };
}

export function parseUpdatedWorkbook(buffer: Buffer): ExcelCatalogRow[] {
  return parseUpdatedWorkbookDetailed(buffer).rows;
}

export function parseUpdatedWorkbookDetailed(buffer: Buffer): {
  rows: ExcelCatalogRow[];
  conflicts: WorkbookConflict[];
} {
  return dedupeCatalogRows(readWorkbookRows(buffer));
}

function readWorkbookRows(buffer: Buffer): ExcelCatalogRow[] {
  const wb = XLSX.read(buffer, { type: "buffer", raw: true });
  const rows: ExcelCatalogRow[] = [];

  for (const sheetName of wb.SheetNames) {
    const kind = SHEET_KIND[sheetName];
    if (!kind) continue;
    const sheet = wb.Sheets[sheetName];
    const matrix = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, {
      header: 1,
      defval: "",
      raw: true,
    });

    for (let i = 2; i < matrix.length; i++) {
      const r = matrix[i] ?? [];
      const description = str(cell(r, 0));
      if (!description || /^description$/i.test(description)) continue;
      const sellingPrice = parseMoney(cell(r, 6));
      const supplierPrice = parseMoney(cell(r, 2));
      if (sellingPrice <= 0 && supplierPrice <= 0) continue;

      const uom = str(cell(r, 1)) || "pcs";
      const vendor = str(cell(r, 4));
      const priceDate = str(cell(r, 5));
      const size = cell(r, 3);
      const brand = extractBrand(description);
      const withoutBrand = description
        .replace(new RegExp(`^${escapeRegExp(brand)}\\s*`, "i"), "")
        .trim();
      const model = prettifySpecText(withoutBrand || description);
      // Identity must not include price: a price change in the workbook has to
      // update the existing product, never create a second one.
      const sku = catalogSku([kind, description, uom, vendor]);

      const base: ExcelCatalogRow = {
        kind,
        description,
        uom,
        supplierPrice,
        sellingPrice: sellingPrice > 0 ? sellingPrice : Math.round(supplierPrice * 1.2 * 100) / 100,
        size,
        vendor,
        priceDate,
        brand,
        model,
        sku,
      };

      if (kind === "panel") {
        rows.push({
          ...base,
          wattage: parseWattage(size, description) ?? 550,
          efficiency: extractEfficiency(description) ?? 22.5,
        });
      } else if (kind === "inverter") {
        rows.push({
          ...base,
          powerKw: parseSizeKw(size, description) ?? 5,
          inverterType: classifyInverterType(description),
          voltage: normalizeVoltage(parseVoltage(description)),
        });
      } else if (kind === "battery") {
        const rawVoltage = parseVoltage(description);
        rows.push({
          ...base,
          capacityKwh: parseCapacityKwh(description, rawVoltage) ?? 5,
          voltage: normalizeVoltage(rawVoltage),
          chemistry: "LiFePO4",
        });
      } else if (kind === "mounting") {
        rows.push({ ...base, kitType: inferKitType(description) });
      } else {
        rows.push({
          ...base,
          cableType: inferCableType(description),
          sizeGauge: inferGauge(description),
        });
      }
    }
  }

  return rows;
}
