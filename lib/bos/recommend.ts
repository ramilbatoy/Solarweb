import type { InverterRef, PanelRef, RoofType } from "@/types";
import type {
  BosAccessoryRef,
  BosCategory,
  BosInputs,
  BosLine,
  BosLineOrigin,
  BosRecommendation,
  BosWarning,
  StringArrangement,
} from "@/types/bos";
import { inverterAcPhase } from "@/lib/catalog/normalize";
import {
  defaultBosInputs,
  mountingSpacingM,
  resolveBosConfig,
  type BosConfig,
} from "@/lib/bos/config";
import {
  indexAccessories,
  pickCable,
  pickFirst,
  pickNextCurrent,
  pickRailPlan,
  pickSpd,
  pickCombiner,
  type IndexedAccessory,
} from "@/lib/bos/match";

export interface BosEngineInput {
  panel: PanelRef;
  panelCount: number;
  inverter: InverterRef;
  systemKw: number;
  roofType: RoofType;
  accessories: BosAccessoryRef[];
  config?: Partial<BosConfig>;
  inputs?: Partial<BosInputs>;
  previousLines?: BosLine[];
}

function specNum(specs: Record<string, unknown> | undefined, keys: string[]): number | null {
  if (!specs) return null;
  for (const key of keys) {
    const v = specs[key];
    if (typeof v === "number" && Number.isFinite(v) && v > 0) return v;
  }
  return null;
}

function panelElectrical(panel: PanelRef, config: BosConfig) {
  const specs = panel.specs;
  const w = panel.wattage || 550;
  const voc = specNum(specs, ["voc", "Voc", "vocV"]) ?? (w >= 600 ? 52.2 : w >= 500 ? 49.6 : 41.5);
  const vmp = specNum(specs, ["vmp", "Vmp", "vmpV"]) ?? voc * 0.84;
  const isc = specNum(specs, ["isc", "Isc", "iscA"]) ?? Math.max(10, w / Math.max(vmp, 1) / 0.96);
  const imp = specNum(specs, ["imp", "Imp", "impA"]) ?? w / Math.max(vmp, 1);
  const maxFuse = specNum(specs, ["maxSeriesFuseA", "seriesFuseA"]) ?? config.defaultMaxSeriesFuseA;
  const widthM = specNum(specs, ["widthM", "width"]) ?? config.panelWidthM;
  return { voc, vmp, isc, imp, maxFuse, widthM };
}

function inverterElectrical(inverter: InverterRef, config: BosConfig) {
  const specs = inverter.specs;
  const phase: 1 | 3 = inverterAcPhase(inverter);
  const mpptCount = Math.max(1, Math.round(specNum(specs, ["mpptChannels", "mpptCount"]) ?? config.defaultMpptCount));
  const maxDcVoltage =
    specNum(specs, ["maxDcVoltage", "maxVoc"]) ??
    (phase === 3 ? config.defaultMaxDcVoltage3ph : config.defaultMaxDcVoltage1ph);
  const mpptMinV = specNum(specs, ["mpptMinV", "mpptMin"]) ?? config.defaultMpptMinV;
  const mpptMaxV = specNum(specs, ["mpptMaxV", "mpptMax"]) ?? Math.min(config.defaultMpptMaxV, maxDcVoltage * 0.9);
  const mpptCurrentA = specNum(specs, ["mpptCurrentA", "maxMpptCurrent"]) ?? config.defaultMpptCurrentA;
  const maxStringsPerMppt =
    specNum(specs, ["stringsPerMppt", "maxStringsPerMppt"]) ?? config.defaultMaxStringsPerMppt;
  const acVoltage =
    specNum(specs, ["acVoltage", "nominalAcVoltage"]) ??
    (phase === 3 ? config.nominalAcVoltage3ph : config.nominalAcVoltage1ph);
  const ratedAcA =
    specNum(specs, ["maxAcCurrent", "acCurrentA"]) ??
    (phase === 1
      ? (inverter.powerKw * 1000) / Math.max(acVoltage, 1)
      : (inverter.powerKw * 1000) / (Math.sqrt(3) * Math.max(acVoltage, 1) * config.powerFactor));
  const hasDcIsolator =
    specs?.hasDcIsolator === true ||
    ((inverter.type.toLowerCase().includes("hybrid") || inverter.type.toLowerCase().includes("off")) &&
      config.hybridHasIntegratedDcIsolator);
  return {
    phase,
    mpptCount,
    maxDcVoltage,
    mpptMinV,
    mpptMaxV,
    mpptCurrentA,
    maxStringsPerMppt,
    acVoltage,
    ratedAcA,
    hasDcIsolator,
  };
}

