import type { EstimateResult } from "@/types";
import {
  backupHoursEstimate,
  bosLinesByCategory,
  clientNameDisplay,
  consumptionLabel,
  proposalAssumptionsLines,
  proposalBatteryPreferenceLabel,
  proposalInstallationLinesForDisplay,
  proposalSystemTypeLabel,
  summarizeProposalCosts,
  clientProposalSnapshot,
} from "@/lib/pdf/proposal-meta";
import { formatCurrency, formatKw, formatKwh, formatYears } from "@/utils/format";
import { BrandLogo } from "@/components/layout/BrandLogo";

interface ProposalPrintSummaryProps {
  result: EstimateResult;
  isCustomized: boolean;
}

function formatProposalAmount(amount: number): string {
  return formatCurrency(Math.abs(amount));
}

/** Shown only when printing — mirrors the PDF content from the live proposal state. */
export function ProposalPrintSummary({ result, isCustomized }: ProposalPrintSummaryProps) {
  const costs = summarizeProposalCosts(result);
  const displayInstallLines = proposalInstallationLinesForDisplay(
    costs.installationLines,
    result.laborAdjustment ?? 0
  );
  const backupHrs = backupHoursEstimate(result);
  const clientName = clientNameDisplay(result);
  const clientSnapshot = clientProposalSnapshot(result, {
    formatCurrency,
    formatKw,
    formatKwh,
    formatYears,
  });

  return (
    <div className="print-only space-y-5 text-sm border-b pb-6 mb-6 break-inside-avoid">
      <div>
        <BrandLogo href={null} heightClass="h-12" className="mb-3" />
        <h2 className="text-xl font-bold">Solar System Proposal</h2>
        {clientName ? (
          <p className="text-base font-semibold mt-1">Prepared for {clientName}</p>
        ) : null}
        <p className="text-muted-foreground text-xs mt-1">
          {isCustomized || result.tuned ? "Customized configuration" : "Initial estimate"} ·
          Generated {new Date().toLocaleString("en-PH")}
        </p>
      </div>

      {clientSnapshot ? (
        <section className="break-inside-avoid rounded-md border border-orange-200 bg-orange-50 p-3">
          <h3 className="font-semibold uppercase text-xs tracking-wide mb-2 text-orange-900">
            Client proposal snapshot
          </h3>
          <ul className="space-y-1">
            {clientSnapshot.map((row) => (
              <li key={row.label} className="flex justify-between gap-4">
                <span className="text-muted-foreground">{row.label}</span>
                <span className="font-medium text-right">{row.value}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="break-inside-avoid">
        <h3 className="font-semibold uppercase text-xs tracking-wide mb-2">Your requirements</h3>
        <ul className="space-y-1 text-muted-foreground">
          <li>Consumption: {consumptionLabel(result)}</li>
          <li>System type: {proposalSystemTypeLabel(result)}</li>
          <li>Battery: {proposalBatteryPreferenceLabel(result)}</li>
          {result.inputs.budgetMax != null && (
            <li>Budget: {formatCurrency(result.inputs.budgetMax)}</li>
          )}
        </ul>
      </section>

      <section className="break-inside-avoid">
        <h3 className="font-semibold uppercase text-xs tracking-wide mb-2">System summary</h3>
        <ul className="space-y-1">
          <li>
            {formatKw(result.systemSizeKw)} · {result.panelCount} panels · {result.systemVoltage}V
          </li>
          <li>Daily production {formatKwh(result.production.dailyKwh)}</li>
          {backupHrs != null && <li>Est. backup ~{backupHrs}h</li>}
        </ul>
      </section>

      <section className="break-inside-avoid">
        <h3 className="font-semibold uppercase text-xs tracking-wide mb-2">Bill of materials</h3>
        <table className="w-full text-sm border-collapse table-fixed">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="py-1 w-[48%]">Item</th>
              <th className="py-1 text-right w-[10%]">Qty</th>
              <th className="py-1 text-right w-[21%]">SRP</th>
              <th className="py-1 text-right w-[21%]">Total</th>
            </tr>
          </thead>
          <tbody>
            {costs.lines.map((line) => (
              <tr key={line.id} className="border-b align-top">
                <td className="py-1 pr-2 break-words">
                  <div className="font-medium">{line.title}</div>
                  <div className="text-xs">{line.product}</div>
                  <div className="text-xs text-muted-foreground">{line.specs}</div>
                </td>
                <td className="py-1 text-right">{line.quantity}</td>
                <td className="py-1 text-right whitespace-nowrap">{formatCurrency(line.unitPrice)}</td>
                <td className="py-1 text-right whitespace-nowrap font-medium">
                  {formatCurrency(line.quotedLineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="text-right text-sm mt-2 space-y-1">
          <p className="font-medium">
            Hardware subtotal: {formatCurrency(costs.quotedHardwareSubtotal)}
          </p>
          <p>Installation &amp; BOS: {formatCurrency(costs.installationSubtotal)}</p>
          <p className="font-semibold">Total: {formatCurrency(costs.totalInstalled)}</p>
        </div>
      </section>

      <section className="break-inside-avoid">
        <h3 className="font-semibold uppercase text-xs tracking-wide mb-2">
          Mounting / wiring / protection
        </h3>
        {bosLinesByCategory(result).map((group) => (
          <div key={group.category} className="mb-2">
            <p className="text-xs font-medium text-muted-foreground">{group.label}</p>
            <ul className="space-y-0.5 text-sm">
              {group.lines.map((line) => (
                <li key={line.id} className="flex justify-between gap-4">
                  <span>
                    {line.productName} · {line.quantity} {line.uom}
                  </span>
                  <span className="whitespace-nowrap">{formatCurrency(line.lineTotal)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="break-inside-avoid">
        <h3 className="font-semibold uppercase text-xs tracking-wide mb-2">Financial snapshot</h3>
        <ul className="space-y-1 text-sm">
          <li>Total investment: {formatCurrency(result.financial.totalCost)}</li>
          <li>Monthly savings: {formatCurrency(result.savings.monthly)}</li>
          <li>Electric bill (after solar): {formatCurrency(result.savings.billAfter)}</li>
          <li>Payback: {formatYears(result.financial.paybackYears)}</li>
        </ul>
      </section>

      <section className="break-inside-avoid">
        <h3 className="font-semibold uppercase text-xs tracking-wide mb-2">Cost breakdown</h3>
        <div className="space-y-3 text-sm">
          <div>
            <p className="text-xs font-medium uppercase text-muted-foreground mb-1">Hardware</p>
            <ul className="space-y-0.5">
              {costs.hardwareLines.map((item) => (
                <li key={item.label} className="flex justify-between gap-4">
                  <span className="text-muted-foreground">{item.label}</span>
                  <span className="whitespace-nowrap">{formatProposalAmount(item.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-medium uppercase text-muted-foreground mb-1">
              Installation &amp; soft costs
            </p>
            <ul className="space-y-0.5">
              {displayInstallLines.map((item) => (
                <li key={item.label} className="flex justify-between gap-4">
                  <span className="text-muted-foreground">{item.label}</span>
                  <span className="whitespace-nowrap">{formatProposalAmount(item.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="break-inside-avoid">
        <h3 className="font-semibold uppercase text-xs tracking-wide mb-2">Assumptions</h3>
        <ul className="space-y-1 text-xs text-muted-foreground">
          {proposalAssumptionsLines(result).map((line) => (
            <li key={line}>· {line}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
