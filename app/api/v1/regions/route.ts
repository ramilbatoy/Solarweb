import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { REGION_SEED } from "@/config/utilities";

export async function GET() {
  try {
    const regions = await prisma.region.findMany({
      include: { cities: true },
      orderBy: { name: "asc" },
    });

    if (!regions.length) {
      return NextResponse.json(
        REGION_SEED.map((r) => ({
          id: r.name,
          name: r.name,
          psh: r.psh,
          cities: r.cities.map((c) => ({ id: c, name: c, regionId: r.name })),
        }))
      );
    }

    return NextResponse.json(
      regions.map((r) => ({
        id: r.id,
        name: r.name,
        psh: r.psh,
        cities: r.cities.map((c) => ({
          id: c.id,
          name: c.name,
          regionId: r.id,
          lat: c.lat,
          lng: c.lng,
        })),
      }))
    );
  } catch {
    return NextResponse.json(REGION_SEED);
  }
}
