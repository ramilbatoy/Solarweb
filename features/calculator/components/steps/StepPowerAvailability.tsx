"use client";

import { useCalculatorStore } from "@/features/calculator/store/calculatorStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { SystemType } from "@/types";

const options: { value: SystemType; label: string; desc: string }[] = [
  { value: "GRID_TIE", label: "Grid-Tie (On-Grid)", desc: "Lowest hardware cost — no battery. Optional net metering." },
  { value: "HYBRID", label: "Hybrid", desc: "Grid + battery backup for brownouts" },
  { value: "OFF_GRID", label: "Off-Grid", desc: "Fully independent — remote or unreliable grid" },
];

export function StepPowerAvailability() {
  const { formData, updateFormData, nextStep, prevStep } = useCalculatorStore();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Power availability</CardTitle>
        <CardDescription>How do you want your solar system connected?</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-3">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() =>
                updateFormData({
                  systemType: opt.value,
                  ...(opt.value === "OFF_GRID" ? { netMetering: false } : {}),
                })
              }
              className={cn(
                "rounded-lg border p-4 text-left transition-all hover:border-solar/50",
                formData.systemType === opt.value && "border-solar bg-solar/5 ring-1 ring-solar"
              )}
            >
              <p className="font-medium">{opt.label}</p>
              <p className="text-sm text-muted-foreground">{opt.desc}</p>
            </button>
          ))}
        </div>

        {formData.systemType && formData.systemType !== "OFF_GRID" && (
          <div className="space-y-2 rounded-lg border p-4">
            <p className="font-medium text-sm">Net metering</p>
            <p className="text-sm text-muted-foreground">
              Off by default. Turn on only if you will apply for export credits with your utility.
              Surplus daytime energy is otherwise not counted as savings.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                type="button"
                size="sm"
                variant={formData.netMetering ? "outline" : "solar"}
                onClick={() => updateFormData({ netMetering: false })}
              >
                Off
              </Button>
              <Button
                type="button"
                size="sm"
                variant={formData.netMetering ? "solar" : "outline"}
                onClick={() => updateFormData({ netMetering: true })}
              >
                On
              </Button>
            </div>
          </div>
        )}

        <div className="flex gap-3">
          <Button variant="outline" onClick={prevStep}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <Button variant="solar" className="flex-1" onClick={nextStep} disabled={!formData.systemType}>
            Continue <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
