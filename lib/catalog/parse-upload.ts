import * as XLSX from "xlsx";
import { PDFParse } from "pdf-parse";
import {
  parseCsvRows,
  parsePdfPriceListText,
  type ImportRow,
} from "@/lib/catalog/import";

export async function parseUploadBuffer(
  buffer: Buffer,
  filename: string
): Promise<ImportRow[]> {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";

  if (ext === "csv") {
    return parseCsvRows(buffer.toString("utf-8"));
  }

  if (ext === "xlsx" || ext === "xls") {
    return parseExcelBuffer(buffer);
  }

  if (ext === "pdf") {
    const parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    await parser.destroy();
    return parsePdfPriceListText(result.text);
  }

  throw new Error(`Unsupported file type: .${ext}`);
}

function parseExcelBuffer(buffer: Buffer): ImportRow[] {
  const wb = XLSX.read(buffer, { type: "buffer" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const csv = XLSX.utils.sheet_to_csv(sheet);
  return parseCsvRows(csv);
}
