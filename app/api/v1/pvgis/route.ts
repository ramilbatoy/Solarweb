import { NextResponse } from "next/server";
import { fetchPVGISProduction } from "@/lib/pvgis/client";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { lat, lon, peakPowerKw, tiltDeg, azimuthDeg } = body;

    if (!lat || !lon || !peakPowerKw) {
      return NextResponse.json({ error: "lat, lon, peakPowerKw required" }, { status: 400 });
    }

    const result = await fetchPVGISProduction({
      lat,
      lon,
      peakPowerKw,
      tiltDeg,
      azimuthDeg,
    });

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "PVGIS error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
