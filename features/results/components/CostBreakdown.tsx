import type { EstimateResult } from "@/types";
import { summarizeProposalCosts } from "@/lib/pdf/proposal-meta";
import { formatCurrency } from "@/utils/format";
import { Input } from "@/components/ui/input";

interface CostBreakdownProps {
  total: number;
  result: EstimateResult;
  laborAdjustment?: number;
  onLaborAdjustment?: (amount: number) => void;
}

export function CostBreakdown({
  total,
  result,
  laborAdjustment = 0,
  onLaborAdjustment,
}: CostBreakdownProps) {
  const costs = summarizeProposalCosts(result);
  const showAdjustment = !!result.clientView && !!onLaborAdjustment;

  return (
    <div className="rounded-xl border p-6 space-y-4">
      <div>
        <h2 className="text-lg font-semibold mb-4">Cost Breakdown</h2>

        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-2">
          Hardware
        </p>
        <div className="space-y-2 mb-3">
          {costs.hardwareLines.map((item) => (
            <div key={item.label} className="flex justify-between text-sm">
              <span className="text-muted-foreground">{item.label}</span>
              <span className="font-medium">{formatCurrency(item.amount)}</span>
            </div>
          ))}
          <div className="flex justify-between text-sm font-medium border-t pt-2">
            <span>Hardware subtotal</span>
            <span>{formatCurrency(costs.quotedHardwareSubtotal)}</span>
          </div>
        </div>

        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-2">
          Installation &amp; soft costs
        </p>
        <div className="space-y-2">
          {costs.installationLines.map((item) => (
            <div key={item.label} className="space-y-1.5">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{item.label}</span>
                <span
                  className={`font-medium ${item.amount < 0 ? "text-emerald-600 dark:text-emerald-400" : ""}`}
                >
                  {formatCurrency(item.amount)}
                </span>
              </div>
              {showAdjustment && item.category === "labor" && (
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="labor-adjustment" className="text-sm text-muted-foreground">
                    Adjustment
                  </label>
                  <Input
                    id="labor-adjustment"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="off"
                    placeholder="0"
                    className="h-8 w-32 text-right tabular-nums"
                    value={laborAdjustment > 0 ? String(laborAdjustment) : ""}
                    onChange={(event) => {
                      const digits = event.target.value.replace(/\D/g, "");
                      onLaborAdjustment(digits === "" ? 0 : Number(digits));
                    }}
                  />
                </div>
              )}
            </div>
          ))}
          <div className="flex justify-between text-sm font-medium border-t pt-2">
            <span>Installation subtotal</span>
            <span>{formatCurrency(costs.installationSubtotal)}</span>
          </div>
        </div>
      </div>

      <div className="rounded-lg border-2 border-solar/40 bg-solar/5 p-4">
        <div className="flex items-baseline justify-between">
          <div>
            <p className="text-sm font-semibold">Total Investment</p>
            <p className="text-xs text-muted-foreground">
              Hardware + installation &amp; labor
            </p>
          </div>
          <span className="text-2xl font-bold text-solar">{formatCurrency(total)}</span>
        </div>
      </div>
    </div>
  );
}
