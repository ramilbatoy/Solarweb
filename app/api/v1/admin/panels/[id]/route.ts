import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/require-admin";
import { serializeCatalogItem } from "@/lib/admin/serialize-product";
import { priceFields, pricedUpdate } from "@/lib/admin/price-fields";

const panelUpdateSchema = z.object({
  brand: z.string().min(1).optional(),
  model: z.string().min(1).optional(),
  wattage: z.number().int().positive().optional(),
  efficiency: z.number().min(0).max(100).optional(),
  ...priceFields,
  tier: z.string().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;

  const { id } = await params;
  try {
    const body = panelUpdateSchema.parse(await request.json());
    const panel = await prisma.panel.update({
      where: { id },
      data: {
        brand: body.brand,
        model: body.model,
        wattage: body.wattage,
        efficiency: body.efficiency,
        tier: body.tier,
        isActive: body.isActive,
        ...pricedUpdate(body),
      },
    });
    return NextResponse.json(serializeCatalogItem(panel));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Update failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;

  const { id } = await params;
  try {
    await prisma.panel.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Delete failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
