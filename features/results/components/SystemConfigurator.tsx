"use client";

import { useEffect, useMemo, useState } from "react";
import type { ProposalConfig } from "@/features/results/hooks/useProposalConfig";
import type { CatalogProducts } from "@/lib/solar/cost";
import type { EstimateOrigin } from "@/types";
import type { EstimateResult } from "@/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GlassCard } from "@/components/ui/glass-card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { busVoltage } from "@/lib/solar/sizing";
import { compareByBrand } from "@/lib/catalog/normalize";
import {
  ALL_INVERTER_TYPE_FILTERS,
  filterInvertersByType,
  inverterFiltersForProposal,
  inverterTypeCategory,
  proposalInverterPool,
  resolveEstimateOrigin,
  systemTypeLabel,
  type InverterTypeFilter,
} from "@/lib/solar/inverter-types";
import { formatCurrency, formatKw, formatYears } from "@/utils/format";
import {
  Minus,
  Plus,
  Sparkles,
  RotateCcw,
  Save,
  Check,
  Loader2,
  Calculator,
  Trophy,
  Wallet,
  SlidersHorizontal,
  Unplug,
  Percent,
  Undo2,
} from "lucide-react";

const NO_BATTERY = "none";

const INVERTER_FILTER_LABELS: Record<InverterTypeFilter, string> = {
  all: "All",
  hybrid: "Hybrid",
  "grid-tie": "Grid-tie",
  "on-grid": "On-grid",
  "off-grid": "Off-grid",
};

export type { InverterTypeFilter };
export { inverterTypeCategory };

interface SystemConfiguratorProps {
  catalog: CatalogProducts | null;
  loadingCatalog: boolean;
  estimateOrigin?: EstimateOrigin;
  inverterFilter: InverterTypeFilter;
  onInverterFilterChange: (filter: InverterTypeFilter) => void;
  config: ProposalConfig;
  result: EstimateResult;
  baseResult: EstimateResult;
  isModified: boolean;
  onPanelId: (id: string) => void;
  onPanelCount: (count: number) => void;
  onInverterId: (id: string | undefined) => void;
  onBatteryId: (id: string) => void;
  onBatteryCount: (count: number) => void;
  onOptimize: () => void;
  onBestSolution: () => void;
  manualInverterMode: boolean;
  onEnableManualSolution: () => void;
  noBatteryMode: boolean;
  onEnableNoBattery: () => void;
  clientView: boolean;
  onComputeClient: () => void;
  onBackToRegular: () => void;
  onReset: () => void;
  onSave: () => void;
  saveState: "idle" | "saving" | "saved";
  onCompute: () => void;
  computing: boolean;
}

