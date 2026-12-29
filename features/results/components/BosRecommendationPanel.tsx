"use client";

import { useMemo, useState } from "react";
import type { BosAccessoryRef, BosLine, BosInputs, EstimateResult } from "@/types";
import { BOS_DISPLAY_GROUPS, bosDisplayGroupId } from "@/lib/bos/recommend";
import { parseAccessory } from "@/lib/bos/parse";
import { formatCurrency } from "@/utils/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Plus, RotateCcw, RefreshCw, AlertTriangle } from "lucide-react";

interface BosRecommendationPanelProps {
  result: EstimateResult;
  accessories: BosAccessoryRef[];
  onBosInputs: (patch: Partial<BosInputs>) => void;
  onUpdateLine: (id: string, patch: Partial<BosLine>) => void;
  onReplaceProduct: (id: string, product: BosAccessoryRef) => void;
  onRemoveLine: (id: string) => void;
  onAddLine: (product: BosAccessoryRef) => void;
  onReset: () => void;
  onRecalculate: () => void;
  onApplySuggestion: (id: string) => void;
}

const ORIGIN_LABEL: Record<BosLine["origin"], string> = {
  AUTO: "Auto",
  AUTO_MODIFIED: "Modified",
  MANUAL: "Manual",
};

const ROLE_KINDS: Record<string, string[]> = {
  rail: ["rail"],
  "rail-splice": ["splice"],
  "mid-clamp": ["mid-clamp"],
  "end-clamp": ["end-clamp"],
  "roof-hook": ["l-foot", "hook"],
  "mounting-kit": ["other"],
  "pv-cable": ["pv-cable"],
  mc4: ["mc4"],
  "t-branch": ["t-branch", "y-connector"],
  "dc-isolator": ["isolator"],
  "dc-breaker": ["dc-breaker"],
  "dc-spd": ["dc-spd"],
  "string-fuse": ["fused-connector"],
  combiner: ["combiner"],
  "ac-cable": ["ac-cable"],
  "ac-breaker": ["ac-breaker"],
  "ac-spd": ["ac-spd"],
  "grounding-clip": ["grounding-clip"],
  "grounding-lug": ["grounding-lug"],
  "grounding-rod": ["grounding-rod"],
  "earth-cable": ["earth-cable", "ac-cable"],
  "ac-isolator": ["ac-isolator"],
  rcd: ["rcd", "rcbo"],
};