export function calculatePVStrings(params: {
  panel: PanelRef;
  panelCount: number;
  inverter: InverterRef;
  systemKw: number;
  inverterCount?: number;
  config?: Partial<BosConfig>;
}): { strings: StringArrangement; warnings: BosWarning[] } {
  const config = resolveBosConfig(params.config);
  const warnings: BosWarning[] = [];
  const count = Math.max(1, Math.floor(params.panelCount));
  const invN = Math.max(1, Math.floor(params.inverterCount ?? 1));
  const panel = panelElectrical(params.panel, config);
  const inv = inverterElectrical(params.inverter, config);

  const maxSeries = Math.max(1, Math.floor((inv.maxDcVoltage * config.vocHeadroom) / panel.voc));
  const minSeries = Math.max(1, Math.ceil(inv.mpptMinV / panel.vmp));
  let panelsPerString = Math.round(((inv.mpptMinV + inv.mpptMaxV) / 2) / panel.vmp);
  panelsPerString = Math.min(maxSeries, Math.max(minSeries, panelsPerString));
  if (minSeries > maxSeries) {
    warnings.push({
      code: "string-voltage-impossible",
      severity: "error",
      message: `No valid string length: min ${minSeries} panels to stay in the MPPT window, max ${maxSeries} so Voc stays below ${inv.maxDcVoltage} V.`,
    });
    panelsPerString = maxSeries;
  }

  let stringCount = Math.max(1, Math.ceil(count / panelsPerString));
  // Prefer not leaving a short remainder string below minSeries.
  const remainder = count % panelsPerString;
  if (remainder > 0 && remainder < minSeries && stringCount > 1) {
    const alt = Math.ceil(count / stringCount);
    if (alt >= minSeries && alt <= maxSeries) panelsPerString = alt;
  }
  stringCount = Math.max(1, Math.ceil(count / panelsPerString));

  const vocString = panelsPerString * panel.voc;
  const vmpString = panelsPerString * panel.vmp;
  if (vocString > inv.maxDcVoltage + 1e-6) {
    warnings.push({
      code: "string-voc-over-limit",
      severity: "error",
      message: `String Voc ${vocString.toFixed(0)} V exceeds inverter max DC ${inv.maxDcVoltage} V (${panelsPerString} × ${panel.voc.toFixed(1)} V).`,
    });
  }
  if (vmpString < inv.mpptMinV - 1e-6 || vmpString > inv.mpptMaxV + 1e-6) {
    warnings.push({
      code: "string-vmp-outside-mppt",
      severity: "warning",
      message: `String Vmp ${vmpString.toFixed(0)} V is outside the MPPT window ${inv.mpptMinV}–${inv.mpptMaxV} V.`,
    });
  }

  const mpptTotal = inv.mpptCount * invN;
  const stringsPerMppt = Math.max(1, Math.ceil(stringCount / mpptTotal));
  if (stringsPerMppt > inv.maxStringsPerMppt + 1e-9) {
    warnings.push({
      code: "too-many-strings-per-mppt",
      severity: "error",
      message: `${stringsPerMppt} strings per MPPT exceeds the inverter limit of ${inv.maxStringsPerMppt}.`,
    });
  }
  if (panel.isc * stringsPerMppt > inv.mpptCurrentA + 1e-6) {
    warnings.push({
      code: "mppt-current-exceeded",
      severity: "error",
      message: `Parallel string current ${(panel.isc * stringsPerMppt).toFixed(1)} A exceeds MPPT input ${inv.mpptCurrentA} A.`,
    });
  }

  const arrayKw = params.systemKw;
  if (arrayKw > params.inverter.powerKw * invN * config.dcOversizingRatio + 1e-6) {
    warnings.push({
      code: "dc-oversized",
      severity: "warning",
      message: `Array ${arrayKw.toFixed(2)} kW is more than ${config.dcOversizingRatio}× inverter AC rating ${params.inverter.powerKw * invN} kW.`,
    });
  }

  // Reverse current from (N-1) parallel strings on one MPPT vs module fuse rating.
  const reverseA = Math.max(0, stringsPerMppt - 1) * panel.isc;
  const fusingRequired = reverseA > panel.maxFuse + 1e-6;

  const designDcCurrent = panel.isc * stringsPerMppt * config.dcCurrentDesignFactor;
  const acCurrent = inv.ratedAcA * invN;
  const designAcCurrent = acCurrent * config.breakerDesignFactor;

  return {
    strings: {
      panelCount: count,
      panelsPerString,
      stringCount,
      mpptCount: mpptTotal,
      stringsPerMppt,
      vocString,
      vmpString,
      iscString: panel.isc,
      impString: panel.imp,
      maxArrayVoltage: vocString,
      phase: inv.phase,
      acVoltage: inv.acVoltage,
      acCurrent,
      designDcCurrent,
      designAcCurrent,
      fusingRequired,
    },
    warnings,
  };
}

