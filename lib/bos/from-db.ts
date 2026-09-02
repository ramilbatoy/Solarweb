import type { BosAccessoryRef, BosProductSource } from "@/types/bos";
import { pickActivePrice, type PricingMode } from "@/lib/pricing/active-price";

export function toBosAccessory(
  row: {
    id: string;
    name: string;
    sku: string;
    uom: string;
    sellingPrice: unknown;
    supplierPrice?: unknown;
    kitType?: string | null;
    cableType?: string | null;
    sizeGauge?: string | null;
  },
  source: BosProductSource,
  mode: PricingMode
): BosAccessoryRef {
  const selling = Number(row.sellingPrice);
  const supplier = Number(row.supplierPrice ?? 0);
  return {
    id: row.id,
    source,
    name: row.name,
    sku: row.sku,
    uom: row.uom,
    sellingPrice: pickActivePrice(selling, supplier, mode),
    kitType: row.kitType,
    cableType: row.cableType,
    sizeGauge: row.sizeGauge,
  };
}
