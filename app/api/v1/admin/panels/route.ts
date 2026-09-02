import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/require-admin";
import { serializeCatalogItem } from "@/lib/admin/serialize-product";
import { priceFields, pricedCreate } from "@/lib/admin/price-fields";

const panelSchema = z.object({
  brand: z.string().min(1),
  model: z.string().min(1),
  wattage: z.number().int().positive(),
  efficiency: z.number().min(0).max(100).default(22.5),
  ...priceFields,
  tier: z.string().default("tier1"),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;

  const panels = await prisma.panel.findMany({ orderBy: { brand: "asc" } });
  return NextResponse.json(panels.map(serializeCatalogItem));
}

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;

  try {
    const body = panelSchema.parse(await request.json());
    const prices = pricedCreate(body);
    const panel = await prisma.panel.create({
      data: {
        brand: body.brand,
        model: body.model,
        wattage: body.wattage,
        efficiency: body.efficiency,
        tier: body.tier,
        isActive: body.isActive,
        ...prices,
      },
    });
    return NextResponse.json(serializeCatalogItem(panel), { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Create failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
