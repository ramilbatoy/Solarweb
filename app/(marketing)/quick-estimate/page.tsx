"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UTILITY_SEED, REGION_SEED } from "@/config/utilities";
import { runEstimate } from "@/lib/solar/estimate";
import type { CalculatorInputs } from "@/types";
import { Zap } from "lucide-react";

export default function QuickEstimatePage() {
  const router = useRouter();
  const [bill, setBill] = useState(5500);
  const [utilityId, setUtilityId] = useState("MERALCO");
  const [regionId, setRegionId] = useState("Metro Manila");
  const [loading, setLoading] = useState(false);

  const handleEstimate = async () => {
    setLoading(true);
    const inputs: CalculatorInputs = {
      inputMode: "bill",
      monthlyBill: bill,
      utilityId,
      roofType: "METAL",
      regionId,
      systemType: "HYBRID",
      batteryPreference: "backup_8h",
      netMetering: false,
    };

    const result = { ...runEstimate(inputs), estimateOrigin: "quick" as const };
    const id = crypto.randomUUID();
    sessionStorage.setItem(`estimate-${id}`, JSON.stringify(result));
    router.push(`/calculator/results/${id}`);
  };

  return (
    <div className="container mx-auto px-4 py-16 max-w-lg">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold">Quick Estimate</h1>
        <p className="text-muted-foreground mt-2">30-second solar estimate</p>
      </div>

      <GlassCard className="p-6 space-y-6">
        <div className="space-y-2">
          <Label>Monthly electric bill (₱)</Label>
          <Input
            type="number"
            value={bill}
            onChange={(e) => setBill(Number(e.target.value))}
          />
        </div>

        <div className="space-y-2">
          <Label>Utility</Label>
          <Select value={utilityId} onValueChange={setUtilityId}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {UTILITY_SEED.map((u) => (
                <SelectItem key={u.shortCode} value={u.shortCode}>
                  {u.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>Region</Label>
          <Select value={regionId} onValueChange={setRegionId}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {REGION_SEED.map((r) => (
                <SelectItem key={r.name} value={r.name}>
                  {r.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button variant="solar" className="w-full" onClick={handleEstimate} disabled={loading}>
          <Zap className="h-4 w-4" />
          {loading ? "Calculating..." : "Get Instant Estimate"}
        </Button>
      </GlassCard>
    </div>
  );
}
