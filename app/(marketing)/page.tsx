import Link from "next/link";
import { ArrowRight, Sun, Zap, Shield, TrendingDown, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { AnimatedCounter } from "@/components/marketing/AnimatedCounter";
import { CalculatorPreview } from "@/components/marketing/CalculatorPreview";
import { siteConfig } from "@/config/site";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const stats = [
  { value: 150000, suffix: "+", label: "Estimates Generated" },
  { value: 4.5, suffix: " PSH", label: "Avg Peak Sun Hours" },
  { value: 5, suffix: " yrs", label: "Avg Payback Period" },
  { value: 60, suffix: "%", label: "Avg Bill Reduction" },
];

const features = [
  {
    icon: Sun,
    title: "Smart System Sizing",
    description: "AI-powered recommendations for panels, inverters, and batteries tailored to your bill and location.",
  },
  {
    icon: TrendingDown,
    title: "Accurate Savings",
    description: "DU-specific rates, net metering credits, and 25-year financial projections with IRR and NPV.",
  },
  {
    icon: Shield,
    title: "Philippines-Ready",
    description: "Meralco, VECO, DLPC rates. LiFePO4 batteries. Hybrid inverters. Brownout backup sizing.",
  },
  {
    icon: BookOpen,
    title: "Learn As You Go",
    description: "Every recommendation explained. Why 48V? What is net metering? Tooltips everywhere.",
  },
];

const steps = [
  { step: "1", title: "Enter your bill", desc: "Monthly Meralco bill or kWh usage" },
  { step: "2", title: "Tell us about your home", desc: "Utility, roof, location, power needs" },
  { step: "3", title: "Get your proposal", desc: "Complete system design with savings and ROI" },
];

const faqs = [
  {
    q: "How accurate are the estimates?",
    a: "Estimates use verified 2026 DU rates, regional peak sun hours, and industry-standard performance ratios. Results are planning-grade — a licensed installer should perform site inspection for final design.",
  },
  {
    q: "Do I need a battery?",
    a: "Not necessarily. Grid-tie with net metering works well without a battery. Batteries add value for brownout-prone areas or when you want maximum self-consumption.",
  },
  {
    q: "What utilities are supported?",
    a: "Meralco, VECO, DLPC, MORE Power, NEPC, PENELCO and more. Rates are admin-managed and updated regularly.",
  },
];

export default function HomePage() {
  return (
    <div className="relative">
      <div className="absolute inset-0 bg-mesh-gradient pointer-events-none" />

      {/* Hero */}
      <section className="container mx-auto px-4 py-20 md:py-32 relative">
        <div className="grid gap-12 lg:grid-cols-2 items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-solar/30 bg-solar/10 px-3 py-1 text-xs font-medium text-solar">
              <Zap className="h-3 w-3" /> Philippines Solar Planning Platform
            </div>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-balance">
              Plan your solar system with{" "}
              <span className="text-solar">confidence</span>
            </h1>
            <p className="text-lg text-muted-foreground text-balance">
              {siteConfig.tagline}. Estimate system size, savings, ROI, and get a complete
              component breakdown — free, no sign-up required.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button variant="solar" size="lg" asChild>
                <Link href="/calculator">
                  Start Calculator <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" size="lg" asChild>
                <Link href="/quick-estimate">Quick Estimate</Link>
              </Button>
            </div>
          </div>
          <CalculatorPreview />
        </div>
      </section>

      {/* Stats */}
      <section className="border-y border-border/40 bg-muted/20">
        <div className="container mx-auto px-4 py-12">
          <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label} className="text-center">
                <p className="text-3xl font-bold text-solar">
                  <AnimatedCounter value={stat.value} suffix={stat.suffix} />
                </p>
                <p className="text-sm text-muted-foreground mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="container mx-auto px-4 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold tracking-tight">Everything you need to go solar</h2>
          <p className="text-muted-foreground mt-2">Professional-grade tools, free for homeowners</p>
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <GlassCard key={f.title} className="p-6 space-y-3">
              <div className="rounded-lg bg-solar/10 p-2 w-fit text-solar">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.description}</p>
            </GlassCard>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-muted/20 border-y border-border/40 py-20">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-12">How it works</h2>
          <div className="grid gap-8 md:grid-cols-3 max-w-4xl mx-auto">
            {steps.map((s) => (
              <div key={s.step} className="text-center space-y-3">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-solar text-solar-foreground font-bold text-lg">
                  {s.step}
                </div>
                <h3 className="font-semibold">{s.title}</h3>
                <p className="text-sm text-muted-foreground">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="container mx-auto px-4 py-20 max-w-2xl">
        <h2 className="text-3xl font-bold text-center mb-8">Frequently asked questions</h2>
        <Accordion type="single" collapsible>
          {faqs.map((faq, i) => (
            <AccordionItem key={i} value={`faq-${i}`}>
              <AccordionTrigger>{faq.q}</AccordionTrigger>
              <AccordionContent>{faq.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      {/* CTA */}
      <section className="container mx-auto px-4 pb-20">
        <GlassCard className="p-12 text-center space-y-4">
          <h2 className="text-3xl font-bold">Ready to see your savings?</h2>
          <p className="text-muted-foreground">Get a complete solar proposal in under 2 minutes.</p>
          <Button variant="solar" size="lg" asChild>
            <Link href="/calculator">
              Calculate My Solar Setup <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </GlassCard>
      </section>
    </div>
  );
}