export function SystemConfigurator({
  catalog,
  loadingCatalog,
  estimateOrigin,
  inverterFilter,
  onInverterFilterChange,
  config,
  result,
  baseResult,
  isModified,
  onPanelId,
  onPanelCount,
  onInverterId,
  onBatteryId,
  onBatteryCount,
  onOptimize,
  onBestSolution,
  manualInverterMode,
  onEnableManualSolution,
  noBatteryMode,
  onEnableNoBattery,
  clientView,
  onComputeClient,
  onBackToRegular,
  onReset,
  onSave,
  saveState,
  onCompute,
  computing,
}: SystemConfiguratorProps) {
  const [manualConfirmOpen, setManualConfirmOpen] = useState(false);
  const origin = resolveEstimateOrigin(estimateOrigin);
  const inputs = result.inputs;
  const systemType = inputs.systemType;

  const allInverters = catalog?.inverters ?? [];

  const proposalInverters = useMemo(() => {
    if (manualInverterMode) return allInverters;
    return proposalInverterPool(allInverters, inputs, estimateOrigin);
  }, [allInverters, inputs, estimateOrigin, manualInverterMode]);

  const allowedFilters = useMemo(() => {
    if (manualInverterMode) return ALL_INVERTER_TYPE_FILTERS;
    return inverterFiltersForProposal(inputs, estimateOrigin, proposalInverters);
  }, [inputs, estimateOrigin, proposalInverters, manualInverterMode]);

  useEffect(() => {
    if (manualInverterMode) return;
    if (!allowedFilters.includes(inverterFilter)) {
      onInverterFilterChange(allowedFilters[0] ?? "all");
    }
  }, [allowedFilters, inverterFilter, onInverterFilterChange, manualInverterMode]);

  const hasBattery = config.batteryId !== NO_BATTERY && !!result.recommendedBattery;

  const systemInverters = proposalInverters;

  const selectedInverterId = config.inverterId ?? result.recommendedInverter.id;
  const filteredInverters = useMemo(() => {
    const filtered = filterInvertersByType(systemInverters, inverterFilter);
    const selected = systemInverters.find((i) => i.id === selectedInverterId);
    const list =
      selected && !filtered.some((i) => i.id === selected.id)
        ? [selected, ...filtered]
        : filtered;
    return [...list].sort(compareByBrand);
  }, [systemInverters, inverterFilter, selectedInverterId]);

  const panelsByBrand = useMemo(
    () => [...(catalog?.panels ?? [])].sort(compareByBrand),
    [catalog?.panels]
  );
  const batteriesByBrand = useMemo(
    () => [...(catalog?.batteries ?? [])].sort(compareByBrand),
    [catalog?.batteries]
  );

  const inverterCounts = useMemo(() => {
    const counts: Record<InverterTypeFilter, number> = {
      all: systemInverters.length,
      hybrid: 0,
      "grid-tie": 0,
      "on-grid": 0,
      "off-grid": 0,
    };
    for (const inv of systemInverters) {
      counts[inverterTypeCategory(inv)]++;
    }
    counts.all = systemInverters.length;
    return counts;
  }, [systemInverters]);

  const handleManualProceed = () => {
    onEnableManualSolution();
    setManualConfirmOpen(false);
  };
  const paybackDelta =
    (baseResult.financial.paybackYears ?? 0) - (result.financial.paybackYears ?? 0);
  const improved = paybackDelta > 0.05;

  const budget = result.inputs.budgetMax;
  const withinBudget = budget != null ? result.financial.totalCost <= budget : null;

  const dod = result.constants?.batteryUsableDod ?? 0.85;
  const usableKwh =
    hasBattery && result.recommendedBattery
      ? (result.batteryUnits ?? 1) * result.recommendedBattery.capacityKwh * dod
      : 0;
  const avgKw = result.dailyKwh > 0 ? result.dailyKwh / 24 : 0;
  const backupHours = avgKw > 0 ? usableKwh / avgKw : 0;

  return (
    <GlassCard className="p-6 space-y-5 no-print">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Tune your system</h2>
          <p className="text-sm text-muted-foreground">
            Adjust panels, inverter, and battery — estimates update instantly.
            <span className="font-medium text-foreground"> Fastest payback </span>
            optimizes ROI;
            <span className="font-medium text-foreground"> Best solution </span>
            maximizes coverage &amp; backup within your budget. Click
            <span className="font-medium text-foreground"> Compute </span>
            for exact figures.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="solar" size="sm" onClick={onCompute} disabled={loadingCatalog || computing}>
            {computing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Computing…
              </>
            ) : (
              <>
                <Calculator className="h-4 w-4" /> Compute
              </>
            )}
          </Button>
          <Button
            variant={clientView ? "solar" : "outline"}
            size="sm"
            onClick={onComputeClient}
            disabled={loadingCatalog || computing || clientView}
          >
            <Percent className="h-4 w-4" /> Compute Client
          </Button>
          {clientView && (
            <Button
              variant="outline"
              size="sm"
              onClick={onBackToRegular}
              disabled={loadingCatalog || computing}
            >
              <Undo2 className="h-4 w-4" /> Back to regular calculation
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={onOptimize} disabled={loadingCatalog || computing}>
            <Sparkles className="h-4 w-4" /> Fastest payback
          </Button>
          <Button variant="outline" size="sm" onClick={onBestSolution} disabled={loadingCatalog || computing}>
            <Trophy className="h-4 w-4" /> Best solution
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setManualConfirmOpen(true)}
            disabled={loadingCatalog || computing || manualInverterMode}
          >
            <SlidersHorizontal className="h-4 w-4" /> Manual solution
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onEnableNoBattery}
            disabled={loadingCatalog || computing || noBatteryMode}
          >
            <Unplug className="h-4 w-4" /> No battery setup
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={onSave}
            disabled={loadingCatalog || saveState === "saving"}
          >
            {saveState === "saving" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Saving…
              </>
            ) : saveState === "saved" ? (
              <>
                <Check className="h-4 w-4" /> Saved
              </>
            ) : (
              <>
                <Save className="h-4 w-4" /> Save configuration
              </>
            )}
          </Button>
          {isModified && (
            <Button variant="outline" size="sm" onClick={onReset}>
              <RotateCcw className="h-4 w-4" /> Reset
            </Button>
          )}
        </div>
      </div>

      <Dialog open={manualConfirmOpen} onOpenChange={setManualConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enable manual inverter selection?</DialogTitle>
            <DialogDescription>
              This will remove all inverter filters and show every inverter product in the
              catalog — hybrid, grid-tie, on-grid, and off-grid. You can pick any model
              manually, but compatibility with your system type and battery voltage is your
              responsibility.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setManualConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="solar" onClick={handleManualProceed}>
              Proceed
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="grid gap-4 sm:grid-cols-3">
        {/* Panel count stepper */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Panel count
          </label>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              className="h-10 w-10 shrink-0"
              onClick={() => onPanelCount(config.panelCount - 1)}
              disabled={config.panelCount <= 1}
              aria-label="Remove panel"
            >
              <Minus className="h-4 w-4" />
            </Button>
            <input
              type="number"
              min={1}
              value={config.panelCount}
              onChange={(e) => onPanelCount(Number(e.target.value) || 1)}
              className="h-10 w-full rounded-md border border-input bg-background text-center text-sm font-semibold"
            />
            <Button
              variant="outline"
              size="icon"
              className="h-10 w-10 shrink-0"
              onClick={() => onPanelCount(config.panelCount + 1)}
              aria-label="Add panel"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {formatKw(result.systemSizeKw)} array
          </p>
        </div>

        {/* Panel model */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Panel model
          </label>
          <Select value={config.panelId} onValueChange={onPanelId} disabled={loadingCatalog}>
            <SelectTrigger>
              <SelectValue placeholder="Select panel" />
            </SelectTrigger>
            <SelectContent>
              {panelsByBrand.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.brand} {p.model} ({p.wattage}W)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {formatCurrency(result.recommendedPanel.pricePhp, true)} total
          </p>
        </div>

        {/* Inverter */}
        <div className="space-y-1.5 sm:col-span-3">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Inverter
          </label>
          <p className="text-xs text-muted-foreground">
            {manualInverterMode
              ? `Manual mode — all ${allInverters.length} inverter products available (filters removed).`
              : origin === "calculator"
                ? `Showing ${systemTypeLabel(systemType)} inverters from your calculator setup (Step 5).`
                : "Showing inverter types suited to your bill, backup needs, and location."}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {allowedFilters.map((id) => (
              <Button
                key={id}
                type="button"
                size="sm"
                variant={inverterFilter === id ? "solar" : "outline"}
                className="h-7 text-xs px-2.5"
                onClick={() => onInverterFilterChange(id)}
                disabled={loadingCatalog || inverterCounts[id] === 0}
              >
                {INVERTER_FILTER_LABELS[id]}
                <span className="ml-1 opacity-70">({inverterCounts[id]})</span>
              </Button>
            ))}
          </div>
          <Select
            value={selectedInverterId}
            onValueChange={onInverterId}
            disabled={loadingCatalog}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select inverter" />
            </SelectTrigger>
            <SelectContent>
              {filteredInverters.map((i) => (
                <SelectItem key={i.id} value={i.id}>
                  <span className="flex items-center gap-2">
                    <Badge variant="outline" className="text-[10px] px-1 py-0 capitalize">
                      {inverterTypeCategory(i)}
                    </Badge>
                    {i.brand} {i.model} · {i.powerKw}kW
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {formatCurrency(result.recommendedInverter.pricePhp, true)}
            {inverterFilter !== "all" && !manualInverterMode && (
              <span className="ml-1">
                · showing {filteredInverters.length} of {systemInverters.length}
              </span>
            )}
            {manualInverterMode && (
              <span className="ml-1">· {filteredInverters.length} of {allInverters.length} products</span>
            )}
          </p>
        </div>
      </div>

      {noBatteryMode ? (
        <div className="rounded-lg border border-dashed border-muted-foreground/30 bg-muted/30 px-4 py-3 space-y-3">
          <div className="flex items-center gap-3">
            <Unplug className="h-5 w-5 text-muted-foreground shrink-0" />
            <div>
              <p className="text-sm font-medium">Grid-Tied (No Battery)</p>
              <p className="text-xs text-muted-foreground">
                Battery cost and capacity removed. Pick a battery below to restore storage, or Reset to undo all changes.
              </p>
            </div>
          </div>
          <div className="space-y-1.5 max-w-xl">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Add battery
            </label>
            <Select value={config.batteryId} onValueChange={onBatteryId} disabled={loadingCatalog}>
              <SelectTrigger>
                <SelectValue placeholder="Select battery" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_BATTERY}>No battery (grid-tied)</SelectItem>
                {batteriesByBrand.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.brand} {b.model} · {b.capacityKwh}kWh / {busVoltage(b.voltage)}V
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      ) : (
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5 sm:col-span-2">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Battery
          </label>
          <Select value={config.batteryId} onValueChange={onBatteryId} disabled={loadingCatalog}>
            <SelectTrigger>
              <SelectValue placeholder="Select battery" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_BATTERY}>No battery (grid-tied)</SelectItem>
              {batteriesByBrand.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.brand} {b.model} · {b.capacityKwh}kWh / {busVoltage(b.voltage)}V
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {hasBattery && result.recommendedBattery
              ? `${result.batteryUnits ?? 1}× · ${((result.batteryUnits ?? 1) * result.recommendedBattery.capacityKwh).toFixed(1)}kWh total · ${formatCurrency(result.recommendedBattery.pricePhp, true)}`
              : "Battery powers your home during outages / at night."}
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Battery units
          </label>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              className="h-10 w-10 shrink-0"
              onClick={() => onBatteryCount(config.batteryCount - 1)}
              disabled={!hasBattery || config.batteryCount <= 1}
              aria-label="Remove battery unit"
            >
              <Minus className="h-4 w-4" />
            </Button>
            <input
              type="number"
              min={1}
              value={config.batteryCount}
              onChange={(e) => onBatteryCount(Number(e.target.value) || 1)}
              disabled={!hasBattery}
              className="h-10 w-full rounded-md border border-input bg-background text-center text-sm font-semibold disabled:opacity-50"
            />
            <Button
              variant="outline"
              size="icon"
              className="h-10 w-10 shrink-0"
              onClick={() => onBatteryCount(config.batteryCount + 1)}
              disabled={!hasBattery}
              aria-label="Add battery unit"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
      )}

      <div className="flex flex-wrap items-center gap-4 rounded-lg border bg-background/40 p-4">
        <LiveStat label="Payback" value={formatYears(result.financial.paybackYears)} highlight />
        <LiveStat label="Monthly savings" value={formatCurrency(result.savings.monthly)} />
        <LiveStat label="Investment" value={formatCurrency(result.financial.totalCost, true)} />
        {hasBattery ? (
          <LiveStat label="Battery backup" value={`~${backupHours.toFixed(1)} h`} />
        ) : noBatteryMode ? (
          <LiveStat label="System type" value="Grid-Tied" />
        ) : null}
        {budget != null && (
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Budget</p>
            <p className="text-xl font-bold flex items-center gap-1">
              <Wallet className="h-4 w-4 text-muted-foreground" />
              {formatCurrency(budget, true)}
            </p>
          </div>
        )}
        <div className="ml-auto flex items-center gap-2">
          {budget != null && (
            <Badge variant={withinBudget ? "savings" : "outline"}>
              {withinBudget ? "Within budget" : "Over budget"}
            </Badge>
          )}
          {isModified && improved && (
            <Badge variant="savings">{paybackDelta.toFixed(1)} yr faster than recommended</Badge>
          )}
          {isModified && !improved && (
            <Badge variant="outline">
              {Math.abs(paybackDelta).toFixed(1)} yr {paybackDelta < 0 ? "slower" : "vs"} recommended
            </Badge>
          )}
        </div>
      </div>
    </GlassCard>
  );
}

function LiveStat({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div>
      <p className="text-xs text-muted-foreground uppercase tracking-wide">{label}</p>
      <p className={`text-xl font-bold ${highlight ? "text-solar" : ""}`}>{value}</p>
    </div>
  );
}
