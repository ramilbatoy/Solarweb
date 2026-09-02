import { Progress } from "@/components/ui/progress";

interface WizardProgressProps {
  currentStep: number;
  steps: readonly { id: number; title: string; description: string }[];
}

export function WizardProgress({ currentStep, steps }: WizardProgressProps) {
  const progress = (currentStep / steps.length) * 100;
  const current = steps[currentStep - 1];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">
          Step {currentStep} of {steps.length}: {current?.title}
        </span>
        <span className="text-muted-foreground">{Math.round(progress)}%</span>
      </div>
      <Progress value={progress} />
      <p className="text-sm text-muted-foreground">{current?.description}</p>
    </div>
  );
}
