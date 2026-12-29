"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { runEstimate, type ProductionOverride } from "@/lib/solar/estimate";
import type { CatalogProducts } from "@/lib/solar/cost";
import { defaultConstants, type EstimateConstants } from "@/lib/solar/estimate-constants";
import type { ReferenceData } from "@/lib/solar/consumption";
import type { EstimateResult, BosInputs, BosLine, BosAccessoryRef } from "@/types";
import { defaultBosInputs } from "@/lib/bos/config";
import { applyCompatibilityToLine } from "@/lib/bos/compatibility";
import {
  NO_BATTERY,
  backupHoursFromResult,
  batteriesForInverterVoltage,
  configFromResult,
  dailyCoverage,
  needsBattery,
  panelCountRange,
  resolveProposalConfig,
  withinBudget,
  type ProposalConfig,
} from "@/lib/solar/proposal-optimize";
import {
  defaultInverterFilterForProposal,
  proposalInverterPool,
  type InverterTypeFilter,
} from "@/lib/solar/inverter-types";
import { usePricingMode, pricingFetchInit } from "@/components/providers/pricing-mode-provider";
import { applyClientViewMarkup } from "@/lib/solar/client-view";

export type { ProposalConfig };

interface UseProposalConfigReturn {
  catalog: CatalogProducts | null;
  loadingCatalog: boolean;
  config: ProposalConfig;
  activeResult: EstimateResult;
  baseResult: EstimateResult;
  isModified: boolean;
  computing: boolean;
  setPanelId: (id: string) => void;
  setPanelCount: (count: number) => void;
  setInverterId: (id: string | undefined) => void;
  setBatteryId: (id: string) => void;
  setBatteryCount: (count: number) => void;
  optimize: () => void;
  bestSolution: () => void;
  reset: () => void;
  compute: () => Promise<void>;
  optimizedPayback: number | null;
  inverterFilter: InverterTypeFilter;
  setInverterFilter: (filter: InverterTypeFilter) => void;
  manualInverterMode: boolean;
  enableManualSolution: () => void;
  noBatteryMode: boolean;
  enableNoBattery: () => void;
  clientView: boolean;
  enableClientView: () => void;
  disableClientView: () => void;
  regularResult: EstimateResult;
  laborAdjustment: number;
  setLaborAdjustment: (amount: number) => void;
  setBosInputs: (patch: Partial<BosInputs>) => void;
  updateBosLine: (id: string, patch: Partial<BosLine>) => void;
  replaceBosProduct: (id: string, product: BosAccessoryRef) => void;
  removeBosLine: (id: string) => void;
  addBosLine: (product: BosAccessoryRef) => void;
  resetBos: () => void;
  recalculateBos: () => void;
  applyBosSuggestion: (id: string) => void;
}

/**
 * Lets the client re-run the estimate live as the user tweaks panels, inverter,
 * or battery. Two layers:
 *  - Instant client recompute (this hook) for immediate feedback. Production is
 *    scaled from the original PVGIS result (roughly linear in kWp) so numbers
 *    stay consistent with the server-rendered proposal.
 *  - `compute()` calls the server for an authoritative recalculation (real
 *    PVGIS for the tuned kWp + live DB rates) and adopts it as the new baseline.
 */
