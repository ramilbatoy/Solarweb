import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/require-admin";
import { serializeAccessory } from "@/lib/admin/serialize-product";
import { catalogSku } from "@/lib/catalog/normalize";
import type { Prisma } from "@prisma/client";

const schema = z.object({
  name: z.string().min(1),
  brand: z.string().optional(),
  description: z.string().optional(),
  uom: z.string().default("pcs"),
  cableType: z.string().optional(),
  sizeGauge: z.string().optional(),
  length: z.string().optional(),
  specs: z.record(z.unknown()).optional(),
  specsJson: z.string().optional(),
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
    const { specsJson, specs, ...rest } = body;
    let nextSpecs = specs ?? {};
    if (!specs && specsJson) {
      const parsed = JSON.parse(specsJson) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return NextResponse.json({ error: "specsJson must be a JSON object" }, { status: 400 });
      }
      nextSpecs = parsed as Record<string, unknown>;
    }
    const row = await prisma.cable.create({
      data: {
        ...rest,
        description: body.description ?? body.name,
        specs: nextSpecs as Prisma.InputJsonValue,
        sku: catalogSku(["cable", body.name, body.uom, body.supplier]),
      },
    });
    return NextResponse.json(serializeAccessory(row), { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Create failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
