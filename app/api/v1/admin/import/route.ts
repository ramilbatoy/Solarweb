import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/require-admin";
import { parseUploadBuffer } from "@/lib/catalog/parse-upload";
import { importRows } from "@/lib/catalog/import";
import { parseUpdatedWorkbook } from "@/lib/catalog/parse-xlsx";
import { importExcelCatalog } from "@/lib/catalog/import-xlsx";

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const name = file.name.toLowerCase();

    if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
      const excelRows = parseUpdatedWorkbook(buffer);
      if (!excelRows.length) {
        return NextResponse.json({ error: "No priced rows found in workbook" }, { status: 400 });
      }
      const result = await importExcelCatalog(prisma, excelRows);
      return NextResponse.json({
        ...result,
        total: excelRows.length,
        message: `Imported ${result.created} new, updated ${result.updated}`,
      });
    }

    const rows = await parseUploadBuffer(buffer, file.name);
    if (!rows.length) {
      return NextResponse.json(
        { error: "No panels, inverters, or batteries found in file" },
        { status: 400 }
      );
    }

    const result = await importRows(prisma, rows);
    return NextResponse.json({
      ...result,
      total: rows.length,
      message: `Imported ${result.created} new, updated ${result.updated}, skipped ${result.skipped}`,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Import failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
