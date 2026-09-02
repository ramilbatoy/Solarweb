"use client";

import { useCalculatorStore } from "@/features/calculator/store/calculatorStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { ArrowLeft, ArrowRight } from "lucide-react";

const options = [
  { value: "none" as const, label: "No Battery", desc: "Lowest cost — daytime solar only unless net metering is on" },
  { value: "backup_4h" as const, label: "4-Hour Backup", desc: "Covers short brownouts" },
  { value: "backup_8h" as const, label: "8-Hour Backup", desc: "Typical PH brownout duration" },
  { value: "overnight" as const, label: "Overnight Storage", desc: "12h — maximize self-consumption" },
];

export function StepBatteryPreference() {
  const { formData, updateFormData, nextStep, prevStep } = useCalculatorStore();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Battery preference</CardTitle>
        <CardDescription>
          LiFePO4 batteries provide backup during brownouts. Optional for grid-tie systems.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-3 sm:grid-cols-2">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => updateFormData({ batteryPreference: opt.value })}
              className={cn(
                "rounded-lg border p-4 text-left transition-all hover:border-solar/50",
                formData.batteryPreference === opt.value && "border-solar bg-solar/5 ring-1 ring-solar"
              )}
            >
              <p className="font-medium">{opt.label}</p>
              <p className="text-sm text-muted-foreground">{opt.desc}</p>
            </button>
          ))}
        </div>

        <div className="flex gap-3">
          <Button variant="outline" onClick={prevStep}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <Button
            variant="solar"
            className="flex-1"
            onClick={nextStep}
            disabled={!formData.batteryPreference}
          >
            Continue <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
