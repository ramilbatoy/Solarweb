import { readFileSync } from "fs";
import { join } from "path";
import {
  PRICE_LIST_PANELS,
  PRICE_LIST_INVERTERS,
  PRICE_LIST_BATTERIES,
} from "../data/catalog-price-list";

type Row = { type: string; brand: string; model: string; srp: number; description?: string };

const parsed = JSON.parse(
  readFileSync(join(__dirname, "../db/parsed.json"), "utf8")
) as Row[];

const key = (b: string, m: string) =>
  `${b.toLowerCase().trim()}|||${m.toLowerCase().trim()}`;

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const catalog = [
  ...PRICE_LIST_PANELS.map((p) => ({ type: "panel", brand: p.brand, model: p.model, srp: p.srp })),
  ...PRICE_LIST_INVERTERS.map((p) => ({
    type: "inverter",
    brand: p.brand,
    model: p.model,
    srp: p.srp,
  })),
  ...PRICE_LIST_BATTERIES.map((p) => ({
    type: "battery",
    brand: p.brand,
    model: p.model,
    srp: p.srp,
  })),
];

const pdfMap = new Map(parsed.map((p) => [`${p.type}::${key(p.brand, p.model)}`, p]));
const catMap = new Map(catalog.map((p) => [`${p.type}::${key(p.brand, p.model)}`, p]));

const missingInCatalog = parsed.filter(
  (p: Row) => !catMap.has(`${p.type}::${key(p.brand, p.model)}`)
);
const missingInPdf = catalog.filter((p) => !pdfMap.has(`${p.type}::${key(p.brand, p.model)}`));
const priceMismatch = catalog.filter((p) => {
  const pdf = pdfMap.get(`${p.type}::${key(p.brand, p.model)}`);
  return pdf && pdf.srp !== p.srp;
});

// Fuzzy: catalog item not exact match but PDF has same brand+srp
const fuzzyMissing = missingInPdf.filter((p) => {
  return parsed.some(
    (x: Row) =>
      x.type === p.type &&
      x.brand.toLowerCase() === p.brand.toLowerCase() &&
      x.srp === p.srp
  );
});

console.log("PDF products:", parsed.length);
console.log("Catalog products:", catalog.length);
console.log("\n=== In PDF, NOT in catalog (exact) ===");
missingInCatalog.forEach((p: Row) =>
  console.log(`  + ${p.type} | ${p.brand} | ${p.model} | ₱${p.srp}`)
);
console.log("\n=== In catalog, NOT in PDF (exact) ===");
missingInPdf.forEach((p) => console.log(`  ? ${p.type} | ${p.brand} | ${p.model} | ₱${p.srp}`));
console.log("\n=== Price mismatches ===");
priceMismatch.forEach((p) => {
  const pdf = pdfMap.get(`${p.type}::${key(p.brand, p.model)}`);
  console.log(`  $ ${p.brand} ${p.model}: catalog ₱${p.srp} vs pdf ₱${pdf?.srp}`);
});
console.log("\n=== Catalog items with same brand+srp in PDF (model name drift) ===");
fuzzyMissing.forEach((p) => {
  const match = parsed.find(
    (x: Row) =>
      x.type === p.type &&
      x.brand.toLowerCase() === p.brand.toLowerCase() &&
      x.srp === p.srp
  );
  console.log(`  ~ catalog: ${p.model}`);
  console.log(`    pdf:     ${match?.model}`);
});
