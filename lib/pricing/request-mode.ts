import { auth } from "@/lib/auth";
import {
  resolvePricingMode,
  requestedPricingModeFromRequest,
  type PricingMode,
} from "@/lib/pricing/active-price";

export async function resolveRequestPricingMode(request?: Request): Promise<PricingMode> {
  const session = await auth();
  const requested = request ? requestedPricingModeFromRequest(request) : null;
  return resolvePricingMode(session?.user?.role, requested);
}

export function isAdminRole(role: string | undefined | null): boolean {
  return role === "ADMIN";
}

export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: true as const, session: null };
  }
  return { error: false as const, session };
}
