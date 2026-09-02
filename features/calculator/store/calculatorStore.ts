import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CalculatorFormValues } from "@/features/calculator/schemas/calculatorSchema";
import type { EstimateResult } from "@/types";

interface CalculatorState {
  step: number;
  formData: Partial<CalculatorFormValues>;
  result: EstimateResult | null;
  isCalculating: boolean;
  setStep: (step: number) => void;
  nextStep: () => void;
  prevStep: () => void;
  updateFormData: (data: Partial<CalculatorFormValues>) => void;
  setResult: (result: EstimateResult | null) => void;
  setIsCalculating: (v: boolean) => void;
  reset: () => void;
}

const defaultFormData: Partial<CalculatorFormValues> = {
  inputMode: "bill",
  monthlyBill: 5500,
  utilityId: "MERALCO",
  roofType: "METAL",
  regionId: "Metro Manila",
  systemType: "HYBRID",
  batteryPreference: "backup_8h",
  netMetering: false,
};

export const useCalculatorStore = create<CalculatorState>()(
  persist(
    (set) => ({
      step: 1,
      formData: defaultFormData,
      result: null,
      isCalculating: false,
      setStep: (step) => set({ step }),
      nextStep: () => set((s) => ({ step: Math.min(s.step + 1, 7) })),
      prevStep: () => set((s) => ({ step: Math.max(s.step - 1, 1) })),
      updateFormData: (data) =>
        set((s) => ({ formData: { ...s.formData, ...data } })),
      setResult: (result) => set({ result }),
      setIsCalculating: (isCalculating) => set({ isCalculating }),
      reset: () =>
        set({ step: 1, formData: defaultFormData, result: null, isCalculating: false }),
    }),
    { name: "solarweb-calculator-v2" }
  )
);
