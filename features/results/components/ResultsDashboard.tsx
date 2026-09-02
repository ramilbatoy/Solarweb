"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { EstimateResult } from "@/types";
import { useCalculatorStore } from "@/features/calculator/store/calculatorStore";
import { MetricCard } from "@/components/ui/metric-card";
import { EducationalTooltip } from "@/components/ui/educational-tooltip";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatKwh, formatKw, formatYears } from "@/utils/format";
import {
  Sun,
  Battery,
  Zap,
  TrendingDown,
  Clock,
  DollarSign,
  Wallet,
} from "lucide-react";
import { BillOfMaterials } from "./BillOfMaterials";
import { ResultsCharts } from "./ResultsCharts";
import { CostBreakdown } from "./CostBreakdown";
import { AIRecommendationsList } from "./AIRecommendationsList";
import { ApplianceCompatibilityGrid } from "./ApplianceCompatibilityGrid";
import { ResultsActions } from "./ResultsActions";
import { ProposalPrintSummary } from "./ProposalPrintSummary";
import { SystemConfigurator } from "./SystemConfigurator";
import { BosRecommendationPanel } from "./BosRecommendationPanel";
import { LifetimeValueNote } from "./LifetimeValueNote";
import { useProposalConfig } from "@/features/results/hooks/useProposalConfig";
import { applyClientViewMarkup } from "@/lib/solar/client-view";
import { systemTypeLabel, inverterTypeCategory } from "@/lib/solar/inverter-types";
import { proposalSystemTypeLabel } from "@/lib/pdf/proposal-meta";

interface ResultsDashboardProps {
  result: EstimateResult;
  projectId: string;
}

