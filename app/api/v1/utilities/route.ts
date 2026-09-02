import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { UTILITY_SEED } from "@/config/utilities";

export async function GET() {
  try {
    const utilities = await prisma.distributionUtility.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });

    if (!utilities.length) {
      return NextResponse.json(
        UTILITY_SEED.map((u) => ({
          id: u.shortCode,
          name: u.name,
          shortCode: u.shortCode,
          region: u.region,
          ratePerKwh: u.ratePerKwh,
          exportCredit: u.exportCredit,
        }))
      );
    }

    return NextResponse.json(
      utilities.map((u) => ({
        id: u.shortCode,
        name: u.name,
        shortCode: u.shortCode,
        region: u.region,
        ratePerKwh: Number(u.ratePerKwh),
        exportCredit: Number(u.exportCredit),
      }))
    );
  } catch {
    return NextResponse.json(UTILITY_SEED);
  }
}
