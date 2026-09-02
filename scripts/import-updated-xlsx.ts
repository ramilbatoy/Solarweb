import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { prisma } from "@/lib/db";
import { parseUpdatedWorkbookDetailed } from "@/lib/catalog/parse-xlsx";
import { importExcelCatalog } from "@/lib/catalog/import-xlsx";

const DEFAULT_PATHS = [
  resolve(process.cwd(), "data/updated.xlsx"),
  resolve(process.env.HOME ?? "", "Desktop/updated.xlsx"),
];

async function main() {
  const path = process.argv[2] || DEFAULT_PATHS.find((p) => {
    try {
      readFileSync(p);
      return true;
    } catch {
      return false;
    }
  });
  if (!path) {
    console.error("Could not find updated.xlsx");
    process.exit(1);
  }

  console.log(`Importing ${path}`);
  const { rows, conflicts } = parseUpdatedWorkbookDetailed(readFileSync(path));
  console.log(`Parsed ${rows.length} rows`);
  for (const c of conflicts) {
    console.warn(
      `Workbook conflict: "${c.description}" (${c.uom}) appears twice — kept ${c.keptSellingPrice}, dropped ${c.droppedSellingPrice}`
    );
  }
  const result = await importExcelCatalog(prisma, rows);
  console.log(
    JSON.stringify(
      {
        created: result.created,
        updated: result.updated,
        skipped: result.skipped,
        errors: result.errors.slice(0, 20),
        panels: result.panels,
        inverters: result.inverters,
        batteries: result.batteries,
        mountingKits: result.mountingKits,
        cables: result.cables,
      },
      null,
      2
    )
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
