"use client";

import type { EstimateResult } from "@/types";
import { GlassCard } from "@/components/ui/glass-card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatYears } from "@/utils/format";
import { TrendingUp, Sparkles, Sun, Zap, Wrench } from "lucide-react";

/**
 * Shows that the proposal's lifetime savings exceed the upfront investment,
 * and explains why — so the client understands the long-term value beyond
 * the payback point.
 */
export function LifetimeValueNote({ result }: { result: EstimateResult }) {
  const rows = result.financial.cashflows ?? [];
  if (!rows.length) return null;

  const years = rows.length;
  const totalCost = result.financial.totalCost;
  const grossLifetime = rows.reduce((sum, r) => sum + r.revenue, 0);
  const netLifetime = rows[rows.length - 1]?.cumulativeNet ?? grossLifetime - totalCost;
  const exceedsBy = grossLifetime - totalCost;
  const returnMultiple = totalCost > 0 ? grossLifetime / totalCost : 0;
  const payback = result.financial.paybackYears;
  const freeYears = payback != null ? Math.max(0, years - payback) : null;
  const escalationPct = ((result.constants?.annualRateEscalation ?? 0.04) * 100).toFixed(0);

  // Only surface the note when the lifetime savings actually beat the cost.
  if (exceedsBy <= 0) return null;

  const reasons = [
    {
      icon: Sun,
      title: `~${freeYears != null ? freeYears.toFixed(0) : "20"} years of "free" power`,
      body: `Panels are warrantied for ~25 years but you recover the cost in ${formatYears(payback)}. Everything produced afterwards is essentially free electricity.`,
    },
    {
      icon: TrendingUp,
      title: `Rates rise ~${escalationPct}% / year`,
      body: "As grid electricity gets more expensive each year, the peso value of the power you self-generate keeps growing.",
    },
    ...(result.inputs.netMetering === true
      ? [
          {
            icon: Zap,
            title: "Net-metering export credits",
            body: "Surplus energy you don't use is exported to the grid for bill credits, monetizing production beyond your own consumption.",
          },
        ]
      : []),
    {
      icon: Wrench,
      title: "Minimal upkeep",
      body: "Solar has no moving parts — only light periodic cleaning and a one-time inverter service, so almost all savings are kept.",
    },
  ];

  return (
    <GlassCard className="p-6 space-y-5 border-solar/30">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-solar/10 p-2 text-solar">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">
              This system pays for itself — then keeps earning
            </h2>
            <p className="text-sm text-muted-foreground">
              Over {years} years, estimated savings <strong>exceed the investment</strong>.
            </p>
          </div>
        </div>
        <Badge variant="savings" className="text-sm">
          {returnMultiple.toFixed(1)}× return
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <ValueStat
          label={`${years}-yr total savings`}
          value={formatCurrency(grossLifetime, true)}
          highlight
        />
        <ValueStat label="Upfront investment" value={formatCurrency(totalCost, true)} />
        <ValueStat
          label="Net gain (after payback)"
          value={`+${formatCurrency(netLifetime, true)}`}
          highlight
        />
      </div>

      <div className="rounded-lg border bg-background/40 p-4">
        <p className="text-sm">
          You invest <strong>{formatCurrency(totalCost)}</strong> once. Over{" "}
          {years} years the system is projected to return{" "}
          <strong>{formatCurrency(grossLifetime)}</strong> in avoided and offset
          electricity costs — about{" "}
          <strong className="text-solar">{formatCurrency(exceedsBy)} more</strong>{" "}
          than it costs. Here&apos;s why the savings outgrow the price:
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {reasons.map((r) => (
            <div key={r.title} className="flex gap-3">
              <r.icon className="h-4 w-4 mt-0.5 shrink-0 text-solar" />
              <div>
                <p className="text-sm font-medium">{r.title}</p>
                <p className="text-xs text-muted-foreground">{r.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Projection over {years} years using ~{escalationPct}% annual rate
        escalation and panel degradation. Actual returns vary with usage, weather,
        and future utility rates.
      </p>
    </GlassCard>
  );
}

function ValueStat({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground uppercase tracking-wide">{label}</p>
      <p className={`text-xl font-bold ${highlight ? "text-solar" : ""}`}>{value}</p>
    </div>
  );
}
