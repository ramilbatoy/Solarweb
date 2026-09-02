import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/require-admin";
import { serializeCatalogItem } from "@/lib/admin/serialize-product";
import { priceFields, pricedUpdate } from "@/lib/admin/price-fields";

const batteryUpdateSchema = z.object({
  brand: z.string().min(1).optional(),
  model: z.string().min(1).optional(),
  capacityKwh: z.number().positive().optional(),
  chemistry: z.string().optional(),
  voltage: z.number().int().positive().optional(),
  usableDod: z.number().min(0.1).max(1).optional(),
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
    const body = batteryUpdateSchema.parse(await request.json());
    const battery = await prisma.battery.update({
      where: { id },
      data: {
        brand: body.brand,
        model: body.model,
        capacityKwh: body.capacityKwh,
        chemistry: body.chemistry,
        voltage: body.voltage,
        usableDod: body.usableDod,
        isActive: body.isActive,
        ...pricedUpdate(body),
      },
    });
    return NextResponse.json(serializeCatalogItem(battery));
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
    await prisma.battery.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Delete failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
