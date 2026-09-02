"use client";

import type { EstimateResult } from "@/types";
import { formatCurrency } from "@/utils/format";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
} from "recharts";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface ChartsInnerProps {
  result: EstimateResult;
}

export function ChartsInner({ result }: ChartsInnerProps) {
  const monthlySavings = result.production.monthlyKwh.map((kwh, i) => {
    const monthFactor = kwh / (result.production.annualKwh / 12);
    return {
      month: MONTHS[i],
      savings: Math.round((result.savings.monthly * monthFactor)),
      production: Math.round(kwh),
    };
  });

  const productionData = result.production.monthlyKwh.map((kwh, i) => ({
    month: MONTHS[i],
    production: Math.round(kwh),
    consumption: Math.round(result.monthlyKwh),
  }));

  const savingsData = result.financial.cashflows.slice(0, 12).map((row) => ({
    year: `Y${row.year}`,
    savings: Math.round(row.revenue),
    net: Math.round(row.net),
  }));

  const roiData = result.financial.cashflows.map((row) => ({
    year: row.year,
    cumulative: Math.round(row.cumulativeNet + result.financial.totalCost),
    investment: result.financial.totalCost,
  }));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <ChartCard title="Monthly Production vs Consumption">
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={productionData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
            <XAxis dataKey="month" className="text-xs" />
            <YAxis className="text-xs" />
            <Tooltip />
            <Bar dataKey="production" fill="hsl(38, 92%, 50%)" name="Solar Production" radius={4} />
            <Bar dataKey="consumption" fill="hsl(215, 20%, 65%)" name="Consumption" radius={4} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Monthly Savings (Year 1)">
        <ResponsiveContainer width="100%" height={250}>
          <AreaChart data={monthlySavings}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
            <XAxis dataKey="month" className="text-xs" />
            <YAxis className="text-xs" tickFormatter={(v) => `₱${(v / 1000).toFixed(0)}k`} />
            <Tooltip formatter={(v: number) => formatCurrency(v)} />
            <Area
              type="monotone"
              dataKey="savings"
              stroke="hsl(142, 76%, 36%)"
              fill="hsl(142, 76%, 36%)"
              fillOpacity={0.2}
              name="Monthly Savings"
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Cash Flow (First 12 Years)">
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={savingsData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
            <XAxis dataKey="year" className="text-xs" />
            <YAxis className="text-xs" tickFormatter={(v) => `₱${(v / 1000).toFixed(0)}k`} />
            <Tooltip formatter={(v: number) => formatCurrency(v)} />
            <Bar dataKey="net" fill="hsl(142, 76%, 36%)" name="Net Savings" radius={4} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="ROI Timeline">
        <ResponsiveContainer width="100%" height={250}>
          <LineChart data={roiData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
            <XAxis dataKey="year" className="text-xs" />
            <YAxis className="text-xs" tickFormatter={(v) => `₱${(v / 1000000).toFixed(1)}M`} />
            <Tooltip formatter={(v: number) => formatCurrency(v)} />
            <Line
              type="monotone"
              dataKey="cumulative"
              stroke="hsl(38, 92%, 50%)"
              strokeWidth={2}
              name="Cumulative Savings"
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border p-4">
      <h3 className="text-sm font-semibold mb-4">{title}</h3>
      {children}
    </div>
  );
}
