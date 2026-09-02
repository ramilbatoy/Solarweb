import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/require-admin";
import { serializeCatalogItem } from "@/lib/admin/serialize-product";
import { priceFields, pricedUpdate } from "@/lib/admin/price-fields";

const inverterUpdateSchema = z.object({
  brand: z.string().min(1).optional(),
  model: z.string().min(1).optional(),
  type: z.string().optional(),
  powerKw: z.number().positive().optional(),
  voltage: z.number().int().positive().optional(),
  ...priceFields,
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
    const body = inverterUpdateSchema.parse(await request.json());
    const inverter = await prisma.inverter.update({
      where: { id },
      data: {
        brand: body.brand,
        model: body.model,
        type: body.type,
        powerKw: body.powerKw,
        voltage: body.voltage,
        isActive: body.isActive,
        ...pricedUpdate(body),
      },
    });
    return NextResponse.json(serializeCatalogItem(inverter));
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
    await prisma.inverter.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Delete failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