function line(partial: Omit<BosLine, "lineTotal" | "origin"> & { origin?: BosLineOrigin }): BosLine {
  const quantity = Math.max(0, Number.isFinite(partial.quantity) ? partial.quantity : 0);
  const unitPrice = Math.max(0, partial.unitPrice);
  return {
    ...partial,
    origin: partial.origin ?? "AUTO",
    quantity,
    unitPrice,
    lineTotal: Math.round(quantity * unitPrice * 100) / 100,
  };
}

function fromProduct(
  role: string,
  category: BosCategory,
  item: IndexedAccessory | null,
  quantity: number,
  reason: string,
  extra?: Partial<BosLine>
): BosLine {
  if (!item) {
    return line({
      id: role,
      role,
      category,
      productId: null,
      productSource: null,
      productName: extra?.productName ?? `Required: ${role}`,
      uom: extra?.uom ?? "pcs",
      quantity,
      unitPrice: 0,
      reason,
      warning: extra?.warning ?? `No suitable product in the catalog for ${role.replace(/-/g, " ")}.`,
      estimated: extra?.estimated,
    });
  }
  return line({
    id: role,
    role,
    category,
    productId: item.product.id,
    productSource: item.product.source,
    productName: item.product.name,
    uom: item.product.uom,
    quantity,
    unitPrice: item.product.sellingPrice,
    reason,
    estimated: extra?.estimated,
    warning: extra?.warning,
  });
}

