"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  APPLIANCE_CATALOG,
  APPLIANCE_CATEGORIES,
  USAGE_PROFILES,
  type ApplianceCatalogItem,
  type UsageProfileId,
} from "@/data/appliances";
import {
  clampHours,
  clampQuantity,
  clampWatts,
  computeLoadSummary,
  recommendFromAppliances,
  toApplianceInputs,
  usageProfileToBatteryPreference,
  type SelectedAppliance,
} from "@/lib/solar/appliance-calculator";
import { runEstimate } from "@/lib/solar/estimate";
import type { CalculatorInputs } from "@/types";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { formatCurrency, formatKw, formatKwh } from "@/utils/format";
import { cn } from "@/lib/utils";
import {
  Snowflake,
  Fan,
  Refrigerator,
  Flame,
  CookingPot,
  Microwave,
  Droplets,
  WashingMachine,
  Tv,
  Monitor,
  Laptop,
  Wifi,
  Shirt,
  Lightbulb,
  Plus,
  Minus,
  Search,
  Sparkles,
  Zap,
  Battery,
  Sun,
  Info,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  Snowflake,
  Fan,
  Refrigerator,
  Flame,
  CookingPot,
  Microwave,
  Droplets,
  WashingMachine,
  Tv,
  Monitor,
  Laptop,
  Wifi,
  Shirt,
  Lightbulb,
};

function ApplianceIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICON_MAP[name] ?? Zap;
  return <Icon className={className} />;
}

type SelectionMap = Record<string, SelectedAppliance>;

function initSelections(): SelectionMap {
  return {};
}

