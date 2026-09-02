import type { Prisma, PrismaClient } from "@prisma/client";
import type { ImportResult } from "@/lib/catalog/import";
import type { ExcelCatalogRow } from "@/lib/catalog/parse-xlsx";
import {
  almostEqual,
  batteryForm,
  brandsMatch,
  compactSpec,
  INVERTER_TYPE_TOKENS,
  inverterPhase,
  normalizeText,
  optionalMatch,
  parseAh,
  specTokens,
} from "@/lib/catalog/normalize";

/** Existing spec JSON is merged, never replaced, so prior detail survives. */
function mergedSpecs(existing: unknown, row: ExcelCatalogRow): Prisma.InputJsonObject {
  const base =
    existing && typeof existing === "object" && !Array.isArray(existing)
      ? (existing as Prisma.InputJsonObject)
      : {};
  return {
    ...base,
    uom: row.uom,
    priceDate: row.priceDate,
    size: (row.size ?? null) as Prisma.InputJsonValue | null,
    source: "updated.xlsx",
  } as Prisma.InputJsonObject;
}

/**
 * True when one model name is the same product written with more words. Every
 * token of the shorter name must appear in the longer one, so extra filler
 * ("type", "1ph") is tolerated while a differing part number is not.
 *
 * `options.drop` removes tokens the caller compares separately (brand,
 * architecture), and `options.minTokens` is how much distinguishing text must
 * remain — 1 is safe only when brand, rating, type and phase already matched.
 */
function modelsLikelySame(
  a: string,
  b: string,
  options: { drop?: Iterable<string>; minTokens?: number } = {}
): boolean {
  const na = compactSpec(a);
  const nb = compactSpec(b);
  if (!na || !nb) return false;
  if (na === nb) return true;

  const ta = specTokens(a, options.drop);
  const tb = specTokens(b, options.drop);
  const [short, long] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  if (short.length < (options.minTokens ?? 2)) return false;
  const longSet = new Set(long);
  return short.every((t) => longSet.has(t));
}

function emptyResult(): ImportResult {
  return { created: 0, updated: 0, skipped: 0, errors: [] };
}

function mergeResult(into: ImportResult, extra: ImportResult) {
  into.created += extra.created;
  into.updated += extra.updated;
  into.skipped += extra.skipped;
  into.errors.push(...extra.errors);
}

export interface ExcelImportBreakdown extends ImportResult {
  panels: ImportResult;
  inverters: ImportResult;
  batteries: ImportResult;
  mountingKits: ImportResult;
  cables: ImportResult;
}

export async function importExcelCatalog(
  prisma: PrismaClient,
  rows: ExcelCatalogRow[]
): Promise<ExcelImportBreakdown> {
  const result: ExcelImportBreakdown = {
    ...emptyResult(),
    panels: emptyResult(),
    inverters: emptyResult(),
    batteries: emptyResult(),
    mountingKits: emptyResult(),
    cables: emptyResult(),
  };

  const [panels, inverters, batteries, kits, cables] = await Promise.all([
    prisma.panel.findMany(),
    prisma.inverter.findMany(),
    prisma.battery.findMany(),
    prisma.mountingKit.findMany(),
    prisma.cable.findMany(),
  ]);

  for (const row of rows) {
    try {
      if (row.kind === "panel") {
        const r = await upsertPanel(prisma, row, panels);
        mergeResult(result.panels, r);
      } else if (row.kind === "inverter") {
        const r = await upsertInverter(prisma, row, inverters);
        mergeResult(result.inverters, r);
      } else if (row.kind === "battery") {
        const r = await upsertBattery(prisma, row, batteries);
        mergeResult(result.batteries, r);
      } else if (row.kind === "mounting") {
        const r = await upsertMounting(prisma, row, kits);
        mergeResult(result.mountingKits, r);
      } else {
        const r = await upsertCable(prisma, row, cables);
        mergeResult(result.cables, r);
      }
    } catch (e) {
      const msg = `${row.kind} ${row.description}: ${e instanceof Error ? e.message : "failed"}`;
      result.errors.push(msg);
    }
  }

  mergeResult(result, result.panels);
  mergeResult(result, result.inverters);
  mergeResult(result, result.batteries);
  mergeResult(result, result.mountingKits);
  mergeResult(result, result.cables);
  return result;
}

type PanelRow = Awaited<ReturnType<PrismaClient["panel"]["findMany"]>>[number];
type InverterRow = Awaited<ReturnType<PrismaClient["inverter"]["findMany"]>>[number];
type BatteryRow = Awaited<ReturnType<PrismaClient["battery"]["findMany"]>>[number];
type KitRow = Awaited<ReturnType<PrismaClient["mountingKit"]["findMany"]>>[number];
type CableRow = Awaited<ReturnType<PrismaClient["cable"]["findMany"]>>[number];

