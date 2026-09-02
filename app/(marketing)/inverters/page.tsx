"use client";

import { useState } from "react";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { selectInverterSize, resolveSystemVoltage } from "@/lib/solar/sizing";
import { CATALOG_FALLBACK } from "@/lib/catalog/fallback";
import { formatCurrency } from "@/utils/format";

export default function InverterFinderPage() {
  const [systemKw, setSystemKw] = useState(5);
  const [peakLoadKw, setPeakLoadKw] = useState(3);

  const targetKw = selectInverterSize(systemKw, peakLoadKw);
  const voltage = resolveSystemVoltage(systemKw);
  const match =
    CATALOG_FALLBACK.inverters.find((i) => i.powerKw >= targetKw && i.voltage === voltage) ??
    CATALOG_FALLBACK.inverters[0];

  return (
    <div className="container mx-auto px-4 py-16 max-w-lg">
      <h1 className="text-3xl font-bold mb-2">Hybrid Inverter Finder</h1>
      <p className="text-muted-foreground mb-8">Find the right hybrid inverter for your system</p>
      <GlassCard className="p-6 space-y-6">
        <div className="space-y-2">
          <Label>System size (kW)</Label>
          <Input type="number" step="0.1" value={systemKw} onChange={(e) => setSystemKw(Number(e.target.value))} />
        </div>
        <div className="space-y-2">
          <Label>Peak load (kW) — AC surge</Label>
          <Input type="number" step="0.1" value={peakLoadKw} onChange={(e) => setPeakLoadKw(Number(e.target.value))} />
        </div>
        <div className="rounded-lg bg-solar/10 p-4 space-y-2">
          <p className="text-xl font-bold text-solar">{match.brand} {match.model}</p>
          <p className="text-sm">{match.powerKw}kW · {voltage}V hybrid</p>
          <p className="text-sm text-muted-foreground">Est. price: {formatCurrency(match.pricePhp)}</p>
        </div>
      </GlassCard>
    </div>
  );
}
