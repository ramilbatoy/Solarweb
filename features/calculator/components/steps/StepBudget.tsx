"use client";

import { useRouter } from "next/navigation";
import { useCalculatorStore } from "@/features/calculator/store/calculatorStore";
import { runEstimate } from "@/lib/solar/estimate";
import { calculatorInputSchema } from "@/features/calculator/schemas/calculatorSchema";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Loader2, Sparkles } from "lucide-react";
import type { CalculatorInputs } from "@/types";
import type { CalculatorFormValues } from "@/features/calculator/schemas/calculatorSchema";
import { usePricingMode } from "@/components/providers/pricing-mode-provider";

function projectTitle(formData: Partial<CalculatorFormValues>): string {
  const usage =
    formData.inputMode === "bill" && formData.monthlyBill
      ? `₱${formData.monthlyBill}/mo bill`
      : `${formData.monthlyKwh ?? "?"} kWh/mo`;
  const client = formData.clientName?.trim();
  return client ? `${client} — Solar Estimate (${usage})` : `Solar Estimate — ${usage}`;
}

export function StepBudget() {
  const router = useRouter();
  const { mode: pricingMode } = usePricingMode();
  const { formData, updateFormData, prevStep, setResult, setIsCalculating, isCalculating } =
    useCalculatorStore();

  const handleGenerate = async () => {
    setIsCalculating(true);
    try {
      const parsed = calculatorInputSchema.parse(formData);
      const inputs = parsed as CalculatorInputs;

      const res = await fetch("/api/v1/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-pricing-mode": pricingMode },
        credentials: "same-origin",
        body: JSON.stringify(inputs),
      });

      let result;
      if (res.ok) {
        result = await res.json();
      } else {
        result = runEstimate(inputs);
      }

      result = { ...result, estimateOrigin: "calculator" as const };
      setResult(result);

      const saveRes = await fetch("/api/v1/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: projectTitle(formData),
          inputs,
          results: result,
        }),
      });

      if (saveRes.ok) {
        const project = await saveRes.json();
        router.push(`/calculator/results/${project.id}`);
      } else {
        const id = crypto.randomUUID();
        sessionStorage.setItem(`estimate-${id}`, JSON.stringify(result));
        router.push(`/calculator/results/${id}`);
      }
    } catch {
      const inputs = formData as CalculatorInputs;
      const result = { ...runEstimate(inputs), estimateOrigin: "calculator" as const };
      setResult(result);
      const id = crypto.randomUUID();
      sessionStorage.setItem(`estimate-${id}`, JSON.stringify(result));
      router.push(`/calculator/results/${id}`);
    } finally {
      setIsCalculating(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Budget (optional)</CardTitle>
        <CardDescription>
          Set a maximum budget to get phased recommendations if needed.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="budgetMax">Maximum budget (optional)</Label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₱</span>
            <Input
              id="budgetMax"
              type="number"
              className="pl-8"
              placeholder="500000"
              value={formData.budgetMax ?? ""}
              onChange={(e) =>
                updateFormData({
                  budgetMax: e.target.value ? Number(e.target.value) : undefined,
                })
              }
            />
          </div>
        </div>

        <div className="flex gap-3">
          <Button variant="outline" onClick={prevStep} disabled={isCalculating}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <Button
            variant="solar"
            className="flex-1"
            onClick={handleGenerate}
            disabled={isCalculating}
          >
            {isCalculating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" /> Generate Proposal
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
