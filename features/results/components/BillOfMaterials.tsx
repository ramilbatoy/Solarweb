import type { EstimateResult } from "@/types";
import { summarizeProposalCosts } from "@/lib/pdf/proposal-meta";
import { formatCurrency } from "@/utils/format";

interface BillOfMaterialsProps {
  result: EstimateResult;
}

export function BillOfMaterials({ result }: BillOfMaterialsProps) {
  const costs = summarizeProposalCosts(result);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Bill of Materials</h2>
        <p className="text-xs text-muted-foreground">Unit = catalog SRP · Total = estimate</p>
      </div>
      <div className="overflow-hidden rounded-lg border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-4 py-2 font-medium">Item</th>
              <th className="px-4 py-2 font-medium text-right">Qty</th>
              <th className="px-4 py-2 font-medium text-right">Unit (SRP)</th>
              <th className="px-4 py-2 font-medium text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {costs.lines.map((line) => (
              <tr key={line.id} className="border-b last:border-0">
                <td className="px-4 py-3 align-top">
                  <p className="font-medium">{line.title}</p>
                  <p className="text-foreground">{line.product}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{line.specs}</p>
                  {line.quotedLineTotal !== line.catalogLineTotal && (
                    <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
                      List {formatCurrency(line.catalogLineTotal)}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-right align-top tabular-nums">{line.quantity}</td>
                <td className="px-4 py-3 text-right align-top tabular-nums">
                  {formatCurrency(line.unitPrice)}
                </td>
                <td className="px-4 py-3 text-right align-top font-medium tabular-nums">
                  {formatCurrency(line.quotedLineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="text-sm">
            <tr className="border-t bg-muted/20">
              <td colSpan={3} className="px-4 py-2 text-right text-muted-foreground">
                Hardware subtotal (estimate)
              </td>
              <td className="px-4 py-2 text-right font-semibold tabular-nums">
                {formatCurrency(costs.quotedHardwareSubtotal)}
              </td>
            </tr>
            {costs.isBudgetAdjusted && (
              <tr>
                <td colSpan={3} className="px-4 py-1 text-right text-xs text-muted-foreground">
                  Catalog SRP subtotal (reference)
                </td>
                <td className="px-4 py-1 text-right text-xs text-muted-foreground tabular-nums">
                  {formatCurrency(costs.catalogHardwareSubtotal)}
                </td>
              </tr>
            )}
            <tr>
              <td colSpan={3} className="px-4 py-2 text-right text-muted-foreground">
                Installation, BOS &amp; labor
              </td>
              <td className="px-4 py-2 text-right font-medium tabular-nums">
                {formatCurrency(costs.installationSubtotal)}
              </td>
            </tr>
            <tr className="bg-muted/30">
              <td colSpan={3} className="px-4 py-2 text-right font-medium">
                Total installed cost
              </td>
              <td className="px-4 py-2 text-right font-bold tabular-nums text-solar">
                {formatCurrency(costs.totalInstalled)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
