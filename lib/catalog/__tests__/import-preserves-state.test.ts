import { describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { importExcelCatalog } from "@/lib/catalog/import-xlsx";
import type { ExcelCatalogRow } from "@/lib/catalog/parse-xlsx";

function row(overrides: Partial<ExcelCatalogRow>): ExcelCatalogRow {
  return {
    kind: "panel",
    description: "Canadian Solar 620W Bifacial",
    uom: "pc",
    supplierPrice: 6000,
    sellingPrice: 7200,
    size: null,
    vendor: "Acme",
    priceDate: "2026-01-01",
    brand: "Canadian Solar",
    model: "620W Bifacial",
    sku: "panel-canadian-620w-bifacial-pc-acme",
    wattage: 620,
    ...overrides,
  };
}

/** Captures the exact payloads the import sends to Prisma. */
function fakePrisma(seed: { panels?: unknown[] } = {}) {
  const updates: Record<string, unknown>[] = [];
  const creates: Record<string, unknown>[] = [];
  const table = (rows: unknown[]) => ({
    findMany: async () => rows,
    update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
      updates.push(data);
      const existing = (rows as { id: string }[]).find((r) => r.id === where.id) ?? { id: where.id };
      return { ...existing, ...data };
    },
    create: async ({ data }: { data: Record<string, unknown> }) => {
      creates.push(data);
      return { id: "new-id", ...data };
    },
  });
  const prisma = {
    panel: table(seed.panels ?? []),
    inverter: table([]),
    battery: table([]),
    mountingKit: table([]),
    cable: table([]),
  } as unknown as PrismaClient;
  return { prisma, updates, creates };
}

describe("importExcelCatalog preserves admin-managed state", () => {
  it("does not reactivate a product an admin retired", async () => {
    const retired = {
      id: "panel-1",
      brand: "Canadian Solar",
      model: "620W Bifacial",
      wattage: 620,
      efficiency: 22.6,
      sku: "panel-canadian-620w-bifacial-pc-acme",
      isActive: false,
      specs: {},
    };
    const { prisma, updates, creates } = fakePrisma({ panels: [retired] });

    const result = await importExcelCatalog(prisma, [row({ sellingPrice: 7500 })]);

    expect(result.panels.updated).toBe(1);
    expect(creates).toHaveLength(0);
    expect(updates).toHaveLength(1);
    expect(updates[0]).not.toHaveProperty("isActive");
    expect(updates[0].pricePhp).toBe(7500);
  });

  it("still activates newly created products", async () => {
    const { prisma, creates } = fakePrisma();

    await importExcelCatalog(prisma, [row({})]);

    expect(creates).toHaveLength(1);
    expect(creates[0].isActive).toBe(true);
  });

  it("keeps supplier and selling price separate on update", async () => {
    const existing = {
      id: "panel-1",
      brand: "Canadian Solar",
      model: "620W Bifacial",
      wattage: 620,
      efficiency: 22.6,
      sku: "panel-canadian-620w-bifacial-pc-acme",
      isActive: true,
      specs: {},
    };
    const { prisma, updates } = fakePrisma({ panels: [existing] });

    await importExcelCatalog(prisma, [row({ supplierPrice: 6250, sellingPrice: 7500 })]);

    expect(updates[0].supplierPrice).toBe(6250);
    expect(updates[0].pricePhp).toBe(7500);
  });
});
