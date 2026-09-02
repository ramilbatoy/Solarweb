"use client";

import { useState } from "react";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { batterySizing } from "@/lib/solar/sizing";
import { CALCULATOR_DEFAULTS } from "@/config/constants";
import { CATALOG_FALLBACK } from "@/lib/catalog/fallback";
import { formatCurrency } from "@/utils/format";

export default function BatteryCalculatorPage() {
  const [dailyKwh, setDailyKwh] = useState(15);
  const [backupHours, setBackupHours] = useState(8);
  const battery = CATALOG_FALLBACK.batteries[0];

  const sizing = batterySizing({
    dailyConsumptionKwh: dailyKwh,
    backupHours,
    batteryRatedKwh: battery.capacityKwh,
    usableDepthPct: CALCULATOR_DEFAULTS.batteryUsableDod * 100,
  });

  return (
    <div className="container mx-auto px-4 py-16 max-w-lg">
      <h1 className="text-3xl font-bold mb-2">Battery Calculator</h1>
      <p className="text-muted-foreground mb-8">Size your LiFePO4 backup battery</p>
      <GlassCard className="p-6 space-y-6">
        <div className="space-y-2">
          <Label>Daily consumption (kWh)</Label>
          <Input type="number" value={dailyKwh} onChange={(e) => setDailyKwh(Number(e.target.value))} />
        </div>
        <div className="space-y-2">
          <Label>Backup hours needed</Label>
          <Input type="number" value={backupHours} onChange={(e) => setBackupHours(Number(e.target.value))} />
        </div>
        <div className="rounded-lg bg-solar/10 p-4 space-y-2">
          <p className="text-2xl font-bold text-solar">{sizing.units}× {battery.brand} {battery.model}</p>
          <p className="text-sm">{sizing.totalRatedKwh.toFixed(1)} kWh rated · {sizing.usableKwh.toFixed(1)} kWh usable</p>
          <p className="text-sm text-muted-foreground">Est. cost: {formatCurrency(battery.pricePhp * sizing.units)}</p>
        </div>
      </GlassCard>
    </div>
  );
}
