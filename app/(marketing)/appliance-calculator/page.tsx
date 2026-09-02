import type { Metadata } from "next";
import { ApplianceCalculator } from "@/features/appliance-calculator/components/ApplianceCalculator";

export const metadata: Metadata = {
  title: "Appliance Calculator",
  description:
    "Build your household electrical load by selecting appliances. Get peak load, daily energy, and a recommended hybrid solar system for Philippine homes.",
};

export default function ApplianceCalculatorPage() {
  return <ApplianceCalculator />;
}