export function BosRecommendationPanel({
  result,
  accessories,
  onBosInputs,
  onUpdateLine,
  onReplaceProduct,
  onRemoveLine,
  onAddLine,
  onReset,
  onRecalculate,
  onApplySuggestion,
}: BosRecommendationPanelProps) {
  const bos = result.bos;
  const [addId, setAddId] = useState<string>("");
  const inputs = bos?.inputs;
  const lines = bos?.lines ?? [];
  const warnings = bos?.warnings ?? [];
  const strings = bos?.strings;

  const grouped = useMemo(() => {
    return BOS_DISPLAY_GROUPS.map((group) => ({
      ...group,
      lines: lines.filter((l) => bosDisplayGroupId(l) === group.id),
    })).filter((g) => g.lines.length > 0);
  }, [lines]);

  const catalogTotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const quotedBos = result.breakdown.find((i) => i.category === "bos")?.amount ?? catalogTotal;

  if (!bos) return null;

  return (
    <Accordion type="single" collapsible className="rounded-xl border">
      <AccordionItem value="bos" className="border-0">
        <AccordionTrigger className="px-6 py-4 hover:no-underline">
          <span className="flex min-w-0 flex-1 items-center justify-between gap-4 pr-3 text-left">
            <span className="min-w-0">
              <span className="block text-lg font-semibold">Additional Components & Protection</span>
              <span className="mt-0.5 block text-sm font-normal text-muted-foreground">
                Mounting, accessories, and DC/AC protection from this proposal&apos;s array and inverter
                {warnings.length > 0
                  ? ` · ${warnings.length} warning${warnings.length === 1 ? "" : "s"}`
                  : ""}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-xs font-normal text-muted-foreground">
                BOS subtotal (selling price)
              </span>
              <span className="block text-base font-semibold tabular-nums">
                {formatCurrency(catalogTotal)}
              </span>
            </span>
          </span>
        </AccordionTrigger>
        <AccordionContent className="space-y-5 px-6 pb-6">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={onRecalculate}>
          <RefreshCw />
          Recalculate recommendations
        </Button>
        <Button variant="outline" size="sm" onClick={onReset}>
          <RotateCcw />
          Reset to recommended
        </Button>
      </div>

      {strings && (
        <p className="text-xs text-muted-foreground">
          Strings: {strings.stringCount} × {strings.panelsPerString} modules · STC Voc{" "}
          {strings.vocString.toFixed(0)} V · cold Voc {(strings.vocColdString ?? strings.vocString).toFixed(0)} V ·{" "}
          {strings.phase === 3 ? "3-phase" : "1-phase"} {strings.acVoltage} V · inverter output{" "}
          {strings.acCurrent.toFixed(1)} A
        </p>
      )}

      {warnings.length > 0 && (
        <div className="space-y-2">
          {warnings.map((w) => (
            <div
              key={w.code}
              className="flex gap-2 rounded-md border border-amber-300/60 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-sm"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
              <span>{w.message}</span>
            </div>
          ))}
        </div>
      )}

      {inputs && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm space-y-1">
            <span className="text-muted-foreground">DC route (m, estimated)</span>
            <Input
              inputMode="decimal"
              className="h-9"
              value={inputs.dcRouteLengthM}
              onChange={(e) => onBosInputs({ dcRouteLengthM: Math.max(1, Number(e.target.value) || 1) })}
            />
          </label>
          <label className="text-sm space-y-1">
            <span className="text-muted-foreground">AC route (m, estimated)</span>
            <Input
              inputMode="decimal"
              className="h-9"
              value={inputs.acRouteLengthM}
              onChange={(e) => onBosInputs({ acRouteLengthM: Math.max(1, Number(e.target.value) || 1) })}
            />
          </label>
          <label className="text-sm space-y-1">
            <span className="text-muted-foreground">Earth route (m, estimated)</span>
            <Input
              inputMode="decimal"
              className="h-9"
              value={inputs.earthRouteLengthM}
              onChange={(e) =>
                onBosInputs({ earthRouteLengthM: Math.max(1, Number(e.target.value) || 1) })
              }
            />
          </label>
          <label className="text-sm space-y-1">
            <span className="text-muted-foreground">Panels per row</span>
            <Input
              inputMode="numeric"
              className="h-9"
              value={inputs.panelsPerRow}
              onChange={(e) =>
                onBosInputs({ panelsPerRow: Math.max(1, Math.round(Number(e.target.value) || 1)) })
              }
            />
          </label>
          <label className="text-sm space-y-1">
            <span className="text-muted-foreground">Inverter quantity</span>
            <Input
              inputMode="numeric"
              className="h-9"
              value={inputs.inverterCount}
              onChange={(e) =>
                onBosInputs({ inverterCount: Math.max(1, Math.round(Number(e.target.value) || 1)) })
              }
            />
          </label>
          <label className="text-sm space-y-1">
            <span className="text-muted-foreground">Panel orientation</span>
            <Select
              value={inputs.panelOrientation ?? "portrait"}
              onValueChange={(value) =>
                onBosInputs({ panelOrientation: value === "landscape" ? "landscape" : "portrait" })
              }
            >
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="portrait">Portrait</SelectItem>
                <SelectItem value="landscape">Landscape</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <label className="text-sm space-y-1">
            <span className="text-muted-foreground">Min. ambient temp (°C, estimated)</span>
            <Input
              inputMode="decimal"
              className="h-9"
              value={inputs.minAmbientTempC ?? 15}
              onChange={(e) =>
                onBosInputs({ minAmbientTempC: Math.max(-20, Math.min(40, Number(e.target.value) || 15)) })
              }
            />
          </label>
        </div>
      )}

      <div className="space-y-6">
        {grouped.map((group) => (
          <Accordion key={group.id} type="single" collapsible defaultValue={group.id} className="rounded-lg border">
            <AccordionItem value={group.id} className="border-0">
              <AccordionTrigger className="px-3 py-2 hover:no-underline">
                <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {group.label} · {group.lines.length}
                </span>
              </AccordionTrigger>
              <AccordionContent className="px-0 pb-0">
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-3 py-2 font-medium">Product</th>
                    <th className="px-3 py-2 font-medium text-right">Qty</th>
                    <th className="px-3 py-2 font-medium text-right">Unit</th>
                    <th className="px-3 py-2 font-medium text-right">Total</th>
                    <th className="px-3 py-2 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {group.lines.map((line) => (
                    <tr key={line.id} className="border-b last:border-0 align-top">
                      <td className="px-3 py-2 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{line.productName}</span>
                          <Badge variant="outline" className="text-[10px]">
                            {ORIGIN_LABEL[line.origin]}
                          </Badge>
                          {line.estimated && (
                            <Badge variant="outline" className="text-[10px]">
                              Estimated
                            </Badge>
                          )}
                          {line.compatibilityStatus === "incompatible" && (
                            <Badge variant="outline" className="text-[10px] text-amber-700">
                              Incompatible
                            </Badge>
                          )}
                          {line.compatibilityStatus === "unverified" && (
                            <Badge variant="outline" className="text-[10px]">
                              Verify
                            </Badge>
                          )}
                        </div>
                        <ProductPicker
                          line={line}
                          accessories={accessories}
                          onPick={(p) => onReplaceProduct(line.id, p)}
                        />
                        <p className="text-xs text-muted-foreground">{line.reason}</p>
                        {line.warning && (
                          <p className="text-xs text-amber-700 dark:text-amber-400">{line.warning}</p>
                        )}
                        {line.origin === "AUTO_MODIFIED" &&
                          line.suggestedQuantity != null &&
                          Math.abs(line.suggestedQuantity - line.quantity) > 1e-6 && (
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-xs text-amber-700 dark:text-amber-400">
                                Engine now suggests {line.suggestedQuantity} ×{" "}
                                {line.suggestedProductName ?? line.productName}
                              </p>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={() => onApplySuggestion(line.id)}
                              >
                                Use recommended
                              </Button>
                            </div>
                          )}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Input
                          inputMode="decimal"
                          className="h-8 w-20 ml-auto text-right tabular-nums"
                          value={line.quantity}
                          onChange={(e) =>
                            onUpdateLine(line.id, {
                              quantity: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                        />
                        <p className="text-[10px] text-muted-foreground mt-1">{line.uom}</p>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Input
                          inputMode="decimal"
                          className="h-8 w-24 ml-auto text-right tabular-nums"
                          value={line.unitPrice}
                          onChange={(e) =>
                            onUpdateLine(line.id, {
                              unitPrice: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                        />
                      </td>
                      <td className="px-3 py-2 text-right font-medium tabular-nums">
                        {formatCurrency(line.lineTotal)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Button variant="ghost" size="sm" onClick={() => onRemoveLine(line.id)}>
                          Remove
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[220px] flex-1">
          <p className="text-xs text-muted-foreground mb-1">Add another component</p>
          <Select value={addId} onValueChange={setAddId}>
            <SelectTrigger className="h-9">
              <SelectValue placeholder="Choose from catalog" />
            </SelectTrigger>
            <SelectContent>
              {accessories.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name} · {formatCurrency(p.sellingPrice)}/{p.uom}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={!addId}
          onClick={() => {
            const product = accessories.find((p) => p.id === addId);
            if (!product) return;
            onAddLine(product);
            setAddId("");
          }}
        >
          <Plus />
          Add
        </Button>
      </div>

      <div className="flex justify-between text-sm font-medium border-t pt-3">
        <span>BOS subtotal (selling price)</span>
        <span className="tabular-nums">{formatCurrency(catalogTotal)}</span>
      </div>
      {Math.abs(quotedBos - catalogTotal) > 1 && (
        <p className="text-xs text-muted-foreground">
          Quoted in this proposal: {formatCurrency(quotedBos)}
          {result.clientView ? " (includes client-view markup)" : ""}.
        </p>
      )}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

function ProductPicker({
  line,
  accessories,
  onPick,
}: {
  line: BosLine;
  accessories: BosAccessoryRef[];
  onPick: (product: BosAccessoryRef) => void;
}) {
  const value = line.productId ?? "";
  const kinds = ROLE_KINDS[line.role];
  const preferred = kinds
    ? accessories.filter((p) => kinds.includes(parseAccessory(p).kind))
    : [];
  const options = preferred.length ? preferred : accessories;
  const currentMissing = value && !options.some((p) => p.id === value);
  const extra = currentMissing ? accessories.filter((p) => p.id === value) : [];

  return (
    <Select
      value={value}
      onValueChange={(id) => {
        const product = accessories.find((p) => p.id === id);
        if (product) onPick(product);
      }}
    >
      <SelectTrigger className="h-8 text-xs">
        <SelectValue placeholder="Select a catalog product" />
      </SelectTrigger>
      <SelectContent>
        {[...extra, ...options].map((p) => (
          <SelectItem key={p.id} value={p.id}>
            {p.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
