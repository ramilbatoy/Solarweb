import type { AIRecommendation, CalculatorInputs, InverterRef } from "@/types";

interface RecommendationContext {
  inputs: CalculatorInputs;
  systemKw: number;
  totalCost: number;
  batteryCost: number;
  inverter: InverterRef;
  monthlyBill: number;
  backupHours: number;
  budgetExceeded?: boolean;
  offsetPctOfBill?: number;
  inverterOversized?: boolean;
}

export function generateRecommendations(ctx: RecommendationContext): AIRecommendation[] {
  const recs: AIRecommendation[] = [];
  const loadFactor = ctx.systemKw / ctx.inverter.powerKw;

  if (ctx.inverterOversized) {
    const stacks = Math.max(2, Math.ceil(ctx.systemKw / ctx.inverter.powerKw));
    recs.push({
      id: "stack-inverters",
      title: `Array exceeds a single inverter — stack ${stacks} units`,
      reason: `Your ${ctx.systemKw.toFixed(1)}kW array is larger than the biggest single inverter (${ctx.inverter.powerKw}kW). Parallel/stacked inverters are needed to handle the full array.`,
      impact: "Ensures the inverter can process your full solar generation.",
      learnMoreSlug: "what-is-hybrid-inverter",
      priority: "high",
    });
  }

  if (loadFactor > 0.85) {
    recs.push({
      id: "larger-inverter",
      title: "Consider a larger inverter",
      reason: "Your system size is approaching the inverter's rated capacity. AC units and motors create surge loads 1.5–3× their rated power.",
      impact: "Prevents nuisance tripping and extends inverter lifespan.",
      learnMoreSlug: "what-is-hybrid-inverter",
      priority: "high",
    });
  }

  if (ctx.batteryCost > ctx.totalCost * 0.3 && ctx.inputs.systemType !== "OFF_GRID") {
    recs.push({
      id: "smaller-battery",
      title: "Smaller battery + net metering may improve ROI",
      reason: "Battery storage represents a large share of your system cost. Net metering can offset nighttime usage at lower cost.",
      impact: `Could reduce payback by ${Math.round(ctx.batteryCost / (ctx.monthlyBill * 12) * 10) / 10} years.`,
      learnMoreSlug: "net-metering-philippines",
      priority: "medium",
    });
  }

  if (ctx.budgetExceeded || (ctx.inputs.budgetMax && ctx.totalCost >= ctx.inputs.budgetMax)) {
    recs.push({
      id: "phased-install",
      title: "Phase 1: panels now, battery later",
      reason: "Your ideal system exceeds your budget. Start with grid-tied panels and add battery storage when budget allows.",
      impact: "Get immediate savings while planning future expansion.",
      learnMoreSlug: "expandable-solar-setup",
      priority: "high",
    });
  }

  if (ctx.monthlyBill > 10000) {
    recs.push({
      id: "ev-ready",
      title: "EV-ready: size inverter for future load",
      reason: "Higher electricity bills often correlate with garage parking. A 7kW EV charger needs headroom on your inverter.",
      impact: "Avoid costly inverter upgrade when you buy an EV.",
      learnMoreSlug: "ev-ready-solar",
      priority: "low",
    });
  }

  if (ctx.inputs.systemType === "HYBRID" || ctx.backupHours >= 8) {
    recs.push({
      id: "outage-ready",
      title: "Power outage readiness configured",
      reason: `Your ${ctx.backupHours}h battery backup covers typical Philippine brownout durations.`,
      impact: "Essential loads stay powered during grid outages.",
      learnMoreSlug: "battery-backup-philippines",
      priority: "medium",
    });
  }

  const acCount = ctx.inputs.appliances?.filter((a) =>
    a.name.toLowerCase().includes("aircon") || a.name.toLowerCase().includes("ac")
  ).length ?? 0;

  if (acCount >= 2) {
    recs.push({
      id: "ac-surge",
      title: "Verify inverter surge capacity for multiple AC units",
      reason: "Running 2+ air conditioners simultaneously requires careful inverter sizing for compressor startup surges.",
      impact: "Ensures reliable operation during peak cooling hours.",
      learnMoreSlug: "aircon-solar-compatibility",
      priority: "high",
    });
  }

  if (ctx.inputs.systemType === "GRID_TIE" && ctx.inputs.batteryPreference !== "none") {
    recs.push({
      id: "grid-tie-battery",
      title: "Grid-tie may not need a battery",
      reason: "With net metering, excess daytime solar earns bill credits. A battery adds cost unless you need brownout backup.",
      impact: "Removing battery can improve payback while keeping most savings.",
      learnMoreSlug: "net-metering-philippines",
      priority: "medium",
    });
  }

  if (ctx.offsetPctOfBill !== undefined && ctx.offsetPctOfBill < 0.5) {
    recs.push({
      id: "undersized-offset",
      title: "System offsets less than 50% of your bill",
      reason: "Production is limited by roof budget or consumption. Consider a larger array or reducing nighttime loads.",
      impact: `Currently offsetting ~${Math.round((ctx.offsetPctOfBill ?? 0) * 100)}% of your bill.`,
      learnMoreSlug: "system-losses-explained",
      priority: "medium",
    });
  }

  return recs;
}
