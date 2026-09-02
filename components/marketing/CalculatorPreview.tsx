"use client";

import { useState } from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { runEstimate } from "@/lib/solar/estimate";
import { formatCurrency, formatKw } from "@/utils/format";
import type { CalculatorInputs } from "@/types";

export function CalculatorPreview() {
  const [bill, setBill] = useState(5500);
  const [preview, setPreview] = useState<ReturnType<typeof runEstimate> | null>(null);

  const handlePreview = () => {
    const inputs: CalculatorInputs = {
      inputMode: "bill",
      monthlyBill: bill,
      utilityId: "MERALCO",
      roofType: "METAL",
      regionId: "Metro Manila",
      systemType: "HYBRID",
      batteryPreference: "backup_8h",
      netMetering: false,
    };
    setPreview(runEstimate(inputs));
  };

  return (
    <GlassCard className="p-6 space-y-4">
      <h3 className="font-semibold">Quick Preview</h3>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">₱</span>
          <Input
            type="number"
            className="pl-7"
            value={bill}
            onChange={(e) => setBill(Number(e.target.value))}
          />
        </div>
        <Button variant="solar" onClick={handlePreview}>Estimate</Button>
      </div>

      {preview ? (
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg bg-background/50 p-3">
            <p className="text-muted-foreground text-xs">System Size</p>
            <p className="font-semibold text-solar">{formatKw(preview.systemSizeKw)}</p>
          </div>
          <div className="rounded-lg bg-background/50 p-3">
            <p className="text-muted-foreground text-xs">Monthly Savings</p>
            <p className="font-semibold text-savings">{formatCurrency(preview.savings.monthly)}</p>
          </div>
          <div className="rounded-lg bg-background/50 p-3">
            <p className="text-muted-foreground text-xs">Panels</p>
            <p className="font-semibold">{preview.panelCount}× 550W</p>
          </div>
          <div className="rounded-lg bg-background/50 p-3">
            <p className="text-muted-foreground text-xs">Payback</p>
            <p className="font-semibold">{preview.financial.paybackYears?.toFixed(1)} yrs</p>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground text-center py-4">
          Enter your bill to see an instant preview
        </p>
      )}

      <Button variant="outline" className="w-full" asChild>
        <Link href="/calculator">Full 7-Step Calculator →</Link>
      </Button>
    </GlassCard>
  );
}