export function useProposalConfig(baseResult: EstimateResult): UseProposalConfigReturn {
  const { mode: pricingMode } = usePricingMode();
  const [catalog, setCatalog] = useState<CatalogProducts | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [base, setBase] = useState<EstimateResult>(baseResult);
  useEffect(() => {
    setBase(baseResult);
  }, [baseResult]);

  const [config, setConfig] = useState<ProposalConfig>(() => configFromResult(baseResult));
  const [computing, setComputing] = useState(false);
  const [inverterFilter, setInverterFilter] = useState<InverterTypeFilter>(() =>
    defaultInverterFilterForProposal(baseResult.inputs, baseResult.estimateOrigin)
  );
  const [manualInverterMode, setManualInverterMode] = useState(false);
  const [noBatteryMode, setNoBatteryMode] = useState(false);
  const [clientView, setClientView] = useState(() => !!baseResult.clientView);
  const [laborAdjustment, setLaborAdjustmentState] = useState(() =>
    baseResult.clientView ? Math.max(0, Math.round(baseResult.laborAdjustment ?? 0)) : 0
  );

  // Reset config when the baseline proposal changes (e.g. page reload).
  useEffect(() => {
    setConfig(configFromResult(base));
    setInverterFilter(defaultInverterFilterForProposal(base.inputs, base.estimateOrigin));
    setManualInverterMode(false);
    setNoBatteryMode(false);
  }, [base]);

  useEffect(() => {
    let active = true;
    setLoadingCatalog(true);
    fetch("/api/v1/products", pricingFetchInit(pricingMode))
      .then((r) => (r.ok ? r.json() : null))
      .then((data: CatalogProducts | null) => {
        if (active && data) setCatalog(data);
      })
      .catch(() => {})
      .finally(() => active && setLoadingCatalog(false));
    return () => {
      active = false;
    };
  }, [pricingMode]);

  const constants = useMemo<EstimateConstants>(
    () => ({ ...defaultConstants(), ...(base.constants ?? {}) }),
    [base.constants]
  );

  const referenceData = useMemo<ReferenceData>(
    () => ({
      utilityRate: base.utilityRate,
      exportCredit: base.exportCredit ?? constants.defaultExportCredit,
      fixedMonthlyCharge: base.fixedMonthlyCharge ?? 0,
      psh: base.psh,
      utilityName: "",
      regionName: "",
      cityName: "",
      source: base.dataSource,
    }),
    [base, constants]
  );

  const inverterPool = useMemo(() => {
    if (!catalog) return undefined;
    if (manualInverterMode) return catalog.inverters;
    return proposalInverterPool(
      catalog.inverters,
      base.inputs,
      base.estimateOrigin
    );
  }, [catalog, base.inputs, base.estimateOrigin, manualInverterMode]);

  // Drop a locked inverter that does not match Step 5 / the proposal pool so
  // the estimate engine re-picks a compatible unit (catalog load or stale save).
  useEffect(() => {
    if (!inverterPool || manualInverterMode) return;
    setConfig((c) => {
      if (!c.inverterId) return c;
      if (inverterPool.some((i) => i.id === c.inverterId)) return c;
      return { ...c, inverterId: undefined };
    });
  }, [inverterPool, manualInverterMode]);

  const recompute = useCallback(
    (cfg: ProposalConfig): EstimateResult => {
      if (!catalog) return base;

      const panel =
        catalog.panels.find((p) => p.id === cfg.panelId) ?? catalog.panels[0];
      const wattage = panel?.wattage ?? constants.panelWattageDefault;
      const newSystemKw = (cfg.panelCount * wattage) / 1000;

      let productionOverride: ProductionOverride | undefined;
      if (base.productionSource === "pvgis" && base.systemSizeKw > 0) {
        const ratio = newSystemKw / base.systemSizeKw;
        productionOverride = {
          annualKwh: base.production.annualKwh * ratio,
          monthlyKwh: base.production.monthlyKwh.map((m) => m * ratio),
          source: "pvgis",
        };
      }

      return runEstimate(base.inputs, catalog, {
        referenceData,
        constants,
        overrides: {
          panelId: cfg.panelId,
          panelCount: cfg.panelCount,
          inverterId: cfg.inverterId,
          batteryId: cfg.batteryId,
          batteryCount: cfg.batteryCount,
          bosInputs: cfg.bosInputs,
          bosLines: cfg.bosLines,
        },
        productionOverride,
        inverterPool,
      });
    },
    [catalog, base, constants, referenceData, inverterPool]
  );

  const rawResult = useMemo(() => recompute(config), [recompute, config]);
  const activeResult = useMemo(
    () =>
      clientView
        ? applyClientViewMarkup(rawResult, laborAdjustment)
        : { ...rawResult, clientView: false, laborAdjustment: undefined },
    [clientView, rawResult, laborAdjustment]
  );

  const setPanelId = useCallback(
    (id: string) => setConfig((c) => ({ ...c, panelId: id })),
    []
  );
  const setPanelCount = useCallback(
    (count: number) =>
      setConfig((c) => ({ ...c, panelCount: Math.max(1, Math.round(count)) })),
    []
  );
  const setInverterId = useCallback(
    (id: string | undefined) => setConfig((c) => ({ ...c, inverterId: id })),
    []
  );
  const setBatteryId = useCallback(
    (id: string) => {
      if (id !== NO_BATTERY) setNoBatteryMode(false);
      setConfig((c) => ({ ...c, batteryId: id }));
    },
    []
  );
  const setBatteryCount = useCallback(
    (count: number) =>
      setConfig((c) => ({ ...c, batteryCount: Math.max(1, Math.round(count)) })),
    []
  );

  const enableNoBattery = useCallback(() => {
    setNoBatteryMode(true);
    setConfig((c) => ({ ...c, batteryId: NO_BATTERY, batteryCount: 1 }));
  }, []);

  const enableClientView = useCallback(() => {
    setClientView(true);
  }, []);

  const disableClientView = useCallback(() => {
    setClientView(false);
    setLaborAdjustmentState(0);
  }, []);

  const setLaborAdjustment = useCallback((amount: number) => {
    setLaborAdjustmentState(Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0)));
  }, []);

  const seedBosLines = useCallback(
    (lines?: BosLine[]) => lines ?? rawResult.bos?.lines ?? [],
    [rawResult.bos?.lines]
  );

  const setBosInputs = useCallback((patch: Partial<BosInputs>) => {
    setConfig((c) => ({ ...c, bosInputs: { ...defaultBosInputs(), ...c.bosInputs, ...patch } }));
  }, []);

  const updateBosLine = useCallback(
    (id: string, patch: Partial<BosLine>) => {
      setConfig((c) => {
        const current = seedBosLines(c.bosLines);
        const lines = current.map((line) => {
          if (line.id !== id) return line;
          const next = { ...line, ...patch };
          const quantity = Math.max(0, next.quantity);
          return {
            ...next,
            quantity,
            lineTotal: Math.round(quantity * next.unitPrice * 100) / 100,
            origin: line.origin === "MANUAL" ? "MANUAL" : "AUTO_MODIFIED",
          } satisfies BosLine;
        });
        return { ...c, bosLines: lines };
      });
    },
    [seedBosLines]
  );

  const replaceBosProduct = useCallback(
    (id: string, product: BosAccessoryRef) => {
      setConfig((c) => {
        const current = seedBosLines(c.bosLines);
        return {
          ...c,
          bosLines: current.map((line) => {
            if (line.id !== id) return line;
            const unitPrice = product.sellingPrice;
            return applyCompatibilityToLine(
              {
                ...line,
                productId: product.id,
                productSource: product.source,
                productName: product.name,
                uom: product.uom,
                unitPrice,
                lineTotal: Math.round(line.quantity * unitPrice * 100) / 100,
                origin: line.origin === "MANUAL" ? "MANUAL" : "AUTO_MODIFIED",
                warning: undefined,
              },
              product,
              rawResult.bos?.strings
            ) satisfies BosLine;
          }),
        };
      });
    },
    [seedBosLines, rawResult.bos?.strings]
  );

  const removeBosLine = useCallback(
    (id: string) => {
      setConfig((c) => {
        const current = seedBosLines(c.bosLines);
        const target = current.find((line) => line.id === id);
        const remaining = current.filter((line) => line.id !== id);
        const suppressed = [...(c.bosInputs?.suppressedRoles ?? [])];
        if (target && target.origin !== "MANUAL" && !suppressed.includes(target.id)) {
          suppressed.push(target.id);
        }
        return {
          ...c,
          bosLines: remaining,
          bosInputs: { ...defaultBosInputs(), ...c.bosInputs, suppressedRoles: suppressed },
        };
      });
    },
    [seedBosLines]
  );

  const addBosLine = useCallback((product: BosAccessoryRef) => {
    const id = `manual-${product.id}-${Date.now()}`;
    const line: BosLine = {
      id,
      role: "manual",
      category: "other",
      productId: product.id,
      productSource: product.source,
      productName: product.name,
      uom: product.uom,
      quantity: 1,
      unitPrice: product.sellingPrice,
      lineTotal: product.sellingPrice,
      reason: "Added manually on this proposal.",
      origin: "MANUAL",
    };
    setConfig((c) => ({ ...c, bosLines: [...seedBosLines(c.bosLines), line] }));
  }, [seedBosLines]);

  const resetBos = useCallback(() => {
    setConfig((c) => ({ ...c, bosLines: undefined, bosInputs: defaultBosInputs() }));
  }, []);

  const recalculateBos = useCallback(() => {
    setConfig((c) => ({
      ...c,
      bosLines: seedBosLines(c.bosLines).filter(
        (line) => line.origin === "MANUAL" || line.origin === "AUTO_MODIFIED"
      ),
    }));
  }, [seedBosLines]);

  const applyBosSuggestion = useCallback(
    (id: string) => {
      setConfig((c) => ({
        ...c,
        bosLines: seedBosLines(c.bosLines).map((line) =>
          line.id === id ? { ...line, origin: "AUTO" as const } : line
        ),
      }));
    },
    [seedBosLines]
  );

  const optimizedPaybackRef = useRef<number | null>(null);

  /**
   * Scan panel counts and auto-picked inverters to minimize payback years.
   * Stays within the client's budget when one was provided.
   */
  const findOptimal = useCallback((): ProposalConfig | null => {
    if (!catalog) return null;
    const panel =
      catalog.panels.find((p) => p.id === config.panelId) ?? catalog.panels[0];
    if (!panel) return null;

    const budget = base.inputs.budgetMax;
    const { minCount, maxCount } = panelCountRange({
      dailyKwh: base.dailyKwh,
      panelWattage: panel.wattage,
      psh: base.psh,
      performanceRatio: constants.performanceRatio,
      minCoverage: 0.8,
      maxCoverage: 1.4,
    });

    let best: { cfg: ProposalConfig; payback: number; annual: number } | null = null;
    let bestOverBudget: { cfg: ProposalConfig; payback: number } | null = null;

    for (let count = minCount; count <= maxCount; count++) {
      const candidate: ProposalConfig = {
        panelId: panel.id,
        panelCount: count,
        inverterId: undefined,
        batteryId: config.batteryId,
        batteryCount: config.batteryCount,
        bosInputs: config.bosInputs,
      };
      const r = recompute(candidate);
      const resolved = resolveProposalConfig(candidate, r);
      const payback = r.financial.paybackYears;
      if (payback == null || !Number.isFinite(payback)) continue;

      const inBudget = withinBudget(r.financial.totalCost, budget);
      if (!inBudget) {
        if (!bestOverBudget || payback < bestOverBudget.payback) {
          bestOverBudget = { cfg: resolved, payback };
        }
        continue;
      }

      const better =
        !best ||
        payback < best.payback - 1e-6 ||
        (Math.abs(payback - best.payback) < 1e-6 && r.savings.annual > best.annual);
      if (better) {
        best = { cfg: resolved, payback, annual: r.savings.annual };
      }
    }

    optimizedPaybackRef.current = best?.payback ?? bestOverBudget?.payback ?? null;
    return best?.cfg ?? bestOverBudget?.cfg ?? null;
  }, [catalog, config.panelId, config.batteryId, config.batteryCount, base, constants, recompute]);

  const optimize = useCallback(() => {
    const optimal = findOptimal();
    if (optimal) setConfig(optimal);
  }, [findOptimal]);

  /**
   * Holistic proposal: cover the load (100–130%), maximize backup hours with a
   * 2-unit battery, respect budget. Accepts longer payback for better fit.
   */
  const findBestSolution = useCallback((): ProposalConfig | null => {
    if (!catalog) return null;
    const panel =
      catalog.panels.find((p) => p.id === config.panelId) ?? catalog.panels[0];
    if (!panel) return null;

    const budget = base.inputs.budgetMax;
    const dod = constants.batteryUsableDod;
    const includeBattery = needsBattery(base.inputs);

    const { minCount, maxCount } = panelCountRange({
      dailyKwh: base.dailyKwh,
      panelWattage: panel.wattage,
      psh: base.psh,
      performanceRatio: constants.performanceRatio,
      minCoverage: 1.0,
      maxCoverage: 1.3,
    });

    type Scored = { cfg: ProposalConfig; score: number };
    let best: Scored | null = null;
    let bestInBudget: Scored | null = null;

    for (let count = minCount; count <= maxCount; count++) {
      // Probe array size to get the correct inverter voltage for battery matching.
      const probe: ProposalConfig = {
        panelId: panel.id,
        panelCount: count,
        inverterId: undefined,
        batteryId: NO_BATTERY,
        batteryCount: 1,
        bosInputs: config.bosInputs,
      };
      const probeResult = recompute(probe);
      const coverage = dailyCoverage(probeResult, base.dailyKwh);
      if (coverage < 0.95) continue;

      const batteryPool = includeBattery
        ? batteriesForInverterVoltage(catalog, probeResult.recommendedInverter.voltage)
        : [];
      const batteryChoices: string[] = includeBattery
        ? batteryPool.map((b) => b.id)
        : [NO_BATTERY];

      for (const batteryId of batteryChoices) {
        const useTwoUnits = batteryId !== NO_BATTERY;
        const candidate: ProposalConfig = {
          panelId: panel.id,
          panelCount: count,
          inverterId: undefined,
          batteryId,
          batteryCount: useTwoUnits ? 2 : 1,
          bosInputs: config.bosInputs,
        };
        const r = recompute(candidate);
        const resolved = resolveProposalConfig(candidate, r);
        const cost = r.financial.totalCost;
        const inBudget = withinBudget(cost, budget);

        const effectiveHours = Math.round(
          Math.min(backupHoursFromResult(r, base.dailyKwh, dod), 24) * 2
        ) / 2;

        const score =
          effectiveHours * 1_000_000 +
          Math.min(coverage, 1.3) * 100_000 +
          r.savings.annual -
          (budget ? 0 : cost / 1000);

        const entry = { cfg: resolved, score };
        if (inBudget && (!bestInBudget || score > bestInBudget.score)) {
          bestInBudget = entry;
        }
        if (!best || score > best.score) {
          best = entry;
        }
      }
    }

    if (bestInBudget) return bestInBudget.cfg;
    if (best) return best.cfg;
    return findOptimal();
  }, [catalog, config.panelId, base, constants, recompute, findOptimal]);

  const bestSolution = useCallback(() => {
    const solution = findBestSolution();
    if (solution) {
      setConfig(solution);
      setInverterFilter(
        defaultInverterFilterForProposal(base.inputs, base.estimateOrigin)
      );
    }
  }, [findBestSolution, base.inputs, base.estimateOrigin]);

  const enableManualSolution = useCallback(() => {
    setManualInverterMode(true);
    setInverterFilter("all");
  }, []);

  const reset = useCallback(() => {
    setConfig(configFromResult(base));
    setManualInverterMode(false);
    setNoBatteryMode(false);
    setClientView(false);
    setLaborAdjustmentState(0);
    setInverterFilter(defaultInverterFilterForProposal(base.inputs, base.estimateOrigin));
  }, [base]);

  const compute = useCallback(async () => {
    setComputing(true);
    try {
      const res = await fetch("/api/v1/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-pricing-mode": pricingMode },
        credentials: "same-origin",
        body: JSON.stringify({
          ...base.inputs,
          overrides: {
            panelId: config.panelId,
            panelCount: config.panelCount,
            inverterId: config.inverterId ?? activeResult.recommendedInverter.id,
            batteryId: config.batteryId,
            batteryCount: config.batteryCount,
            bosInputs: config.bosInputs,
            bosLines: config.bosLines,
          },
        }),
      });
      if (res.ok) {
        const server = (await res.json()) as EstimateResult;
        setBase(server);
        setConfig(configFromResult(server));
      }
    } catch {
      // Keep the current client estimate if the server call fails.
    } finally {
      setComputing(false);
    }
  }, [base.inputs, config, activeResult.recommendedInverter.id, pricingMode]);

  const baseline = configFromResult(base);
  const isModified =
    config.panelId !== baseline.panelId ||
    config.panelCount !== baseline.panelCount ||
    config.inverterId !== baseline.inverterId ||
    config.batteryId !== baseline.batteryId ||
    config.batteryCount !== baseline.batteryCount ||
    clientView ||
    !!config.bosLines?.some((l) => l.origin !== "AUTO") ||
    !!config.bosInputs?.suppressedRoles?.length ||
    config.bosInputs?.dcRouteLengthM !== baseline.bosInputs?.dcRouteLengthM ||
    config.bosInputs?.acRouteLengthM !== baseline.bosInputs?.acRouteLengthM ||
    config.bosInputs?.earthRouteLengthM !== baseline.bosInputs?.earthRouteLengthM ||
    config.bosInputs?.inverterCount !== baseline.bosInputs?.inverterCount ||
    config.bosInputs?.panelsPerRow !== baseline.bosInputs?.panelsPerRow ||
    config.bosInputs?.panelOrientation !== baseline.bosInputs?.panelOrientation ||
    config.bosInputs?.minAmbientTempC !== baseline.bosInputs?.minAmbientTempC;

  return {
    catalog,
    loadingCatalog,
    config,
    activeResult,
    baseResult: base,
    isModified,
    computing,
    setPanelId,
    setPanelCount,
    setInverterId,
    setBatteryId,
    setBatteryCount,
    optimize,
    bestSolution,
    reset,
    compute,
    optimizedPayback: optimizedPaybackRef.current,
    inverterFilter,
    setInverterFilter,
    manualInverterMode,
    enableManualSolution,
    noBatteryMode,
    enableNoBattery,
    clientView,
    enableClientView,
    disableClientView,
    regularResult: rawResult,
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
  };
}
