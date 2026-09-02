import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/require-admin";
import { SAMPLE_CSV } from "@/lib/catalog/import";
import * as XLSX from "xlsx";

export async function GET(request: Request) {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") ?? "csv";

  if (format === "csv") {
    return new NextResponse(SAMPLE_CSV, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="solarweb-product-import-sample.csv"',
      },
    });
  }

  if (format === "xlsx") {
    const lines = SAMPLE_CSV.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
    const rows = lines.map((l) => l.split(","));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Products");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="solarweb-product-import-sample.xlsx"',
      },
    });
  }

  return NextResponse.json(
    { error: "Use format=csv or format=xlsx" },
    { status: 400 }
  );
}
