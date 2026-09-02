"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useCalculatorStore } from "@/features/calculator/store/calculatorStore";
import { wizardSteps } from "@/features/calculator/schemas/calculatorSchema";
import { WizardProgress } from "./WizardProgress";
import { StepBillOrKwh } from "./steps/StepBillOrKwh";
import { StepUtility } from "./steps/StepUtility";
import { StepRoofType } from "./steps/StepRoofType";
import { StepLocation } from "./steps/StepLocation";
import { StepPowerAvailability } from "./steps/StepPowerAvailability";
import { StepBatteryPreference } from "./steps/StepBatteryPreference";
import { StepBudget } from "./steps/StepBudget";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { Button } from "@/components/ui/button";
import { RotateCcw } from "lucide-react";

const stepComponents = [
  StepBillOrKwh,
  StepUtility,
  StepRoofType,
  StepLocation,
  StepPowerAvailability,
  StepBatteryPreference,
  StepBudget,
];

export function CalculatorWizard() {
  const step = useCalculatorStore((s) => s.step);
  const reset = useCalculatorStore((s) => s.reset);
  const reducedMotion = useReducedMotion();
  const StepComponent = stepComponents[step - 1];

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <WizardProgress currentStep={step} steps={wizardSteps} />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 mt-1"
          onClick={reset}
          aria-label="Reset calculator and start from step 1"
        >
          <RotateCcw className="h-4 w-4" /> Reset
        </Button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={reducedMotion ? false : { opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reducedMotion ? undefined : { opacity: 0, x: -20 }}
          transition={{ duration: 0.25 }}
        >
          <StepComponent />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