export function calculateMountingRequirements(params: {
  panel: PanelRef;
  panelCount: number;
  roofType: RoofType;
  panelsPerRow: number;
  index: IndexedAccessory[];
  config: BosConfig;
}): { lines: BosLine[]; warnings: BosWarning[] } {
  const warnings: BosWarning[] = [];
  const lines: BosLine[] = [];
  const kit = params.index.find((item) => item.parsed.isCompleteMountingKit);
  if (kit) {
    const qty = Math.max(1, Math.ceil(params.panelCount / Math.max(1, params.panelsPerRow)));
    lines.push(
      fromProduct(
        "mounting-kit",
        "mounting",
        kit,
        qty,
        `Complete mounting kit covers the array (${params.panelCount} panels). Discrete rails/clamps are omitted to avoid double-counting.`
      )
    );
    return { lines, warnings };
  }

  const panel = panelElectrical(params.panel, params.config);
  const perRow = Math.max(1, Math.min(params.panelCount, Math.floor(params.panelsPerRow)));
  const rowCount = Math.max(1, Math.ceil(params.panelCount / perRow));
  const lastRow = params.panelCount - perRow * (rowCount - 1);
  const rowLengths: number[] = [];
  for (let r = 0; r < rowCount; r++) {
    const n = r === rowCount - 1 ? lastRow : perRow;
    rowLengths.push(
      n * panel.widthM + Math.max(0, n - 1) * params.config.panelGapM + 2 * params.config.railEndOverhangM
    );
  }
  const typicalRow = Math.max(...rowLengths);
  // Each panel row has `railsPerRow` independent rail runs (typically 2).
  const runCount = rowCount * params.config.railsPerRow;
  const railPlan = pickRailPlan(params.index, typicalRow, runCount);

  let mid = 0;
  let end = 0;
  for (let r = 0; r < rowCount; r++) {
    const n = r === rowCount - 1 ? lastRow : perRow;
    mid += Math.max((n - 1) * 2, 0);
    end += 4;
  }

  const spacing = mountingSpacingM(params.roofType, params.config);
  const totalRailLength = typicalRow * runCount;
  const mountingPoints = Math.max(runCount, Math.ceil(totalRailLength / spacing));

  const usedPlan = railPlan;
  if (!usedPlan) {
    warnings.push({
      code: "missing-rail",
      severity: "error",
      message: `Need ~${(typicalRow * runCount).toFixed(1)} m of rail across ${rowCount} rows × ${params.config.railsPerRow} rails. No rail product in the catalog.`,
    });
    lines.push(
      fromProduct(
        "rail",
        "mounting",
        null,
        Math.ceil(typicalRow * runCount),
        `${rowCount} rows × ${params.config.railsPerRow} rails × ${typicalRow.toFixed(2)} m row length.`,
        { uom: "m", productName: "Solar rail" }
      )
    );
  } else {
    const len = usedPlan.rail.parsed.lengthM ?? 0;
    lines.push(
      fromProduct(
        "rail",
        "mounting",
        usedPlan.rail,
        usedPlan.totalSections,
        `${rowCount} rows × ${params.config.railsPerRow} rails. Row length ${typicalRow.toFixed(2)} m (${perRow} panels × ${panel.widthM} m + gaps + overhang). ${usedPlan.sectionsPerRow} × ${len} m sections per run.`
      )
    );
    if (usedPlan.totalSplices > 0) {
      lines.push(
        fromProduct(
          "rail-splice",
          "mounting",
          pickFirst(params.index, "splice"),
          usedPlan.totalSplices,
          `${usedPlan.sectionsPerRow} sections − 1 independent run, × ${runCount} runs.`
        )
      );
    }
  }

  const midProduct = pickFirst(params.index, "mid-clamp");
  if (!midProduct && mid > 0) {
    warnings.push({
      code: "missing-mid-clamp",
      severity: "warning",
      message: `Need ${mid} mid clamps but the catalog has none — priced as an editable estimate.`,
    });
  }
  lines.push(
    fromProduct(
      "mid-clamp",
      "mounting",
      midProduct,
      mid,
      `${rowCount} rows: Σ (panels_in_row − 1) × 2 = ${mid}.`,
      { estimated: !midProduct }
    )
  );
  const endProduct = pickFirst(params.index, "end-clamp");
  if (!endProduct) {
    warnings.push({
      code: "missing-end-clamp",
      severity: "warning",
      message: `Need ${end} end clamps but the catalog has none — priced as an editable estimate.`,
    });
  }
  lines.push(
    fromProduct(
      "end-clamp",
      "mounting",
      endProduct,
      end,
      `4 end clamps × ${rowCount} rows = ${end}.`,
      { estimated: !endProduct }
    )
  );
  const foot = pickFirst(params.index, "l-foot") ?? pickFirst(params.index, "hook");
  if (!foot) {
    warnings.push({
      code: "missing-roof-attachment",
      severity: "warning",
      message: `Need ${mountingPoints} roof attachments (L-feet / hooks) but the catalog has none — priced as an editable estimate.`,
    });
  }
  lines.push(
    fromProduct(
      "roof-hook",
      "mounting",
      foot,
      mountingPoints,
      `ceil(total rail ${totalRailLength.toFixed(1)} m / ${spacing} m ${params.roofType.toLowerCase()} spacing) = ${mountingPoints}.`,
      { productName: foot ? undefined : "Roof hook / L-foot", estimated: !foot }
    )
  );

  return { lines, warnings };
}

