"use client";

import { useCalculatorStore } from "@/features/calculator/store/calculatorStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowRight } from "lucide-react";

export function StepBillOrKwh() {
  const { formData, updateFormData, nextStep } = useCalculatorStore();

  const handleNext = () => {
    if (
      (formData.inputMode === "bill" && formData.monthlyBill) ||
      (formData.inputMode === "kwh" && formData.monthlyKwh)
    ) {
      nextStep();
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>How much energy do you use?</CardTitle>
        <CardDescription>
          Enter your monthly Meralco bill or kWh consumption from your electric receipt.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="clientName">Client name (optional)</Label>
          <Input
            id="clientName"
            type="text"
            placeholder="e.g. Juan Dela Cruz"
            autoComplete="name"
            maxLength={100}
            value={formData.clientName ?? ""}
            onChange={(e) => {
              const trimmed = e.target.value.trimStart();
              updateFormData({ clientName: trimmed || undefined });
            }}
          />
          <p className="text-xs text-muted-foreground">
            Saved with your proposal so you can identify this estimate later.
          </p>
        </div>

        <Tabs
          value={formData.inputMode ?? "bill"}
          onValueChange={(v) => updateFormData({ inputMode: v as "bill" | "kwh" })}
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="bill">Monthly Bill (₱)</TabsTrigger>
            <TabsTrigger value="kwh">Monthly kWh</TabsTrigger>
          </TabsList>
          <TabsContent value="bill" className="space-y-2 pt-4">
            <Label htmlFor="monthlyBill">Average monthly electric bill</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₱</span>
              <Input
                id="monthlyBill"
                type="number"
                className="pl-8"
                placeholder="5500"
                value={formData.monthlyBill ?? ""}
                onChange={(e) => updateFormData({ monthlyBill: Number(e.target.value) })}
              />
            </div>
          </TabsContent>
          <TabsContent value="kwh" className="space-y-2 pt-4">
            <Label htmlFor="monthlyKwh">Monthly consumption in kWh</Label>
            <Input
              id="monthlyKwh"
              type="number"
              placeholder="400"
              value={formData.monthlyKwh ?? ""}
              onChange={(e) => updateFormData({ monthlyKwh: Number(e.target.value) })}
            />
          </TabsContent>
        </Tabs>

        <Button variant="solar" className="w-full" onClick={handleNext}>
          Continue <ArrowRight className="h-4 w-4" />
        </Button>
      </CardContent>
    </Card>
  );
}
