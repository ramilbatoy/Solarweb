/**
 * Sync PDF catalog products (db/1.pdf → data/catalog-price-list.ts) into the database.
 *
 * - Upserts only panels/inverters/batteries from the price list (SRP column).
 * - Removes stale PDF-import duplicates (same type + brand + SRP as a PDF row, different model).
 * - Leaves fallback catalog rows and any other DB products not in the PDF untouched.
 */
import { PrismaClient } from "@prisma/client";
import { CATALOG_FALLBACK } from "../lib/catalog/fallback";
import {
  PRICE_LIST_PANELS,
  PRICE_LIST_INVERTERS,
  PRICE_LIST_BATTERIES,
} from "../data/catalog-price-list";
import { seedPriceListCatalog } from "../lib/catalog/import";

const prisma = new PrismaClient();

const key = (brand: string, model: string) =>
  `${brand.trim().toLowerCase()}|||${model.trim().toLowerCase()}`;

/** Normalize brand spelling so PHLSolar / Phlsolar match for duplicate detection. */
const normBrand = (brand: string) => {
  const b = brand.trim().toLowerCase();
  if (b === "phlsolar") return "phlsolar";
  return b;
};

type PdfRow = { brand: string; model: string; srp: number };

function isExactPdfRow(
  row: { brand: string; model: string },
  pdfRows: PdfRow[]
): boolean {
  return pdfRows.some((p) => p.brand === row.brand && p.model === row.model);
}

function isStalePdfDuplicate(
  row: { brand: string; model: string; pricePhp: { toString(): string } | number },
  fallbackKeys: Set<string>,
  pdfByType: PdfRow[]
): boolean {
  const rowKey = key(row.brand, row.model);
  if (fallbackKeys.has(rowKey)) return false;
  if (isExactPdfRow(row, pdfByType)) return false;

  const price = Number(row.pricePhp);
  const brand = normBrand(row.brand);
  return pdfByType.some((p) => normBrand(p.brand) === brand && p.srp === price);
}

async function main() {
  const pdfPanels: PdfRow[] = PRICE_LIST_PANELS.map((p) => ({
    brand: p.brand,
    model: p.model,
    srp: p.srp,
  }));
  const pdfInverters: PdfRow[] = PRICE_LIST_INVERTERS.map((p) => ({
    brand: p.brand,
    model: p.model,
    srp: p.srp,
  }));
  const pdfBatteries: PdfRow[] = PRICE_LIST_BATTERIES.map((p) => ({
    brand: p.brand,
    model: p.model,
    srp: p.srp,
  }));

  const fallbackPanelKeys = new Set(
    CATALOG_FALLBACK.panels.map((p) => key(p.brand, p.model))
  );
  const fallbackInverterKeys = new Set(
    CATALOG_FALLBACK.inverters.map((p) => key(p.brand, p.model))
  );
  const fallbackBatteryKeys = new Set(
    CATALOG_FALLBACK.batteries.map((p) => key(p.brand, p.model))
  );

  const [panels, inverters, batteries] = await Promise.all([
    prisma.panel.findMany(),
    prisma.inverter.findMany(),
    prisma.battery.findMany(),
  ]);

  const logPriceFixes = (
    label: string,
    rows: { brand: string; model: string; pricePhp: { toString(): string } | number }[],
    pdfRows: PdfRow[]
  ) => {
    const fixes = rows
      .map((row) => {
        const exact = pdfRows.find((p) => p.brand === row.brand && p.model === row.model);
        if (!exact) return null;
        const current = Number(row.pricePhp);
        if (current === exact.srp) return null;
        return { brand: row.brand, model: row.model, from: current, to: exact.srp };
      })
      .filter(Boolean) as { brand: string; model: string; from: number; to: number }[];

    if (fixes.length === 0) {
      console.log(`No ${label} SRP price corrections needed.`);
      return;
    }
    console.log(`Updating ${fixes.length} ${label} to PDF SRP:`);
    for (const f of fixes) {
      console.log(`  - ${f.brand} ${f.model}: ₱${f.from} → ₱${f.to}`);
    }
  };

  logPriceFixes("inverters", inverters, pdfInverters);
  logPriceFixes("batteries", batteries, pdfBatteries);

  const stalePanels = panels.filter((p) =>
    isStalePdfDuplicate(p, fallbackPanelKeys, pdfPanels)
  );
  const staleInverters = inverters.filter((p) =>
    isStalePdfDuplicate(p, fallbackInverterKeys, pdfInverters)
  );
  const staleBatteries = batteries.filter((p) =>
    isStalePdfDuplicate(p, fallbackBatteryKeys, pdfBatteries)
  );

  const logStale = (label: string, rows: { brand: string; model: string }[]) => {
    if (rows.length === 0) {
      console.log(`No stale PDF duplicate ${label} to remove.`);
      return;
    }
    console.log(`Removing ${rows.length} stale PDF duplicate ${label}:`);
    for (const r of rows) console.log(`  - ${r.brand} ${r.model}`);
  };

  logStale("panels", stalePanels);
  logStale("inverters", staleInverters);
  logStale("batteries", staleBatteries);

  if (stalePanels.length)
    await prisma.panel.deleteMany({ where: { id: { in: stalePanels.map((r) => r.id) } } });
  if (staleInverters.length)
    await prisma.inverter.deleteMany({ where: { id: { in: staleInverters.map((r) => r.id) } } });
  if (staleBatteries.length)
    await prisma.battery.deleteMany({ where: { id: { in: staleBatteries.map((r) => r.id) } } });

  const res = await seedPriceListCatalog(prisma);
  console.log(
    `\nPrice list synced: ${res.created} created, ${res.updated} updated, ${res.skipped} skipped.`
  );
  if (res.errors.length) console.log("Errors:", res.errors);

  const [pc, ic, bc] = await Promise.all([
    prisma.panel.count(),
    prisma.inverter.count(),
    prisma.battery.count(),
  ]);
  console.log(`\nFinal catalog counts -> panels: ${pc}, inverters: ${ic}, batteries: ${bc}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