export const catalogMatchers = {
  panel: (existing: PanelRow[], row: ExcelCatalogRow) => matchPanel(existing, row),
  inverter: (existing: InverterRow[], row: ExcelCatalogRow) => matchInverter(existing, row),
  battery: (existing: BatteryRow[], row: ExcelCatalogRow) => matchBattery(existing, row),
};

/**
 * Treats a stored product as if it came from the workbook, so de-duplication
 * uses exactly the same identity rules as the import.
 */
export function catalogRowFromRecord(
  kind: ExcelCatalogRow["kind"],
  record: {
    brand: string;
    model: string;
    wattage?: number;
    powerKw?: number;
    type?: string;
    capacityKwh?: number;
  }
): ExcelCatalogRow {
  return {
    kind,
    description: `${record.brand} ${record.model}`,
    uom: "",
    supplierPrice: 0,
    sellingPrice: 0,
    size: null,
    vendor: "",
    priceDate: "",
    brand: record.brand,
    model: record.model,
    sku: "",
    wattage: record.wattage,
    powerKw: record.powerKw,
    inverterType: record.type,
    capacityKwh: record.capacityKwh,
  };
}

function matchPanel(existing: PanelRow[], row: ExcelCatalogRow): PanelRow | undefined {
  return (
    existing.find((p) => p.sku && p.sku === row.sku) ??
    existing.find((p) => p.brand === row.brand && p.model === row.model) ??
    existing.find(
      (p) =>
        brandsMatch(p.brand, row.brand) &&
        row.wattage != null &&
        p.wattage === row.wattage &&
        (normalizeText(p.model) === normalizeText(row.model) ||
          normalizeText(p.model).includes(String(row.wattage)) ||
          normalizeText(row.model).includes(String(p.wattage)))
    )
  );
}

async function upsertPanel(
  prisma: PrismaClient,
  row: ExcelCatalogRow,
  cache: PanelRow[]
): Promise<ImportResult> {
  const result = emptyResult();
  const existing = matchPanel(cache, row);
  // `isActive` is create-only across every upsert here: a price refresh must
  // not resurrect a product an admin deliberately retired.
  const data = {
    brand: row.brand,
    model: row.model,
    wattage: row.wattage ?? 550,
    efficiency: row.efficiency ?? existing?.efficiency ?? 22.5,
    pricePhp: row.sellingPrice,
    supplierPrice: row.supplierPrice,
    sku: row.sku,
    supplier: row.vendor || null,
    specs: mergedSpecs(existing?.specs, row),
  };
  if (existing) {
    const updated = await prisma.panel.update({ where: { id: existing.id }, data });
    const idx = cache.findIndex((p) => p.id === existing.id);
    cache[idx] = updated;
    result.updated++;
  } else {
    const created = await prisma.panel.create({ data: { ...data, isActive: true } });
    cache.push(created);
    result.created++;
  }
  return result;
}

function matchInverter(existing: InverterRow[], row: ExcelCatalogRow): InverterRow | undefined {
  const rowPhase = inverterPhase(row.description);
  return (
    existing.find((p) => p.sku && p.sku === row.sku) ??
    existing.find((p) => p.brand === row.brand && p.model === row.model) ??
    existing.find(
      (p) =>
        brandsMatch(p.brand, row.brand) &&
        row.powerKw != null &&
        almostEqual(p.powerKw, row.powerKw, 0.05) &&
        p.type === (row.inverterType ?? p.type) &&
        optionalMatch(inverterPhase(p.model), rowPhase) &&
        modelsLikelySame(p.model, row.model, {
          // Brand, rating, architecture and phase are already equal here, so
          // those words carry no further identity.
          drop: [
            ...INVERTER_TYPE_TOKENS,
            ...specTokens(p.brand),
            ...specTokens(row.brand),
          ],
          minTokens: 1,
        })
    )
  );
}

async function upsertInverter(
  prisma: PrismaClient,
  row: ExcelCatalogRow,
  cache: InverterRow[]
): Promise<ImportResult> {
  const result = emptyResult();
  const existing = matchInverter(cache, row);
  const data = {
    brand: row.brand,
    model: row.model,
    type: row.inverterType ?? "hybrid",
    powerKw: row.powerKw ?? 5,
    voltage: row.voltage ?? 48,
    pricePhp: row.sellingPrice,
    supplierPrice: row.supplierPrice,
    sku: row.sku,
    supplier: row.vendor || null,
    specs: mergedSpecs(existing?.specs, row),
  };
  if (existing) {
    const updated = await prisma.inverter.update({ where: { id: existing.id }, data });
    cache[cache.findIndex((p) => p.id === existing.id)] = updated;
    result.updated++;
  } else {
    cache.push(await prisma.inverter.create({ data: { ...data, isActive: true } }));
    result.created++;
  }
  return result;
}

/**
 * Batteries are identified by brand + rated capacity, then disambiguated by
 * enclosure form and Ah rating so a "Powerwall 100AH" never absorbs the
 * "Stackable 100AH" of the same brand and capacity.
 */
