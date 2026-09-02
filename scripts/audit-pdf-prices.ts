import { readFileSync } from "fs";
import { join } from "path";
import { PrismaClient } from "@prisma/client";
import {
  PRICE_LIST_INVERTERS,
  PRICE_LIST_BATTERIES,
} from "../data/catalog-price-list";

type Row = { type: string; brand: string; model: string; srp: number; description?: string };

const parsed = JSON.parse(
  readFileSync(join(__dirname, "../db/parsed.json"), "utf8")
) as Row[];

const normBrand = (b: string) => b.trim().toLowerCase().replace(/phlsolar/, "phlsolar");
const normModel = (m: string) =>
  m
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function matchPdf(
  type: string,
  brand: string,
  model: string,
  srp: number
): Row | undefined {
  const nb = normBrand(brand);
  const nm = normModel(model);
  return parsed.find(
    (p) =>
      p.type === type &&
      normBrand(p.brand) === nb &&
      (normModel(p.model) === nm || p.srp === srp)
  );
}

async function main() {
  const prisma = new PrismaClient();

  console.log("=== Catalog vs PDF SRP (inverters + batteries) ===\n");

  const catalog = [
    ...PRICE_LIST_INVERTERS.map((p) => ({ ...p, type: "inverter" as const })),
    ...PRICE_LIST_BATTERIES.map((p) => ({ ...p, type: "battery" as const })),
  ];

  const priceDrift: typeof catalog = [];
  const noPdfMatch: typeof catalog = [];

  for (const c of catalog) {
    const pdf = parsed.find(
      (p) =>
        p.type === c.type &&
        normBrand(p.brand) === normBrand(c.brand) &&
        p.srp === c.srp
    );
    const pdfExact = parsed.find(
      (p) =>
        p.type === c.type &&
        normBrand(p.brand) === normBrand(c.brand) &&
        normModel(p.model) === normModel(c.model)
    );
    if (!pdf && !pdfExact) {
      const fuzzy = matchPdf(c.type, c.brand, c.model, c.srp);
      if (!fuzzy) noPdfMatch.push(c);
    }
    if (pdfExact && pdfExact.srp !== c.srp) priceDrift.push(c);
  }

  const pdfOnly = parsed.filter(
    (p) =>
      (p.type === "inverter" || p.type === "battery") &&
      !catalog.some(
        (c) =>
          c.type === p.type &&
          normBrand(c.brand) === normBrand(p.brand) &&
          c.srp === p.srp
      ) &&
      !catalog.some(
        (c) =>
          c.type === p.type &&
          normBrand(c.brand) === normBrand(p.brand) &&
          normModel(c.model) === normModel(p.model)
      )
  );

  // PDF rows in catalog by brand+srp but catalog price wrong
  const catalogPriceWrong = catalog.filter((c) => {
    const pdf = parsed.find(
      (p) =>
        p.type === c.type &&
        normBrand(p.brand) === normBrand(c.brand) &&
        normModel(p.model) === normModel(c.model)
    );
    return pdf && pdf.srp !== c.srp;
  });

  console.log("Catalog price != PDF SRP (by normalized model):");
  catalogPriceWrong.forEach((c) => {
    const pdf = parsed.find(
      (p) =>
        p.type === c.type &&
        normBrand(p.brand) === normBrand(c.brand) &&
        normModel(p.model) === normModel(c.model)
    );
    console.log(`  ${c.type} | ${c.brand} | ${c.model}`);
    console.log(`    catalog ₱${c.srp} -> pdf ₱${pdf?.srp}`);
  });
  if (!catalogPriceWrong.length) console.log("  (none)");

  console.log("\nPDF inverters/batteries not in catalog (by brand+srp):");
  pdfOnly.forEach((p) => console.log(`  + ${p.type} | ${p.brand} | ${p.model} | ₱${p.srp}`));
  if (!pdfOnly.length) console.log("  (none)");

  const [dbInv, dbBat] = await Promise.all([
    prisma.inverter.findMany({ orderBy: [{ brand: "asc" }, { model: "asc" }] }),
    prisma.battery.findMany({ orderBy: [{ brand: "asc" }, { model: "asc" }] }),
  ]);

  const catalogInvMap = new Map(
    PRICE_LIST_INVERTERS.map((p) => [`${normBrand(p.brand)}|||${normModel(p.model)}`, p.srp])
  );
  const catalogBatMap = new Map(
    PRICE_LIST_BATTERIES.map((p) => [`${normBrand(p.brand)}|||${normModel(p.model)}`, p.srp])
  );

  console.log("\n=== DB vs catalog SRP (inverters) ===");
  let invMismatch = 0;
  for (const row of dbInv) {
    const k = `${normBrand(row.brand)}|||${normModel(row.model)}`;
    const expected = catalogInvMap.get(k);
    if (expected != null && Number(row.pricePhp) !== expected) {
      invMismatch++;
      console.log(`  ${row.brand} | ${row.model}: DB ₱${Number(row.pricePhp)} -> ₱${expected}`);
    }
  }
  if (!invMismatch) console.log("  All PDF inverters match catalog SRP");

  console.log("\n=== DB vs catalog SRP (batteries) ===");
  let batMismatch = 0;
  for (const row of dbBat) {
    const k = `${normBrand(row.brand)}|||${normModel(row.model)}`;
    const expected = catalogBatMap.get(k);
    if (expected != null && Number(row.pricePhp) !== expected) {
      batMismatch++;
      console.log(`  ${row.brand} | ${row.model}: DB ₱${Number(row.pricePhp)} -> ₱${expected}`);
    }
  }
  if (!batMismatch) console.log("  All PDF batteries match catalog SRP");

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
