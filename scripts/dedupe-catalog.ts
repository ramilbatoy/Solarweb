/**
 * One-time catalog reconciliation.
 *
 * 1. Merges products that are the same item stored twice (the workbook import
 *    created a second row when the stored model string was formatted
 *    differently, e.g. "Powerwall 51.2V 100AH" vs "Powerwall 51.2v100ah").
 *    The oldest record is kept so saved proposals keep resolving, and any
 *    project referencing the duplicate is repointed before deletion.
 *
 * 2. Backfills supplier prices for products that predate the workbook. Their
 *    price came from the SRP column of the 4/30/2026 price list, which is the
 *    same figure the workbook lists as SUPPLIER PRICE for every overlapping
 *    product. Those records therefore held a cost, not a selling price.
 *
 * Run with --dry to preview.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { prisma } from "@/lib/db";
import { catalogMatchers, catalogRowFromRecord } from "@/lib/catalog/import-xlsx";
import { parseUpdatedWorkbookDetailed } from "@/lib/catalog/parse-xlsx";

const DRY = process.argv.includes("--dry");
const WORKBOOK = resolve(process.cwd(), "data/updated.xlsx");

/** Workbook markup for panels / inverters / batteries (cell G1 = 0.2). */
const EQUIPMENT_MARKUP = 0.2;

type Kind = "panel" | "inverter" | "battery";

function sellingFromSupplier(supplier: number): number {
  return Math.ceil(supplier * (1 + EQUIPMENT_MARKUP));
}

async function repointProjects(kind: Kind, fromId: string, toId: string) {
  const field =
    kind === "panel"
      ? "selectedPanelId"
      : kind === "inverter"
        ? "selectedInverterId"
        : "selectedBatteryId";
  const affected = await prisma.project.count({ where: { [field]: fromId } });
  if (affected > 0 && !DRY) {
    await prisma.project.updateMany({
      where: { [field]: fromId },
      data: { [field]: toId || null },
    });
  }
  return affected;
}

async function dedupe(kind: Kind) {
  const rows = await (kind === "panel"
    ? prisma.panel.findMany({ orderBy: { createdAt: "asc" } })
    : kind === "inverter"
      ? prisma.inverter.findMany({ orderBy: { createdAt: "asc" } })
      : prisma.battery.findMany({ orderBy: { createdAt: "asc" } }));

  const kept: unknown[] = [];
  const merges: { keeper: string; duplicate: string; repointed: number }[] = [];
  const match = catalogMatchers[kind] as (
    existing: unknown[],
    row: ReturnType<typeof catalogRowFromRecord>
  ) => { id: string; brand: string } | undefined;

  for (const row of rows as Array<{ id: string; brand: string; model: string }>) {
    const existing = match(kept, catalogRowFromRecord(kind, row));
    if (!existing) {
      kept.push(row);
      continue;
    }

    const repointed = await repointProjects(kind, row.id, existing.id);
    merges.push({
      keeper: `${existing.id} (${existing.brand})`,
      duplicate: `${row.brand} ${row.model}`,
      repointed,
    });

    if (!DRY) {
      if (kind === "panel") await prisma.panel.delete({ where: { id: row.id } });
      else if (kind === "inverter") await prisma.inverter.delete({ where: { id: row.id } });
      else await prisma.battery.delete({ where: { id: row.id } });
    }
  }

  return merges;
}

async function backfillLegacyPricing(kind: Kind) {
  const rows = await (kind === "panel"
    ? prisma.panel.findMany()
    : kind === "inverter"
      ? prisma.inverter.findMany()
      : prisma.battery.findMany());

  const changes: { name: string; cost: number; oldSelling: number; newSelling: number }[] = [];

  for (const row of rows) {
    const supplier = Number(row.supplierPrice);
    const selling = Number(row.pricePhp);
    // Only records that never received workbook pricing.
    if (supplier > 0 || selling <= 0) continue;

    const newSelling = sellingFromSupplier(selling);
    changes.push({
      name: `${row.brand} ${row.model}`,
      cost: selling,
      oldSelling: selling,
      newSelling,
    });

    if (!DRY) {
      const data = { supplierPrice: selling, pricePhp: newSelling };
      if (kind === "panel") await prisma.panel.update({ where: { id: row.id }, data });
      else if (kind === "inverter") await prisma.inverter.update({ where: { id: row.id }, data });
      else await prisma.battery.update({ where: { id: row.id }, data });
    }
  }

  return changes;
}