function matchBattery(existing: BatteryRow[], row: ExcelCatalogRow): BatteryRow | undefined {
  const rowAh = parseAh(row.description);
  const rowForm = batteryForm(row.description);
  const sameClass = (p: BatteryRow) =>
    brandsMatch(p.brand, row.brand) &&
    row.capacityKwh != null &&
    almostEqual(p.capacityKwh, row.capacityKwh, 0.15);

  return (
    existing.find((p) => p.sku && p.sku === row.sku) ??
    existing.find((p) => p.brand === row.brand && p.model === row.model) ??
    existing.find((p) => sameClass(p) && compactSpec(p.model) === compactSpec(row.model)) ??
    existing.find(
      (p) =>
        sameClass(p) &&
        optionalMatch(parseAh(p.model), rowAh) &&
        batteryForm(p.model) === rowForm &&
        modelsLikelySame(p.model, row.model)
    )
  );
}

async function upsertBattery(
  prisma: PrismaClient,
  row: ExcelCatalogRow,
  cache: BatteryRow[]
): Promise<ImportResult> {
  const result = emptyResult();
  const existing = matchBattery(cache, row);
  const data = {
    brand: row.brand,
    model: row.model,
    capacityKwh: row.capacityKwh ?? existing?.capacityKwh ?? 5,
    voltage: row.voltage ?? 48,
    chemistry: row.chemistry ?? "LiFePO4",
    pricePhp: row.sellingPrice,
    supplierPrice: row.supplierPrice,
    sku: row.sku,
    supplier: row.vendor || null,
    specs: mergedSpecs(existing?.specs, row),
  };
  if (existing) {
    const updated = await prisma.battery.update({ where: { id: existing.id }, data });
    cache[cache.findIndex((p) => p.id === existing.id)] = updated;
    result.updated++;
  } else {
    cache.push(await prisma.battery.create({ data: { ...data, isActive: true } }));
    result.created++;
  }
  return result;
}

/**
 * Accessories have no brand/model pair, so identity is the workbook SKU with a
 * name + unit + supplier fallback. Price is deliberately excluded so a
 * repriced accessory updates in place; the supplier is required because the
 * workbook lists some items (e.g. "AC MCB 32A") from two suppliers at two
 * prices, and those are separate products.
 */
function matchAccessory<T extends { sku: string; name: string; uom: string; supplier: string | null }>(
  cache: T[],
  row: ExcelCatalogRow
): T | undefined {
  return (
    cache.find((p) => p.sku === row.sku) ??
    cache.find(
      (p) =>
        normalizeText(p.name) === normalizeText(row.description) &&
        normalizeText(p.uom) === normalizeText(row.uom) &&
        normalizeText(p.supplier ?? "") === normalizeText(row.vendor)
    )
  );
}

async function upsertMounting(
  prisma: PrismaClient,
  row: ExcelCatalogRow,
  cache: KitRow[]
): Promise<ImportResult> {
  const result = emptyResult();
  const existingKit = matchAccessory(cache, row);
  const data = {
    name: row.description,
    sku: row.sku,
    brand: row.vendor || row.brand,
    description: row.description,
    uom: row.uom,
    kitType: row.kitType ?? "accessory",
    sellingPrice: row.sellingPrice,
    supplierPrice: row.supplierPrice,
    supplier: row.vendor || null,
    priceDate: row.priceDate || null,
    specs: mergedSpecs(existingKit?.specs, row),
  };
  if (existingKit) {
    const existing = existingKit;
    const updated = await prisma.mountingKit.update({ where: { id: existing.id }, data });
    cache[cache.findIndex((p) => p.id === existing.id)] = updated;
    result.updated++;
  } else {
    cache.push(await prisma.mountingKit.create({ data: { ...data, isActive: true } }));
    result.created++;
  }
  return result;
}

async function upsertCable(
  prisma: PrismaClient,
  row: ExcelCatalogRow,
  cache: CableRow[]
): Promise<ImportResult> {
  const result = emptyResult();
  const existingCable = matchAccessory(cache, row);
  const data = {
    name: row.description,
    sku: row.sku,
    brand: row.vendor || row.brand,
    description: row.description,
    uom: row.uom,
    cableType: row.cableType ?? "accessory",
    sizeGauge: row.sizeGauge ?? null,
    length: /100m|meter|roll/i.test(row.uom) ? row.uom : null,
    sellingPrice: row.sellingPrice,
    supplierPrice: row.supplierPrice,
    supplier: row.vendor || null,
    priceDate: row.priceDate || null,
    specs: mergedSpecs(existingCable?.specs, row),
  };
  if (existingCable) {
    const existing = existingCable;
    const updated = await prisma.cable.update({ where: { id: existing.id }, data });
    cache[cache.findIndex((p) => p.id === existing.id)] = updated;
    result.updated++;
  } else {
    cache.push(await prisma.cable.create({ data: { ...data, isActive: true } }));
    result.created++;
  }
  return result;
}
