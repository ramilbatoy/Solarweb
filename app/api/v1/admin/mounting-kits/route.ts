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
  kitType: z.string().optional(),
  specs: z.record(z.unknown()).optional(),
  specsJson: z.string().optional(),
  sellingPrice: z.number().positive(),
  supplierPrice: z.number().min(0).default(0),
  supplier: z.string().optional(),
  isActive: z.boolean().default(true),
});

function specsFromBody(body: { specs?: Record<string, unknown>; specsJson?: string }) {
  if (body.specs) return body.specs;
  if (!body.specsJson) return undefined;
  try {
    const parsed = JSON.parse(body.specsJson) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    throw new Error("specsJson must be valid JSON");
  }
}

export async function GET() {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;
  const rows = await prisma.mountingKit.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json(rows.map(serializeAccessory));
}

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;
  try {
    const body = schema.parse(await request.json());
    const { specsJson, specs, ...rest } = body;
    void specsJson;
    void specs;
    const row = await prisma.mountingKit.create({
      data: {
        ...rest,
        description: body.description ?? body.name,
        specs: (specsFromBody(body) ?? {}) as Prisma.InputJsonValue,
        sku: catalogSku(["mounting", body.name, body.uom, body.supplier]),
      },
    });
    return NextResponse.json(serializeAccessory(row), { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Create failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
