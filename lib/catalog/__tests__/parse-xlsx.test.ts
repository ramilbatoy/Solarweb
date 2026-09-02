import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { parseUpdatedWorkbook, parseUpdatedWorkbookDetailed } from "@/lib/catalog/parse-xlsx";

function workbookBuffer() {
  const wb = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([
    ["SOLAR PANELS", "", "20%"],
    ["DESCRIPTION", "UOM", "SUPPLIER PRICE", "SIZE", "SUPPLIER", "PRICE DATE", "SELLING PRICE"],
    ["Jinko Tiger Neo 550W", "pcs", 5000, 550, "Jinko", "2026-01", 6000],
  ]);
  XLSX.utils.book_append_sheet(wb, sheet, "Price-Solar_Panels");

  const cables = XLSX.utils.aoa_to_sheet([
    ["CABLES", "", "50%"],
    ["DESCRIPTION", "UOM", "SUPPLIER PRICE", "SIZE", "SUPPLIER", "PRICE DATE", "SELLING PRICE"],
    ["PV Cable 6mm2", "roll", 8000, "", "ABC", "2026-01", 12000],
    ["PV Cable 6mm2", "meter", 80, "", "ABC", "2026-01", 120],
  ]);
  XLSX.utils.book_append_sheet(wb, cables, "Price-Cables");

  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}

describe("parseUpdatedWorkbook", () => {
  it("reads row-2 headers and priced data rows", () => {
    const rows = parseUpdatedWorkbook(workbookBuffer());
    const panel = rows.find((r) => r.kind === "panel");
    expect(panel?.wattage).toBe(550);
    expect(panel?.supplierPrice).toBe(5000);
    expect(panel?.sellingPrice).toBe(6000);

    const cables = rows.filter((r) => r.kind === "cable");
    expect(cables).toHaveLength(2);
    expect(new Set(cables.map((c) => c.sku)).size).toBe(2);
  });

  it("keeps the sku independent of price so a reprice updates in place", () => {
    const priced = (supplier: number, selling: number) => {
      const wb = XLSX.utils.book_new();
      const sheet = XLSX.utils.aoa_to_sheet([
        ["MOUNTING KIT", "", "", "", "", "MARK UP", 0.5],
        ["DESCRIPTION", "UOM", "SUPPLIER PRICE", "SIZE", "SUPPLIER", "PRICE DATE", "SELLING PRICE"],
        ["Aluminum Railing 2.4m", "pcs", supplier, "", "Angel Solar", "08.26.26", selling],
      ]);
      XLSX.utils.book_append_sheet(wb, sheet, "Price-Mounting_Kit");
      return parseUpdatedWorkbook(Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" })))[0];
    };

    expect(priced(520, 780).sku).toBe(priced(600, 900).sku);
  });

  it("collapses a repeated row from the same supplier and reports the conflict", () => {
    const wb = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      ["MOUNTING KIT", "", "", "", "", "MARK UP", 0.5],
      ["DESCRIPTION", "UOM", "SUPPLIER PRICE", "SIZE", "SUPPLIER", "PRICE DATE", "SELLING PRICE"],
      ["HDPE 3/4 per meter", "meter", 250, "", "PHLSolar", "08.26.26", 375],
      ["HDPE 3/4 per meter", "meter", 300, "", "PHLSolar", "08.26.26", 450],
    ]);
    XLSX.utils.book_append_sheet(wb, sheet, "Price-Mounting_Kit");
    const { rows, conflicts } = parseUpdatedWorkbookDetailed(
      Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }))
    );

    expect(rows).toHaveLength(1);
    expect(rows[0].sellingPrice).toBe(450);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].droppedSellingPrice).toBe(375);
  });

  it("keeps the same item from two suppliers as two products", () => {
    const wb = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      ["CABLES", "", "", "", "", "MARK UP", 0.5],
      ["DESCRIPTION", "UOM", "SUPPLIER PRICE", "SIZE", "SUPPLIER", "PRICE DATE", "SELLING PRICE"],
      ["AC MCB 32A", "", 250, "", "Angel Solar", "08.26.26", 375],
      ["AC MCB 32A", "", 420, "", "PHLSolar", "08.26.26", 630],
    ]);
    XLSX.utils.book_append_sheet(wb, sheet, "Price-Cables");
    const { rows, conflicts } = parseUpdatedWorkbookDetailed(
      Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }))
    );

    expect(rows).toHaveLength(2);
    expect(conflicts).toHaveLength(0);
  });

  it("derives battery capacity from the row's own voltage", () => {
    const wb = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      ["BATTERIES", "", "", "", "", "MARK UP", 0.2],
      ["DESCRIPTION", "UOM", "SUPPLIER PRICE", "SIZE", "SUPPLIER", "PRICE DATE", "SELLING PRICE"],
      ["LVFU 12.8v100ah", "unit", 11000, "", "Angel Solar", "08.26.26", 13200],
      ["LVFU 51.2v200ah", "unit", 71000, "", "Angel Solar", "08.26.26", 85200],
    ]);
    XLSX.utils.book_append_sheet(wb, sheet, "Price-Batteries");
    const rows = parseUpdatedWorkbook(Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" })));

    expect(rows[0].capacityKwh).toBe(1.28);
    expect(rows[0].voltage).toBe(12);
    expect(rows[1].capacityKwh).toBe(10.24);
    expect(rows[1].voltage).toBe(48);
  });
});
