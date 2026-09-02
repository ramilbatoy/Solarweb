"use client";

import { REGION_SEED } from "@/config/utilities";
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

export function StepLocation() {
  const { formData, updateFormData, nextStep, prevStep } = useCalculatorStore();
  const region = REGION_SEED.find((r) => r.name === formData.regionId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your location</CardTitle>
        <CardDescription>
          Peak sun hours vary by region — Cebu gets more sun than Metro Manila.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label>Region</Label>
          <Select
            value={formData.regionId}
            onValueChange={(v) => updateFormData({ regionId: v, cityId: undefined })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select region" />
            </SelectTrigger>
            <SelectContent>
              {REGION_SEED.map((r) => (
                <SelectItem key={r.name} value={r.name}>
                  {r.name} — {r.psh} PSH
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {region && (
          <div className="space-y-2">
            <Label>City</Label>
            <Select
              value={formData.cityId}
              onValueChange={(v) => updateFormData({ cityId: v })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select city" />
              </SelectTrigger>
              <SelectContent>
                {region.cities.map((city) => (
                  <SelectItem key={city} value={city}>
                    {city}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="flex gap-3">
          <Button variant="outline" onClick={prevStep}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <Button variant="solar" className="flex-1" onClick={nextStep} disabled={!formData.regionId}>
            Continue <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
