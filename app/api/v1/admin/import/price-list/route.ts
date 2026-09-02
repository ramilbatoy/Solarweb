import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/require-admin";
import { seedPriceListCatalog } from "@/lib/catalog/import";

/** One-click import of the curated extract from db/1.pdf (SRP prices). */
export async function POST() {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;

  try {
    const result = await seedPriceListCatalog(prisma);
    return NextResponse.json({
      ...result,
      message: `Price list seeded: ${result.created} created, ${result.updated} updated`,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Seed failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
