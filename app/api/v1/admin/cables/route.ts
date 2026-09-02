import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/require-admin";
import { serializeAccessory } from "@/lib/admin/serialize-product";
import { catalogSku } from "@/lib/catalog/normalize";

const schema = z.object({
  name: z.string().min(1),
  brand: z.string().optional(),
  description: z.string().optional(),
  uom: z.string().default("pcs"),
  cableType: z.string().optional(),
  sizeGauge: z.string().optional(),
  length: z.string().optional(),
  sellingPrice: z.number().positive(),
  supplierPrice: z.number().min(0).default(0),
  supplier: z.string().optional(),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;
  const rows = await prisma.cable.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json(rows.map(serializeAccessory));
}

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;
  try {
    const body = schema.parse(await request.json());
    const row = await prisma.cable.create({
      data: {
        ...body,
        description: body.description ?? body.name,
        sku: catalogSku(["cable", body.name, body.uom, body.supplier]),
      },
    });
    return NextResponse.json(serializeAccessory(row), { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Create failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