export function calculateDCWiring(params: {
  strings: StringArrangement;
  inputs: BosInputs;
  index: IndexedAccessory[];
  config: BosConfig;
}): { lines: BosLine[]; warnings: BosWarning[] } {
  const { strings, inputs, index, config } = params;
  const warnings: BosWarning[] = [];
  const lines: BosLine[] = [];
  const oneWay = Math.max(1, inputs.dcRouteLengthM);
  const coresNeeded = strings.stringCount * 2;
  const rawLength = oneWay * coresNeeded;
  const lengthM = rawLength * config.cableLengthAllowance;
  const vdLengthM = oneWay * config.cableLengthAllowance;
  const designA = strings.iscString * config.dcCurrentDesignFactor;

  const cable = pickCable({
    index,
    kind: "pv-cable",
    requiredA: designA,
    lengthM,
    voltageDropLengthM: vdLengthM,
    operatingVoltage: strings.vmpString,
    phase: 1,
    config,
  });
  if (!cable) {
    warnings.push({
      code: "missing-pv-cable",
      severity: "error",
      message: `Need ${designA.toFixed(1)} A PV cable over a ${oneWay} m one-way run (${Math.ceil(lengthM)} m total). No catalog size meets ampacity and ${config.maxVoltageDropPct * 100}% voltage drop.`,
    });
    lines.push(
      fromProduct(
        "pv-cable",
        "dc_wiring",
        null,
        Math.ceil(lengthM),
        `${strings.stringCount} strings × ${oneWay} m route × 2 conductors × ${config.cableLengthAllowance} allowance.`,
        { uom: "m", productName: "PV cable", estimated: true }
      )
    );
  } else {
    const twin = cable.item.parsed.cores === 2;
    const qtyLength = twin
      ? Math.max(1, Math.ceil(oneWay * strings.stringCount * config.cableLengthAllowance - 1e-9))
      : cable.quantity;
    const qty = cable.asRolls
      ? Math.max(1, Math.ceil((twin ? oneWay * strings.stringCount * config.cableLengthAllowance : lengthM) / (cable.item.parsed.rollMeters ?? 100)))
      : qtyLength;
    lines.push(
      fromProduct(
        "pv-cable",
        "dc_wiring",
        cable.item,
        qty,
        `${strings.stringCount} strings × ${oneWay} m estimated inverter-to-array distance × ${twin ? "twin-core (pos+neg in one sheath)" : "positive + negative"} × ${config.cableLengthAllowance} routing allowance. Selected ${cable.mm2} mm² for ${designA.toFixed(1)} A string current and ≤${config.maxVoltageDropPct * 100}% drop.`,
        { estimated: true }
      )
    );
  }

  const mc4 = pickFirst(index, "mc4");
  const mc4Qty = /pair/i.test(mc4?.product.uom ?? "") ? strings.stringCount : strings.stringCount * 2;
  lines.push(
    fromProduct(
      "mc4",
      "dc_wiring",
      mc4,
      mc4Qty,
      `${strings.stringCount} string homeruns × ${/pair/i.test(mc4?.product.uom ?? "") ? "1 pair" : "2 connectors (pos+neg)"} at the inverter/combiner end. Module leads are assumed pre-fitted.`,
      { productName: "MC4 connector" }
    )
  );

  if (strings.stringsPerMppt >= 2 && strings.stringsPerMppt < config.combinerMinParallelStrings) {
    const branch =
      index.find(
        (item) =>
          (item.parsed.kind === "t-branch" || item.parsed.kind === "y-connector") &&
          new RegExp(`${strings.stringsPerMppt}\\s*(to|in)\\s*1`, "i").test(item.product.name)
      ) ?? pickFirst(index, "t-branch") ?? pickFirst(index, "y-connector");
    lines.push(
      fromProduct(
        "t-branch",
        "dc_wiring",
        branch,
        strings.mpptCount,
        `${strings.stringsPerMppt} parallel strings per MPPT × ${strings.mpptCount} MPPT inputs — external combining before the inverter.`,
        { productName: `${strings.stringsPerMppt}-to-1 PV branch connector` }
      )
    );
  }

  return { lines, warnings };
}

