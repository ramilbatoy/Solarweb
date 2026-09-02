"use client";

import { useState } from "react";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { runEstimate } from "@/lib/solar/estimate";
import { formatCurrency, formatYears } from "@/utils/format";
import type { CalculatorInputs } from "@/types";

export default function ROICalculatorPage() {
  const [bill, setBill] = useState(8000);
  const [systemCost, setSystemCost] = useState(350000);
  const [preview, setPreview] = useState<ReturnType<typeof runEstimate> | null>(null);

  const handleCalc = () => {
    const inputs: CalculatorInputs = {
      inputMode: "bill",
      monthlyBill: bill,
      utilityId: "MERALCO",
      roofType: "METAL",
      regionId: "Metro Manila",
      systemType: "HYBRID",
      batteryPreference: "backup_8h",
    };
    setPreview(runEstimate(inputs));
  };

  return (
    <div className="container mx-auto px-4 py-16 max-w-lg">
      <h1 className="text-3xl font-bold mb-2">ROI Calculator</h1>
      <p className="text-muted-foreground mb-8">Calculate payback and 25-year returns</p>
      <GlassCard className="p-6 space-y-6">
        <div className="space-y-2">
          <Label>Monthly bill (₱)</Label>
          <Input type="number" value={bill} onChange={(e) => setBill(Number(e.target.value))} />
        </div>
        <div className="space-y-2">
          <Label>System cost (₱) — optional override</Label>
          <Input type="number" value={systemCost} onChange={(e) => setSystemCost(Number(e.target.value))} />
        </div>
        <Button variant="solar" className="w-full" onClick={handleCalc}>Calculate ROI</Button>
        {preview && (
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg bg-background/50 p-3">
              <p className="text-xs text-muted-foreground">Payback</p>
              <p className="font-bold text-solar">{formatYears(preview.financial.paybackYears)}</p>
            </div>
            <div className="rounded-lg bg-background/50 p-3">
              <p className="text-xs text-muted-foreground">25yr ROI</p>
              <p className="font-bold">{preview.financial.roi25 ? `${(preview.financial.roi25 * 100).toFixed(0)}%` : "—"}</p>
            </div>
            <div className="rounded-lg bg-background/50 p-3">
              <p className="text-xs text-muted-foreground">Annual Savings</p>
              <p className="font-bold text-savings">{formatCurrency(preview.savings.annual)}</p>
            </div>
            <div className="rounded-lg bg-background/50 p-3">
              <p className="text-xs text-muted-foreground">NPV (discounted)</p>
              <p className="font-bold">{formatCurrency(preview.financial.npvDiscounted, true)}</p>
            </div>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