/**
 * Removes rows left behind by an earlier import whose identity rules differed
 * (they carry the workbook source tag but a SKU the workbook no longer emits,
 * because the current row now updates a different record). These orphans keep
 * stale specs and prices in the catalog.
 */
async function removeStaleWorkbookRows(validSkus: Set<string>) {
  const removed: string[] = [];

  type SweepRow = {
    id: string;
    sku: string | null;
    specs?: unknown;
    brand?: string | null;
    model?: string | null;
    name?: string | null;
  };

  const sweep = async (kind: Kind | "mounting" | "cable", rows: SweepRow[]) => {
    // Mounting kits and cables exist only because of the workbook, so any SKU
    // it no longer emits is an artifact. Equipment predates the workbook, so
    // there the source tag is required before removing anything.
    const workbookOnlyTable = kind === "mounting" || kind === "cable";
    for (const row of rows) {
      const tagged =
        !!row.specs &&
        typeof row.specs === "object" &&
        (row.specs as { source?: unknown }).source === "updated.xlsx";
      if ((!tagged && !workbookOnlyTable) || !row.sku || validSkus.has(row.sku)) continue;

      const label = `${kind}: ${row.model ? `${row.brand} ${row.model}` : row.name}`;
      if (kind === "panel" || kind === "inverter" || kind === "battery") {
        await repointProjects(kind, row.id, "");
      }
      if (!DRY) {
        if (kind === "panel") await prisma.panel.delete({ where: { id: row.id } });
        else if (kind === "inverter") await prisma.inverter.delete({ where: { id: row.id } });
        else if (kind === "battery") await prisma.battery.delete({ where: { id: row.id } });
        else if (kind === "mounting") await prisma.mountingKit.delete({ where: { id: row.id } });
        else await prisma.cable.delete({ where: { id: row.id } });
      }
      removed.push(label);
    }
  };

  await sweep("panel", await prisma.panel.findMany());
  await sweep("inverter", await prisma.inverter.findMany());
  await sweep("battery", await prisma.battery.findMany());
  await sweep("mounting", await prisma.mountingKit.findMany());
  await sweep("cable", await prisma.cable.findMany());
  return removed;
}

async function main() {
  console.log(DRY ? "DRY RUN — no writes\n" : "Applying catalog reconciliation\n");

  const { rows } = parseUpdatedWorkbookDetailed(readFileSync(WORKBOOK));
  const validSkus = new Set(rows.map((r) => r.sku));
  const stale = await removeStaleWorkbookRows(validSkus);
  console.log(`stale rows from earlier imports removed = ${stale.length}`);
  for (const s of stale) console.log(`  - ${s}`);
  console.log("");

  for (const kind of ["panel", "inverter", "battery"] as Kind[]) {
    const merges = await dedupe(kind);
    console.log(`${kind}: merged ${merges.length} duplicate(s)`);
    for (const m of merges) {
      console.log(
        `  - "${m.duplicate}" -> keeper ${m.keeper}${m.repointed ? ` (repointed ${m.repointed} project(s))` : ""}`
      );
    }
  }

  console.log("");
  for (const kind of ["panel", "inverter", "battery"] as Kind[]) {
    const changes = await backfillLegacyPricing(kind);
    console.log(`${kind}: cost-priced records corrected = ${changes.length}`);
    for (const c of changes) {
      console.log(`  - ${c.name}: supplier=${c.cost}, selling ${c.oldSelling} -> ${c.newSelling}`);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