export function calculateDCProtection(params: {
  strings: StringArrangement;
  inverter: InverterRef;
  index: IndexedAccessory[];
  config: BosConfig;
}): { lines: BosLine[]; warnings: BosWarning[] } {
  const { strings, inverter, index, config } = params;
  const warnings: BosWarning[] = [];
  const lines: BosLine[] = [];
  const inv = inverterElectrical(inverter, config);

  const needIsolator = config.alwaysRecommendArrayDcIsolator || !inv.hasDcIsolator;
  if (needIsolator) {
    const isolator = pickFirst(index, "isolator");
    lines.push(
      fromProduct(
        "dc-isolator",
        "dc_protection",
        isolator,
        1,
        inv.hasDcIsolator
          ? "External array isolator in addition to the inverter-integrated disconnect."
          : "Grid-tie / string inverter has no integrated DC isolator — array disconnect required.",
        { productName: "PV isolation switch" }
      )
    );
  }

  const needDcBreaker = strings.stringsPerMppt >= 2 || strings.stringCount > strings.mpptCount;
  if (needDcBreaker) {
    const brk = pickNextCurrent(index, strings.designDcCurrent, {
      kind: "dc-breaker",
      minVoltageV: strings.maxArrayVoltage,
      poles: 2,
    });
    if (!brk) {
      warnings.push({
        code: "missing-dc-breaker",
        severity: "error",
        message: `Required: ${Math.ceil(strings.designDcCurrent)} A DC breaker at ≥ ${strings.maxArrayVoltage.toFixed(0)} V. No catalog device meets both ratings.`,
      });
    }
    lines.push(
      fromProduct(
        "dc-breaker",
        "dc_protection",
        brk,
        1,
        `Design DC current = ${strings.iscString.toFixed(1)} A Isc × ${strings.stringsPerMppt} parallel × ${config.dcCurrentDesignFactor} = ${strings.designDcCurrent.toFixed(1)} A. Next catalog rating selected; voltage ≥ ${strings.maxArrayVoltage.toFixed(0)} V string Voc.`,
        { productName: `${Math.ceil(strings.designDcCurrent)}A 2P DC breaker` }
      )
    );
  }

  if (config.alwaysRecommendDcSpd) {
    const spd = pickSpd(index, "dc-spd", strings.maxArrayVoltage);
    if (!spd) {
      warnings.push({
        code: "missing-dc-spd",
        severity: "error",
        message: `Required DC SPD rated ≥ ${strings.maxArrayVoltage.toFixed(0)} V. No suitable catalog SPD (will not substitute a lower-voltage device).`,
      });
    }
    lines.push(
      fromProduct(
        "dc-spd",
        "dc_protection",
        spd,
        1,
        `Array max Voc ${strings.maxArrayVoltage.toFixed(0)} V. SPD voltage rating must be ≥ that value.`,
        { productName: "DC SPD" }
      )
    );
  }

  if (strings.fusingRequired) {
    const fuse = pickFirst(index, "fused-connector");
    lines.push(
      fromProduct(
        "string-fuse",
        "dc_protection",
        fuse,
        strings.stringCount,
        `Parallel strings on one MPPT can backfeed ${((strings.stringsPerMppt - 1) * strings.iscString).toFixed(1)} A — reverse current exceeds the module series-fuse rating, so each string is fused.`,
        { productName: "PV string fuse / fused MC4" }
      )
    );
  }

  if (strings.stringsPerMppt >= config.combinerMinParallelStrings) {
    const needed = Math.max(strings.stringCount, strings.stringsPerMppt);
    const box = pickCombiner(index, needed);
    if (!box) {
      warnings.push({
        code: "missing-combiner",
        severity: "error",
        message: `Required: combiner box with ≥ ${needed} string inputs. No catalog combiner covers that count — will not substitute a smaller box.`,
      });
    }
    lines.push(
      fromProduct(
        "combiner",
        "dc_protection",
        box,
        1,
        `${strings.stringCount} strings / ${strings.mpptCount} MPPT (${strings.stringsPerMppt} parallel per MPPT). External combining required; selected ≥ ${needed} inputs.`,
        { productName: `${needed}-input PV combiner` }
      )
    );
  }

  return { lines, warnings };
}

export function calculateACWiring(params: {
  strings: StringArrangement;
  inputs: BosInputs;
  index: IndexedAccessory[];
  config: BosConfig;
}): { lines: BosLine[]; warnings: BosWarning[] } {
  const { strings, inputs, index, config } = params;
  const warnings: BosWarning[] = [];
  const lengthM = Math.max(1, inputs.acRouteLengthM) * config.cableLengthAllowance;
  const cable = pickCable({
    index,
    kind: "ac-cable",
    requiredA: strings.designAcCurrent,
    lengthM: Math.max(1, inputs.acRouteLengthM) * config.cableLengthAllowance,
    operatingVoltage: strings.acVoltage,
    phase: strings.phase,
    config,
  });
  const lines: BosLine[] = [];
  if (!cable) {
    warnings.push({
      code: "missing-ac-cable",
      severity: "error",
      message: `Need ${strings.designAcCurrent.toFixed(1)} A AC cable for a ${strings.phase === 3 ? "three-phase" : "single-phase"} ${strings.acVoltage} V run. No catalog size meets ampacity and voltage drop.`,
    });
    lines.push(
      fromProduct(
        "ac-cable",
        "ac_wiring",
        null,
        Math.ceil(lengthM),
        `Inverter output ${strings.acCurrent.toFixed(1)} A × ${config.breakerDesignFactor} design factor. ${inputs.acRouteLengthM} m estimated run.`,
        { uom: "m", productName: "AC cable", estimated: true }
      )
    );
  } else {
    lines.push(
      fromProduct(
        "ac-cable",
        "ac_wiring",
        cable.item,
        cable.quantity,
        `${strings.phase === 3 ? "3-phase" : "1-phase"} ${strings.acVoltage} V. Inverter max output ${strings.acCurrent.toFixed(1)} A; design ${strings.designAcCurrent.toFixed(1)} A. ${inputs.acRouteLengthM} m estimated run × ${config.cableLengthAllowance} allowance. Selected ${cable.mm2} mm².`,
        { estimated: true }
      )
    );
  }
  return { lines, warnings };
}

