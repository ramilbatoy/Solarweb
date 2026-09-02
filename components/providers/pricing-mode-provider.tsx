"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import {
  PRICING_MODE_COOKIE,
  type PricingMode,
} from "@/lib/pricing/active-price";

interface PricingContextValue {
  mode: PricingMode;
  setMode: (mode: PricingMode) => void;
  isAdmin: boolean;
}

const PricingContext = createContext<PricingContextValue>({
  mode: "selling",
  setMode: () => {},
  isAdmin: false,
});

function readCookie(): PricingMode {
  if (typeof document === "undefined") return "selling";
  const match = document.cookie.match(/(?:^|;\s*)solarweb-pricing-mode=(selling|supplier)/);
  return match?.[1] === "supplier" ? "supplier" : "selling";
}

export function PricingModeProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "ADMIN";
  const [mode, setModeState] = useState<PricingMode>("selling");

  useEffect(() => {
    const stored = readCookie();
    setModeState(isAdmin ? stored : "selling");
  }, [isAdmin]);

  const setMode = useCallback(
    (next: PricingMode) => {
      const resolved: PricingMode = isAdmin ? next : "selling";
      setModeState(resolved);
      document.cookie = `${PRICING_MODE_COOKIE}=${resolved}; path=/; max-age=31536000; samesite=lax`;
      window.dispatchEvent(new CustomEvent("solarweb-pricing-mode", { detail: resolved }));
    },
    [isAdmin]
  );

  const value = useMemo(() => ({ mode, setMode, isAdmin }), [mode, setMode, isAdmin]);
  return <PricingContext.Provider value={value}>{children}</PricingContext.Provider>;
}

export function usePricingMode() {
  return useContext(PricingContext);
}

export function pricingFetchInit(mode: PricingMode): RequestInit {
  return {
    credentials: "same-origin",
    headers: { "x-pricing-mode": mode },
  };
}
