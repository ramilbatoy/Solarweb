"use client";

import { UTILITY_SEED } from "@/config/utilities";
import { useCalculatorStore } from "@/features/calculator/store/calculatorStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowLeft, ArrowRight } from "lucide-react";

export function StepUtility() {
  const { formData, updateFormData, nextStep, prevStep } = useCalculatorStore();
  const selected = UTILITY_SEED.find((u) => u.shortCode === formData.utilityId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your electric utility</CardTitle>
        <CardDescription>
          Rates vary by distribution utility (DU). We use verified 2026 rates.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label>Distribution Utility</Label>
          <Select
            value={formData.utilityId}
            onValueChange={(v) => updateFormData({ utilityId: v })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select your utility" />
            </SelectTrigger>
            <SelectContent>
              {UTILITY_SEED.map((u) => (
                <SelectItem key={u.shortCode} value={u.shortCode}>
                  {u.name} — ₱{u.ratePerKwh}/kWh
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selected && (
            <p className="text-xs text-muted-foreground">
              Export credit if net metering is on: ₱{selected.exportCredit}/kWh
            </p>
          )}
        </div>

        <div className="flex gap-3">
          <Button variant="outline" onClick={prevStep}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <Button variant="solar" className="flex-1" onClick={nextStep} disabled={!formData.utilityId}>
            Continue <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