export function calculateACProtection(params: {
  strings: StringArrangement;
  inverterCount: number;
  index: IndexedAccessory[];
  config: BosConfig;
}): { lines: BosLine[]; warnings: BosWarning[] } {
  const { strings, index, config } = params;
  const warnings: BosWarning[] = [];
  const poles = strings.phase === 3 ? 3 : 2;
  const brk = pickNextCurrent(index, strings.designAcCurrent, {
    kind: "ac-breaker",
    minVoltageV: strings.acVoltage,
    poles,
  }) ?? pickNextCurrent(index, strings.designAcCurrent, { kind: "ac-breaker" });

  const poleNote =
    brk?.parsed.poles != null && brk.parsed.poles !== poles
      ? ` Needed ${poles}P; closest catalog device is ${brk.parsed.poles}P.`
      : "";

  const lines: BosLine[] = [];
  if (!brk) {
    warnings.push({
      code: "missing-ac-breaker",
      severity: "error",
      message: `Required: ${Math.ceil(strings.designAcCurrent)}A ${poles}P AC breaker. Database has no device at or above that rating — will not substitute a smaller breaker.`,
    });
  }
  lines.push(
    fromProduct(
      "ac-breaker",
      "ac_protection",
      brk,
      Math.max(1, params.inverterCount),
      `Inverter max output ${strings.acCurrent.toFixed(1)} A × ${config.breakerDesignFactor} = ${strings.designAcCurrent.toFixed(1)} A required. Next catalog rating selected (${poles}P ${strings.phase === 3 ? "three-phase" : "single-phase"}).${poleNote}`,
      { productName: `${Math.ceil(strings.designAcCurrent)}A ${poles}P AC breaker` }
    )
  );

  if (config.alwaysRecommendAcSpd) {
    const spd = pickSpd(index, "ac-spd", strings.acVoltage);
    lines.push(
      fromProduct(
        "ac-spd",
        "ac_protection",
        spd,
        1,
        `${strings.phase === 3 ? "Three-phase" : "Single-phase"} ${strings.acVoltage} V AC surge protection at the inverter output / distribution board.`,
        { productName: "AC SPD" }
      )
    );
  }
  return { lines, warnings };
}

export function calculateGrounding(params: {
  panelCount: number;
  rowCount: number;
  inputs: BosInputs;
  index: IndexedAccessory[];
  config: BosConfig;
}): { lines: BosLine[]; warnings: BosWarning[] } {
  const { panelCount, rowCount, inputs, index, config } = params;
  const lines: BosLine[] = [];
  lines.push(
    fromProduct(
      "grounding-clip",
      "grounding",
      pickFirst(index, "grounding-clip"),
      Math.max(1, Math.round(panelCount * config.groundingClipsPerPanel)),
      `${config.groundingClipsPerPanel} bonding clip per module × ${panelCount} panels.`
    )
  );
  lines.push(
    fromProduct(
      "grounding-lug",
      "grounding",
      pickFirst(index, "grounding-lug"),
      Math.max(1, rowCount * config.groundingLugsPerRow),
      `${config.groundingLugsPerRow} lug per rail row × ${rowCount} rows.`
    )
  );
  lines.push(
    fromProduct(
      "grounding-rod",
      "grounding",
      pickFirst(index, "grounding-rod"),
      config.groundingRods,
      `${config.groundingRods} earth electrode for the array / inverter ground.`
    )
  );
  const earthLen = Math.ceil(Math.max(1, inputs.earthRouteLengthM) * config.cableLengthAllowance);
  const earth = pickCable({
    index,
    kind: "earth-cable",
    requiredA: 20,
    lengthM: earthLen,
    operatingVoltage: 230,
    phase: 1,
    config,
  });
  lines.push(
    fromProduct(
      "earth-cable",
      "grounding",
      earth?.item ?? null,
      earth?.quantity ?? earthLen,
      `${inputs.earthRouteLengthM} m estimated earth run × ${config.cableLengthAllowance} allowance.`,
      { estimated: true, productName: "Earthing cable", uom: "m" }
    )
  );
  return { lines, warnings: [] };
}

