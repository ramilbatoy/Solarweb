import { CalculatorWizard } from "@/features/calculator/components/CalculatorWizard";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";

export const metadata = {
  title: "Solar Calculator",
  description: "7-step solar system calculator for Philippine homes",
};

export default function CalculatorPage() {
  return (
    <div className="min-h-screen bg-mesh-gradient">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <BrandLogo heightClass="h-10 sm:h-12" />
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>
        </div>
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight">Solar System Calculator</h1>
          <p className="text-muted-foreground mt-2">
            Answer 7 questions to get your complete solar proposal
          </p>
        </div>
        <CalculatorWizard />
      </div>
    </div>
  );
}
