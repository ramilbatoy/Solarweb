"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { runEstimate } from "@/lib/solar/estimate";
import { panelCount } from "@/lib/solar/sizing";
import type { CalculatorInputs } from "@/types";

export default function PanelCalculatorPage() {
  const router = useRouter();
  const [dailyKwh, setDailyKwh] = useState(15);
  const [psh, setPsh] = useState(4.5);
  const [wattage, setWattage] = useState(550);

  const count = panelCount({ dailyConsumptionKwh: dailyKwh, panelWattage: wattage, sunHoursPerDay: psh });
  const systemKw = (count * wattage) / 1000;

  const handleFullEstimate = () => {
    const inputs: CalculatorInputs = {
      inputMode: "kwh",
      monthlyKwh: dailyKwh * 30,
      utilityId: "MERALCO",
      roofType: "METAL",
      regionId: "Metro Manila",
      systemType: "HYBRID",
      batteryPreference: "backup_8h",
    };
    const result = runEstimate(inputs);
    const id = crypto.randomUUID();
    sessionStorage.setItem(`estimate-${id}`, JSON.stringify(result));
    router.push(`/calculator/results/${id}`);
  };

  return (
    <div className="container mx-auto px-4 py-16 max-w-lg">
      <h1 className="text-3xl font-bold mb-2">Solar Panel Calculator</h1>
      <p className="text-muted-foreground mb-8">How many panels do you need?</p>
      <GlassCard className="p-6 space-y-6">
        <div className="space-y-2">
          <Label>Daily consumption (kWh)</Label>
          <Input type="number" value={dailyKwh} onChange={(e) => setDailyKwh(Number(e.target.value))} />
        </div>
        <div className="space-y-2">
          <Label>Peak sun hours</Label>
          <Input type="number" step="0.1" value={psh} onChange={(e) => setPsh(Number(e.target.value))} />
        </div>
        <div className="space-y-2">
          <Label>Panel wattage (W)</Label>
          <Input type="number" value={wattage} onChange={(e) => setWattage(Number(e.target.value))} />
        </div>
        <div className="rounded-lg bg-solar/10 p-4 text-center">
          <p className="text-3xl font-bold text-solar">{count} panels</p>
          <p className="text-sm text-muted-foreground">{systemKw.toFixed(1)} kWp system</p>
        </div>
        <Button variant="solar" className="w-full" onClick={handleFullEstimate}>
          Get Full Proposal
        </Button>
      </GlassCard>
    </div>
  );
}
