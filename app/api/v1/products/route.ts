import { NextResponse } from "next/server";
import { loadCatalog } from "@/lib/db/estimate-context";
import { resolveRequestPricingMode } from "@/lib/pricing/request-mode";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const mode = await resolveRequestPricingMode(request);
  const catalog = await loadCatalog(mode);

  if (type === "panel") return NextResponse.json(catalog.panels);
  if (type === "inverter") return NextResponse.json(catalog.inverters);
  if (type === "battery") return NextResponse.json(catalog.batteries);

  return NextResponse.json(catalog);
}