export function mergeBosLines(generated: BosLine[], previous: BosLine[] | undefined): BosLine[] {
  if (!previous?.length) return generated;
  const genById = new Map(generated.map((l) => [l.id, l]));
  const merged: BosLine[] = [];
  const consumed = new Set<string>();

  for (const prev of previous) {
    if (prev.origin === "MANUAL") {
      merged.push(prev);
      consumed.add(prev.id);
      continue;
    }
    const next = genById.get(prev.id);
    if (!next) {
      if (prev.origin === "AUTO_MODIFIED") merged.push(prev);
      continue;
    }
    consumed.add(prev.id);
    if (prev.origin === "AUTO") {
      merged.push(next);
      continue;
    }
    const changed =
      prev.productId !== next.productId || Math.abs(prev.quantity - next.quantity) > 1e-6;
    merged.push({
      ...prev,
      origin: "AUTO_MODIFIED",
      suggestedQuantity: next.quantity,
      suggestedProductId: next.productId,
      suggestedProductName: next.productName,
      suggestedReason: next.reason,
      warning: changed
        ? `Recommended quantity/product changed (${next.quantity} × ${next.productName}). Your override is kept.`
        : prev.warning,
    });
  }

  for (const next of generated) {
    if (!consumed.has(next.id)) merged.push(next);
  }
  return merged;
}

function rowCountFrom(panelCount: number, panelsPerRow: number): number {
  const perRow = Math.max(1, Math.min(panelCount, Math.floor(panelsPerRow)));
  return Math.max(1, Math.ceil(panelCount / perRow));
}

export function generateBOSRecommendations(params: BosEngineInput): BosRecommendation {
  const config = resolveBosConfig(params.config);
  const inputs = defaultBosInputs(params.inputs);
  const index = indexAccessories(params.accessories ?? []);
  const warnings: BosWarning[] = [];

  const { strings, warnings: stringWarnings } = calculatePVStrings({
    panel: params.panel,
    panelCount: params.panelCount,
    inverter: params.inverter,
    systemKw: params.systemKw,
    inverterCount: inputs.inverterCount,
    config,
  });
  warnings.push(...stringWarnings);

  const mounting = calculateMountingRequirements({
    panel: params.panel,
    panelCount: params.panelCount,
    roofType: params.roofType,
    panelsPerRow: inputs.panelsPerRow,
    index,
    config,
  });
  const dcW = calculateDCWiring({ strings, inputs, index, config });
  const dcP = calculateDCProtection({ strings, inverter: params.inverter, index, config });
  const acW = calculateACWiring({ strings, inputs, index, config });
  const acP = calculateACProtection({
    strings,
    inverterCount: inputs.inverterCount,
    index,
    config,
  });
  const gnd = calculateGrounding({
    panelCount: params.panelCount,
    rowCount: rowCountFrom(params.panelCount, inputs.panelsPerRow),
    inputs,
    index,
    config,
  });

  warnings.push(
    ...mounting.warnings,
    ...dcW.warnings,
    ...dcP.warnings,
    ...acW.warnings,
    ...acP.warnings,
    ...gnd.warnings
  );

  const generated = [
    ...mounting.lines,
    ...dcW.lines,
    ...dcP.lines,
    ...acW.lines,
    ...acP.lines,
    ...gnd.lines,
  ].filter((l) => {
    if (l.quantity <= 0) return false;
    const suppressed = new Set(inputs.suppressedRoles ?? []);
    return !suppressed.has(l.id) && !suppressed.has(l.role);
  });

  const lines = mergeBosLines(generated, params.previousLines);
  const sellingTotal = Math.round(lines.reduce((sum, l) => sum + l.lineTotal, 0) * 100) / 100;

  return { inputs, lines, warnings, strings, sellingTotal };
}

export const BOS_CATEGORY_LABEL: Record<BosCategory, string> = {
  mounting: "Mounting System",
  dc_wiring: "DC Wiring",
  dc_protection: "DC Protection",
  ac_wiring: "AC Wiring",
  ac_protection: "AC Protection",
  grounding: "Grounding / Earthing",
  other: "Other Accessories",
};

export const BOS_CATEGORY_ORDER: BosCategory[] = [
  "mounting",
  "dc_wiring",
  "dc_protection",
  "ac_wiring",
  "ac_protection",
  "grounding",
  "other",
];
