import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/require-admin";
import { serializeCatalogItem } from "@/lib/admin/serialize-product";
import { priceFields, pricedCreate } from "@/lib/admin/price-fields";

const inverterSchema = z.object({
  brand: z.string().min(1),
  model: z.string().min(1),
  type: z.enum(["hybrid", "grid-tie", "off-grid"]).default("hybrid"),
  powerKw: z.number().positive(),
  voltage: z.number().int().positive(),
  ...priceFields,
  isActive: z.boolean().default(true),
});

export async function GET() {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;

  const inverters = await prisma.inverter.findMany({ orderBy: { powerKw: "asc" } });
  return NextResponse.json(inverters.map(serializeCatalogItem));
}

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;

  try {
    const body = inverterSchema.parse(await request.json());
    const inverter = await prisma.inverter.create({
      data: {
        brand: body.brand,
        model: body.model,
        type: body.type,
        powerKw: body.powerKw,
        voltage: body.voltage,
        isActive: body.isActive,
        ...pricedCreate(body),
      },
    });
    return NextResponse.json(serializeCatalogItem(inverter), { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Create failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
