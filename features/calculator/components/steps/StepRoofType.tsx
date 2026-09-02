"use client";

import { useCalculatorStore } from "@/features/calculator/store/calculatorStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { RoofType } from "@/types";

const roofTypes: { value: RoofType; label: string; desc: string }[] = [
  { value: "METAL", label: "Metal / GI Sheet", desc: "Most common in PH — easiest install" },
  { value: "TILE", label: "Tile", desc: "Requires specialized mounting" },
  { value: "FLAT", label: "Flat Concrete", desc: "Ballasted or penetrative mounts" },
  { value: "PITCHED", label: "Pitched Concrete", desc: "Standard railed mounting" },
  { value: "CONCRETE", label: "Concrete Deck", desc: "Commercial-style flat roof" },
];

export function StepRoofType() {
  const { formData, updateFormData, nextStep, prevStep } = useCalculatorStore();

  return (
    <Card>
      <CardHeader>
        <CardTitle>What type of roof do you have?</CardTitle>
        <CardDescription>Roof type affects installation complexity and cost.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-3">
          {roofTypes.map((roof) => (
            <button
              key={roof.value}
              type="button"
              onClick={() => updateFormData({ roofType: roof.value })}
              className={cn(
                "rounded-lg border p-4 text-left transition-all hover:border-solar/50",
                formData.roofType === roof.value && "border-solar bg-solar/5 ring-1 ring-solar"
              )}
            >
              <p className="font-medium">{roof.label}</p>
              <p className="text-sm text-muted-foreground">{roof.desc}</p>
            </button>
          ))}
        </div>

        <div className="flex gap-3">
          <Button variant="outline" onClick={prevStep}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <Button variant="solar" className="flex-1" onClick={nextStep} disabled={!formData.roofType}>
            Continue <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