export function ApplianceCalculator() {
  const router = useRouter();
  const [selections, setSelections] = useState<SelectionMap>(initSelections);
  const [usageProfile, setUsageProfile] = useState<UsageProfileId>("balanced");
  const [search, setSearch] = useState("");
  const [monthlyBill, setMonthlyBill] = useState<number | undefined>(undefined);
  const [customName, setCustomName] = useState("");
  const [customWatts, setCustomWatts] = useState(500);
  const [customHours, setCustomHours] = useState(2);
  const [customQty, setCustomQty] = useState(1);
  const [showCustomForm, setShowCustomForm] = useState(false);

  const selectedList = useMemo(
    () => Object.values(selections).filter((s) => clampQuantity(s.quantity) > 0),
    [selections]
  );

  const load = useMemo(
    () => computeLoadSummary(selectedList, usageProfile),
    [selectedList, usageProfile]
  );

  const recommendation = useMemo(
    () =>
      recommendFromAppliances(selectedList, {
        usageProfile,
        monthlyBill,
      }),
    [selectedList, usageProfile, monthlyBill]
  );

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return APPLIANCE_CATALOG;
    return APPLIANCE_CATALOG.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        APPLIANCE_CATEGORIES.find((c) => c.id === item.category)?.label.toLowerCase().includes(q)
    );
  }, [search]);

  const grouped = useMemo(() => {
    const map = new Map<string, ApplianceCatalogItem[]>();
    for (const cat of APPLIANCE_CATEGORIES) map.set(cat.id, []);
    for (const item of filteredCatalog) {
      map.get(item.category)?.push(item);
    }
    return APPLIANCE_CATEGORIES.map((cat) => ({
      ...cat,
      items: map.get(cat.id) ?? [],
    })).filter((g) => g.items.length > 0);
  }, [filteredCatalog]);

  const getQty = (id: string) => selections[id]?.quantity ?? 0;

  const setQty = (item: ApplianceCatalogItem, quantity: number) => {
    const qty = clampQuantity(quantity);
    setSelections((prev) => {
      const next = { ...prev };
      if (qty <= 0) {
        delete next[item.id];
        return next;
      }
      next[item.id] = {
        id: item.id,
        name: item.name,
        watts: item.watts,
        hours: prev[item.id]?.hours ?? item.defaultHours,
        quantity: qty,
      };
      return next;
    });
  };

  const setHours = (id: string, hours: number) => {
    setSelections((prev) => {
      const row = prev[id];
      if (!row) return prev;
      return { ...prev, [id]: { ...row, hours: clampHours(hours) } };
    });
  };

  const addCustomAppliance = () => {
    const name = customName.trim();
    const watts = clampWatts(customWatts);
    const hours = clampHours(customHours);
    const quantity = clampQuantity(customQty);
    if (!name || watts <= 0 || quantity <= 0) return;

    const id = `custom-${Date.now()}`;
    setSelections((prev) => ({
      ...prev,
      [id]: { id, name, watts, hours, quantity, isCustom: true },
    }));
    setCustomName("");
    setCustomWatts(500);
    setCustomHours(2);
    setCustomQty(1);
    setShowCustomForm(false);
  };

  const handleFullProposal = () => {
    if (selectedList.length === 0) return;
    const appliances = toApplianceInputs(selectedList);
    const inputs: CalculatorInputs = {
      inputMode: "kwh",
      monthlyKwh: load.dailyKwh * 30,
      appliances,
      utilityId: "MERALCO",
      roofType: "METAL",
      regionId: "Metro Manila",
      systemType: "HYBRID",
      batteryPreference: usageProfileToBatteryPreference(usageProfile),
      netMetering: false,
    };
    const result = runEstimate(inputs);
    const id = crypto.randomUUID();
    sessionStorage.setItem(`estimate-${id}`, JSON.stringify({ ...result, estimateOrigin: "calculator" }));
    router.push(`/calculator/results/${id}`);
  };

  return (
    <div className="container mx-auto px-4 py-10 md:py-16 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Appliance Calculator</h1>
        <p className="text-muted-foreground mt-2 max-w-2xl">
          Build your household load by selecting appliances. See peak demand, daily energy, and a
          recommended hybrid solar setup — using the same sizing engine as our full proposal tool.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-8 min-w-0">
          {/* Usage profile */}
          <section>
            <h2 className="text-lg font-semibold mb-3">Usage profile</h2>
            <p className="text-sm text-muted-foreground mb-4">
              When you use electricity most affects battery backup sizing.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {(Object.keys(USAGE_PROFILES) as UsageProfileId[]).map((key) => {
                const p = USAGE_PROFILES[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setUsageProfile(key)}
                    className={cn(
                      "rounded-lg border p-4 text-left transition-all hover:border-solar/50",
                      usageProfile === key && "border-solar bg-solar/5 ring-1 ring-solar"
                    )}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-sm">{p.label}</span>
                      {p.badge && (
                        <Badge variant="solar" className="text-[10px] px-1.5 py-0">
                          {p.badge}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">{p.description}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search appliance…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Appliance categories */}
          {grouped.map((group) => (
            <section key={group.id}>
              <h2 className="text-lg font-semibold mb-3">{group.label}</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {group.items.map((item) => {
                  const qty = getQty(item.id);
                  const selected = selections[item.id];
                  return (
                    <GlassCard key={item.id} className="p-4">
                      <div className="flex gap-3">
                        <div className="rounded-lg bg-solar/10 p-2 h-fit text-solar">
                          <ApplianceIcon name={item.icon} className="h-5 w-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm">{item.name}</p>
                          <p className="text-xs text-muted-foreground">{item.watts}W each</p>
                          <div className="flex items-center gap-2 mt-3">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 shrink-0"
                              onClick={() => setQty(item, qty - 1)}
                              disabled={qty <= 0}
                              aria-label={`Decrease ${item.name}`}
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <span className="w-8 text-center font-medium tabular-nums">{qty}</span>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 shrink-0"
                              onClick={() => setQty(item, qty + 1)}
                              aria-label={`Increase ${item.name}`}
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                          {qty > 0 && (
                            <div className="mt-3 space-y-1">
                              <Label className="text-xs">Hours/day</Label>
                              <Input
                                type="number"
                                min={0}
                                max={24}
                                step={0.5}
                                className="h-8 text-sm"
                                value={selected?.hours ?? item.defaultHours}
                                onChange={(e) => setHours(item.id, Number(e.target.value))}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    </GlassCard>
                  );
                })}
              </div>
            </section>
          ))}

          {/* Custom appliance */}
          <section>
            {!showCustomForm ? (
              <Button variant="outline" onClick={() => setShowCustomForm(true)} className="w-full sm:w-auto">
                <Plus className="h-4 w-4 mr-2" /> Add custom appliance
              </Button>
            ) : (
              <GlassCard className="p-4 space-y-4">
                <h3 className="font-semibold">Custom appliance</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1 sm:col-span-2">
                    <Label>Name</Label>
                    <Input
                      placeholder="e.g. Pool pump"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Wattage (W)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={customWatts}
                      onChange={(e) => setCustomWatts(Number(e.target.value))}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Quantity</Label>
                    <Input
                      type="number"
                      min={1}
                      max={20}
                      value={customQty}
                      onChange={(e) => setCustomQty(Number(e.target.value))}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Hours/day</Label>
                    <Input
                      type="number"
                      min={0}
                      max={24}
                      step={0.5}
                      value={customHours}
                      onChange={(e) => setCustomHours(Number(e.target.value))}
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="solar" onClick={addCustomAppliance}>
                    Add
                  </Button>
                  <Button variant="ghost" onClick={() => setShowCustomForm(false)}>
                    Cancel
                  </Button>
                </div>
              </GlassCard>
            )}
          </section>

          {/* Optional bill */}
          <GlassCard className="p-4 space-y-2">
            <Label htmlFor="monthlyBill">Monthly electricity bill (optional)</Label>
            <div className="relative max-w-xs">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₱</span>
              <Input
                id="monthlyBill"
                type="number"
                min={0}
                className="pl-8"
                placeholder="8000"
                value={monthlyBill ?? ""}
                onChange={(e) =>
                  setMonthlyBill(e.target.value ? Number(e.target.value) : undefined)
                }
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Used to estimate monthly savings when a bill is provided.
            </p>
          </GlassCard>

          {/* Results — mobile (below form) */}
          <div className="lg:hidden">
            <ResultsPanel
              load={load}
              recommendation={recommendation}
              onFullProposal={handleFullProposal}
            />
          </div>
        </div>

        {/* Sticky sidebar — desktop */}
        <aside className="hidden lg:block">
          <div className="sticky top-20 space-y-4">
            <ResultsPanel
              load={load}
              recommendation={recommendation}
              onFullProposal={handleFullProposal}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}

function ResultsPanel({
  load,
  recommendation,
  onFullProposal,
}: {
  load: ReturnType<typeof computeLoadSummary>;
  recommendation: ReturnType<typeof recommendFromAppliances>;
  onFullProposal: () => void;
}) {
  const hasSelection = load.totalUnits > 0;

  return (
    <div className="space-y-4">
      <GlassCard className="p-4 space-y-4">
        <h2 className="font-semibold flex items-center gap-2">
          <Zap className="h-4 w-4 text-solar" /> Load summary
        </h2>
        {!hasSelection ? (
          <p className="text-sm text-muted-foreground">
            Select appliances above to calculate peak load and daily energy.
          </p>
        ) : (
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Peak load</dt>
              <dd className="font-medium tabular-nums">
                {load.peakLoadWatts.toLocaleString()} W / {formatKw(load.peakLoadKw)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Daily energy</dt>
              <dd className="font-medium tabular-nums">{formatKwh(load.dailyKwh)}/day</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Selected</dt>
              <dd className="font-medium">
                {load.applianceTypeCount} type{load.applianceTypeCount !== 1 ? "s" : ""} ·{" "}
                {load.totalUnits} unit{load.totalUnits !== 1 ? "s" : ""}
              </dd>
            </div>
          </dl>
        )}
      </GlassCard>

      {recommendation && (
        <>
          <GlassCard className="p-4 space-y-4">
            <h2 className="font-semibold flex items-center gap-2">
              <Sun className="h-4 w-4 text-solar" /> Recommended setup
            </h2>
            <dl className="space-y-3 text-sm">
              <ResultRow
                icon={Zap}
                label="Inverter"
                value={`${recommendation.inverter.powerKw} kW ${recommendation.inverter.type} — ${recommendation.inverter.brand} ${recommendation.inverter.model}`}
              />
              <ResultRow
                icon={Sun}
                label="Solar array"
                value={`${formatKw(recommendation.systemKw)} (${recommendation.panelCount}× ${recommendation.panel.wattage}W)`}
              />
              <ResultRow
                icon={Sun}
                label="Daily production"
                value={`~${formatKwh(recommendation.dailyProductionKwh)}/day`}
              />
              {recommendation.battery ? (
                <ResultRow
                  icon={Battery}
                  label="Battery"
                  value={`${recommendation.battery.totalRatedKwh.toFixed(1)} kWh (${recommendation.battery.units}× ${recommendation.battery.brand})`}
                />
              ) : (
                <ResultRow icon={Battery} label="Battery" value="None recommended" />
              )}
            </dl>
          </GlassCard>

          {recommendation.savings && (
            <GlassCard className="p-4 space-y-2">
              <h2 className="font-semibold text-sm">Estimated savings</h2>
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Monthly</dt>
                  <dd className="font-medium text-solar">
                    {formatCurrency(recommendation.savings.monthly)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Annual</dt>
                  <dd className="font-medium">{formatCurrency(recommendation.savings.annual)}</dd>
                </div>
                <div className="flex justify-between text-xs">
                  <dt className="text-muted-foreground">Bill after solar</dt>
                  <dd>
                    {formatCurrency(recommendation.savings.billBefore)} →{" "}
                    {formatCurrency(recommendation.savings.billAfter)}
                  </dd>
                </div>
              </dl>
            </GlassCard>
          )}

          <Accordion type="single" collapsible>
            <AccordionItem value="how">
              <AccordionTrigger className="text-sm">
                <span className="flex items-center gap-2">
                  <Info className="h-4 w-4" /> How was this calculated?
                </span>
              </AccordionTrigger>
              <AccordionContent>
                <ul className="text-xs text-muted-foreground space-y-1.5">
                  <li>
                    Connected peak load: sum of rated watts × quantity (
                    {recommendation.load.peakLoadWatts.toLocaleString()} W).
                  </li>
                  <li>
                    Daily consumption: Σ(watts × qty × hours) ÷ 1000 ={" "}
                    {recommendation.load.dailyKwh.toFixed(1)} kWh/day.
                  </li>
                  <li>
                    Day / night split ({USAGE_PROFILES[recommendation.assumptions.usageProfile].label}
                    ): {recommendation.load.dayKwh.toFixed(1)} kWh day ·{" "}
                    {recommendation.load.nightKwh.toFixed(1)} kWh night.
                  </li>
                  <li>
                    Peak sun hours: {recommendation.assumptions.peakSunHours} h/day · System
                    efficiency (PR): {(recommendation.assumptions.performanceRatio * 100).toFixed(0)}
                    %.
                  </li>
                  <li>
                    Inverter sized to {formatKw(recommendation.inverterTargetKw)} target (
                    {(recommendation.assumptions.inverterHeadroom * 100).toFixed(0)}% headroom on
                    peak/surge).
                  </li>
                  <li>
                    Battery backup: {recommendation.assumptions.backupHours}h at average load ·
                    usable DoD {(recommendation.assumptions.batteryUsableDod * 100).toFixed(0)}%.
                  </li>
                  <li>Utility rate: ₱{recommendation.assumptions.utilityRate}/kWh (MERALCO seed).</li>
                </ul>
              </AccordionContent>
            </AccordionItem>
          </Accordion>

          <Button variant="solar" className="w-full" onClick={onFullProposal}>
            <Sparkles className="h-4 w-4 mr-2" /> Get full proposal
          </Button>
        </>
      )}
    </div>
  );
}

function ResultRow({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="flex gap-2">
      <Icon className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
      <div>
        <dt className="text-xs text-muted-foreground uppercase tracking-wide">{label}</dt>
        <dd className="font-medium text-sm leading-snug">{value}</dd>
      </div>
    </div>
  );
}
