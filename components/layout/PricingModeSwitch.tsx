"use client";

import { usePricingMode } from "@/components/providers/pricing-mode-provider";
import { cn } from "@/lib/utils";

export function PricingModeSwitch() {
  const { mode, setMode, isAdmin } = usePricingMode();
  if (!isAdmin) return null;

  return (
    <div className="flex items-center rounded-full border bg-background p-0.5 text-xs">
      <button
        type="button"
        onClick={() => setMode("selling")}
        className={cn(
          "rounded-full px-2.5 py-1 transition-colors",
          mode === "selling" ? "bg-solar text-solar-foreground" : "text-muted-foreground hover:text-foreground"
        )}
      >
        Selling Price
      </button>
      <button
        type="button"
        onClick={() => setMode("supplier")}
        className={cn(
          "rounded-full px-2.5 py-1 transition-colors",
          mode === "supplier" ? "bg-solar text-solar-foreground" : "text-muted-foreground hover:text-foreground"
        )}
      >
        Supplier Price
      </button>
    </div>
  );
}