export function ResultsDashboard({ result: baseResult, projectId }: ResultsDashboardProps) {
  const {
    catalog,
    loadingCatalog,
    config,
    activeResult: result,
    isModified,
    setPanelId,
    setPanelCount,
    setInverterId,
    setBatteryId,
    setBatteryCount,
    optimize,
    bestSolution,
    reset,
    compute,
    computing,
    inverterFilter,
    setInverterFilter,
    manualInverterMode,
    enableManualSolution,
    noBatteryMode,
    enableNoBattery,
    clientView,
    enableClientView,
    disableClientView,
    regularResult,
    laborAdjustment,
    setLaborAdjustment,
    setBosInputs,
    updateBosLine,
    replaceBosProduct,
    removeBosLine,
    addBosLine,
    resetBos,
    recalculateBos,
    applyBosSuggestion,
  } = useProposalConfig(baseResult);

  const setStoreResult = useCalculatorStore((s) => s.setResult);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");

  // Any further edit invalidates a previous "Saved" confirmation.
  useEffect(() => {
    setSaveState("idle");
  }, [config]);

  const persistProposal = useCallback(
    async (payload: EstimateResult) => {
      setStoreResult(payload);
      try {
        sessionStorage.setItem(`estimate-${projectId}`, JSON.stringify(payload));
      } catch {
        // sessionStorage may be unavailable; DB persistence below still applies.
      }
      try {
        await fetch(`/api/v1/projects/${projectId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ results: payload }),
        });
      } catch {
        // ignore — the local caches are already updated
      }
    },
    [projectId, setStoreResult]
  );

  const handleComputeClient = useCallback(async () => {
    enableClientView();
    const payload: EstimateResult = {
      ...applyClientViewMarkup(regularResult, laborAdjustment),
      tuned: true,
      clientView: true,
    };
    setSaveState("saving");
    await persistProposal(payload);
    setSaveState("saved");
  }, [enableClientView, regularResult, laborAdjustment, persistProposal]);

  const handleBackToRegular = useCallback(async () => {
    disableClientView();
    const payload: EstimateResult = {
      ...regularResult,
      clientView: false,
      laborAdjustment: undefined,
      tuned: !!result.tuned,
    };
    setSaveState("saving");
    await persistProposal(payload);
    setSaveState("saved");
  }, [disableClientView, regularResult, result.tuned, persistProposal]);

  const persistClientRef = useRef({ regularResult, persistProposal });
  persistClientRef.current = { regularResult, persistProposal };

  useEffect(() => {
    if (!clientView) return;
    const timer = setTimeout(() => {
      const { regularResult: raw, persistProposal: persist } = persistClientRef.current;
      persist({
        ...applyClientViewMarkup(raw, laborAdjustment),
        tuned: true,
        clientView: true,
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [clientView, laborAdjustment]);

  const handleSave = useCallback(async () => {
    setSaveState("saving");
    const tunedResult: EstimateResult = { ...result, tuned: true };
    await persistProposal(tunedResult);
    setSaveState("saved");
  }, [result, persistProposal]);

  const systemType = result.inputs.systemType;

  return (
    <div className="space-y-8 print:space-y-4">
      <ProposalPrintSummary
        result={result}
        isCustomized={isModified || !!result.tuned}
      />
      <div className="no-print space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap gap-2 mb-2">
            <Badge variant="solar">
              {result.recommendedBattery
                ? `${systemTypeLabel(systemType)} System`
                : proposalSystemTypeLabel(result)}
            </Badge>
            <Badge variant="outline" className="capitalize">
              {inverterTypeCategory(result.recommendedInverter)} inverter
            </Badge>
            {result.clientView && (
              <Badge variant="solar">Client view (+20%)</Badge>
            )}
          </div>
          <h1 className="text-3xl font-bold tracking-tight">
            Your Solar Proposal
          </h1>
          <p className="text-muted-foreground mt-1">
            {formatKw(result.systemSizeKw)} system · {result.panelCount} panels ·{" "}
            <EducationalTooltip
              term={`${result.systemVoltage}V`}
              explanation="System voltage determines wire sizing and component compatibility. 48V is standard for 5kW+ residential systems in the Philippines."
              learnMoreSlug="12v-vs-24v-solar"
            />
            {result.dataSource && (
              <Badge variant="outline" className="ml-2 text-xs">
                Rates: {result.dataSource === "database" ? "DB" : "seed"}
              </Badge>
            )}
            {result.productionSource && (
              <Badge variant="outline" className="ml-2 text-xs">
                Production: {result.productionSource === "pvgis" ? "PVGIS" : "model"}
              </Badge>
            )}
          </p>
        </div>
        <ResultsActions
          result={result}
          projectId={projectId}
          isCustomized={isModified || !!result.tuned}
        />
      </div>

      <SystemConfigurator
        catalog={catalog}
        loadingCatalog={loadingCatalog}
        estimateOrigin={baseResult.estimateOrigin}
        inverterFilter={inverterFilter}
        onInverterFilterChange={setInverterFilter}
        config={config}
        result={result}
        baseResult={baseResult}
        isModified={isModified}
        onPanelId={setPanelId}
        onPanelCount={setPanelCount}
        onInverterId={setInverterId}
        onBatteryId={setBatteryId}
        onBatteryCount={setBatteryCount}
        onOptimize={optimize}
        onBestSolution={bestSolution}
        manualInverterMode={manualInverterMode}
        onEnableManualSolution={enableManualSolution}
        noBatteryMode={noBatteryMode}
        onEnableNoBattery={enableNoBattery}
        clientView={clientView}
        onComputeClient={handleComputeClient}
        onBackToRegular={handleBackToRegular}
        onReset={reset}
        onSave={handleSave}
        saveState={saveState}
        onCompute={compute}
        computing={computing}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCard
          title="System Size"
          value={formatKw(result.systemSizeKw)}
          subtitle={`${result.panelCount}× ${result.recommendedPanel.wattage}W panels`}
          icon={Sun}
        />
        <MetricCard
          title="Daily Production"
          value={formatKwh(result.production.dailyKwh)}
          subtitle={`${formatKwh(result.production.annualKwh, 0)} annually`}
          icon={Zap}
        />
        <MetricCard
          title="Monthly Savings"
          value={formatCurrency(result.savings.monthly)}
          subtitle={`Bill: ${formatCurrency(result.savings.billBefore)} → ${formatCurrency(result.savings.billAfter)}`}
          icon={TrendingDown}
        />
        <MetricCard
          title="Annual Savings"
          value={formatCurrency(result.savings.annual)}
          subtitle={
            result.inputs.netMetering === true
              ? "Including net metering credits"
              : "Self-consumed solar only"
          }
          icon={DollarSign}
        />
        <MetricCard
          title="Payback Period"
          value={formatYears(result.financial.paybackYears)}
          subtitle={`ROI: ${result.financial.roi25 ? (result.financial.roi25 * 100).toFixed(0) + "%" : "—"} over 25 years`}
          icon={Clock}
        />
        <MetricCard
          title="Total Investment"
          value={formatCurrency(result.financial.totalCost, true)}
          subtitle={result.recommendedBattery ? "Includes battery" : noBatteryMode ? "Grid-tied · no battery" : "Panels + inverter"}
          icon={Battery}
        />
        {result.inputs.budgetMax != null && (
          <MetricCard
            title="Your Budget"
            value={formatCurrency(result.inputs.budgetMax, true)}
            subtitle={
              result.financial.totalCost <= result.inputs.budgetMax
                ? `Within budget · ${formatCurrency(result.inputs.budgetMax - result.financial.totalCost, true)} to spare`
                : `Over by ${formatCurrency(result.financial.totalCost - result.inputs.budgetMax, true)}`
            }
            icon={Wallet}
          />
        )}
      </div>

      <LifetimeValueNote result={result} />

      <BosRecommendationPanel
        result={result}
        accessories={catalog?.accessories ?? []}
        onBosInputs={setBosInputs}
        onUpdateLine={updateBosLine}
        onReplaceProduct={replaceBosProduct}
        onRemoveLine={removeBosLine}
        onAddLine={addBosLine}
        onReset={resetBos}
        onRecalculate={recalculateBos}
        onApplySuggestion={applyBosSuggestion}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <BillOfMaterials result={result} />
        <CostBreakdown
          total={result.financial.totalCost}
          result={result}
          laborAdjustment={laborAdjustment}
          onLaborAdjustment={setLaborAdjustment}
        />
      </div>

      <ResultsCharts result={result} />
      <AIRecommendationsList recommendations={result.recommendations} />
      <ApplianceCompatibilityGrid compatibility={result.compatibility} />

      <p className="text-xs text-muted-foreground border-t pt-4">
        Estimates based on {result.psh} peak sun hours, ₱{result.utilityRate}/kWh utility rate
        ({result.dataSource === "database" ? "live database" : "default seed data"}).
        For engineering-grade design, consult a licensed installer.
      </p>
      </div>
    </div>
  );
}
