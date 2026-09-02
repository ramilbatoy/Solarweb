export const PRICING_MODE_COOKIE = "solarweb-pricing-mode";
export const PRICING_MODE_HEADER = "x-pricing-mode";

export type PricingMode = "selling" | "supplier";

export function isPricingMode(value: unknown): value is PricingMode {
  return value === "selling" || value === "supplier";
}

/**
 * Active price source. Supplier mode is allowed only for authenticated admins.
 * Any client-supplied mode from a non-admin is ignored.
 */
export function resolvePricingMode(
  role: string | undefined | null,
  requested?: string | null
): PricingMode {
  if (role === "ADMIN" && requested === "supplier") return "supplier";
  return "selling";
}

export function pickActivePrice(
  sellingPrice: number,
  supplierPrice: number | null | undefined,
  mode: PricingMode
): number {
  const selling = Number(sellingPrice) || 0;
  const supplier = Number(supplierPrice) || 0;
  if (mode === "supplier" && supplier > 0) return supplier;
  return selling;
}

export function requestedPricingModeFromRequest(request: Request): string | null {
  const header = request.headers.get(PRICING_MODE_HEADER);
  if (isPricingMode(header)) return header;
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${PRICING_MODE_COOKIE}=(selling|supplier)`));
  return match?.[1] ?? null;
}

export interface PricedRecord {
  pricePhp: number | { toString(): string };
  supplierPrice?: number | { toString(): string } | null;
}

/** Map a DB product onto the estimate engine's `pricePhp` (active price). */
export function toActivePricePhp(record: PricedRecord, mode: PricingMode): number {
  return pickActivePrice(Number(record.pricePhp), Number(record.supplierPrice ?? 0), mode);
}

export function stripSupplierPrice<T extends Record<string, unknown>>(
  record: T,
  includeSupplier: boolean
): T {
  if (includeSupplier) return record;
  const { supplierPrice: _omit, ...rest } = record as T & { supplierPrice?: unknown };
  return rest as T;
}
