import Link from "next/link";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { Check } from "lucide-react";

const plans = [
  {
    name: "Free",
    price: "₱0",
    period: "forever",
    description: "For homeowners exploring solar",
    features: [
      "Unlimited calculations",
      "7-step wizard",
      "PDF export",
      "Learning center",
      "Shareable results",
    ],
    cta: "Start Free",
    href: "/calculator",
    highlighted: false,
  },
  {
    name: "Pro",
    price: "₱499",
    period: "/month",
    description: "For installers and solar professionals",
    features: [
      "Everything in Free",
      "Save unlimited projects",
      "Compare setups",
      "Branded PDF reports",
      "Client share links",
      "Priority support",
    ],
    cta: "Coming Soon",
    href: "/login",
    highlighted: true,
  },
];

export default function PricingPage() {
  return (
    <div className="container mx-auto px-4 py-16">
      <div className="text-center mb-12">
        <h1 className="text-3xl font-bold">Simple, transparent pricing</h1>
        <p className="text-muted-foreground mt-2">Free for homeowners. Pro for professionals.</p>
      </div>
      <div className="grid gap-8 md:grid-cols-2 max-w-3xl mx-auto">
        {plans.map((plan) => (
          <GlassCard
            key={plan.name}
            className={`p-8 space-y-6 ${plan.highlighted ? "ring-2 ring-solar" : ""}`}
          >
            <div>
              <h2 className="text-xl font-bold">{plan.name}</h2>
              <p className="text-muted-foreground text-sm">{plan.description}</p>
            </div>
            <div>
              <span className="text-4xl font-bold">{plan.price}</span>
              <span className="text-muted-foreground">{plan.period}</span>
            </div>
            <ul className="space-y-2">
              {plan.features.map((f) => (
                <li key={f} className="flex items-center gap-2 text-sm">
                  <Check className="h-4 w-4 text-savings shrink-0" />
                  {f}
                </li>
              ))}
            </ul>
            <Button variant={plan.highlighted ? "solar" : "outline"} className="w-full" asChild>
              <Link href={plan.href}>{plan.cta}</Link>
            </Button>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
