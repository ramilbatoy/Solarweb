import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/require-admin";
import { serializeAccessory } from "@/lib/admin/serialize-product";
import type { Prisma } from "@prisma/client";

const schema = z.object({
  name: z.string().min(1).optional(),
  brand: z.string().optional(),
  description: z.string().optional(),
  uom: z.string().optional(),
  cableType: z.string().optional(),
  sizeGauge: z.string().optional(),
  length: z.string().optional(),
  specs: z.record(z.unknown()).optional(),
  specsJson: z.string().optional(),
  sellingPrice: z.number().positive().optional(),
  supplierPrice: z.number().min(0).optional(),
  supplier: z.string().optional(),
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
    const body = schema.parse(await request.json());
    const { specsJson, specs, ...rest } = body;
    let nextSpecs = specs;
    if (!nextSpecs && specsJson) {
      const parsed = JSON.parse(specsJson) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return NextResponse.json({ error: "specsJson must be a JSON object" }, { status: 400 });
      }
      nextSpecs = parsed as Record<string, unknown>;
    }
    const row = await prisma.cable.update({
      where: { id },
      data: { ...rest, ...(nextSpecs ? { specs: nextSpecs as Prisma.InputJsonValue } : {}) },
    });
    return NextResponse.json(serializeAccessory(row));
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
    await prisma.cable.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Delete failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
