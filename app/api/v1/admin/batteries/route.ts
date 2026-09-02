import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/require-admin";
import { serializeCatalogItem } from "@/lib/admin/serialize-product";
import { priceFields, pricedCreate } from "@/lib/admin/price-fields";

const batterySchema = z.object({
  brand: z.string().min(1),
  model: z.string().min(1),
  capacityKwh: z.number().positive(),
  chemistry: z.string().default("LiFePO4"),
  voltage: z.number().int().positive(),
  usableDod: z.number().min(0.1).max(1).default(0.85),
  ...priceFields,
  isActive: z.boolean().default(true),
});

export async function GET() {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;

  const batteries = await prisma.battery.findMany({ orderBy: { capacityKwh: "asc" } });
  return NextResponse.json(batteries.map(serializeCatalogItem));
}

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;

  try {
    const body = batterySchema.parse(await request.json());
    const battery = await prisma.battery.create({
      data: {
        brand: body.brand,
        model: body.model,
        capacityKwh: body.capacityKwh,
        chemistry: body.chemistry,
        voltage: body.voltage,
        usableDod: body.usableDod,
        isActive: body.isActive,
        ...pricedCreate(body),
      },
    });
    return NextResponse.json(serializeCatalogItem(battery), { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Create failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
