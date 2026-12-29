import type { BosAccessoryRef, BosCompatibilityStatus, BosLine, StringArrangement } from "@/types/bos";
import { coversCurrent, parseAccessory } from "@/lib/bos/parse";

export interface CompatibilityResult {
  status: BosCompatibilityStatus;
  warning?: string;
}

const ROLE_KINDS: Record<string, string[]> = {
  rail: ["rail"],
  "rail-splice": ["splice"],
  "mid-clamp": ["mid-clamp"],
  "end-clamp": ["end-clamp"],
  "roof-hook": ["l-foot", "hook"],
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
  "ac-isolator": ["ac-isolator"],
  rcd: ["rcd", "rcbo"],
  "grounding-clip": ["grounding-clip"],
  "grounding-lug": ["grounding-lug"],
  "grounding-rod": ["grounding-rod"],
  "earth-cable": ["earth-cable", "ac-cable"],
};

export function assessBosProductCompatibility(params: {
  role: string;
  product: BosAccessoryRef;
  strings?: StringArrangement | null;
}): CompatibilityResult {
  const parsed = parseAccessory(params.product);
  const expected = ROLE_KINDS[params.role];
  if (expected && !expected.includes(parsed.kind) && params.role !== "manual") {
    return {
      status: "incompatible",
      warning: `${params.product.name} is classified as ${parsed.kind.replace(/-/g, " ")}, not a ${params.role.replace(/-/g, " ")}.`,
    };
  }

  const strings = params.strings;
  if (!strings) {
    return { status: "unverified", warning: "String data is unavailable, so this selection is unverified." };
  }

  if (params.role === "dc-breaker" || params.role === "dc-isolator") {
    if (parsed.currentRatingsA.length && !coversCurrent(parsed, strings.designDcCurrent)) {
      return {
        status: "incompatible",
        warning: `${params.product.name} is below the DC design current ${strings.designDcCurrent.toFixed(1)} A.`,
      };
    }
    if (parsed.voltageV != null && parsed.voltageV + 1e-9 < strings.maxArrayVoltage) {
      return {
        status: "incompatible",
        warning: `${params.product.name} is rated ${parsed.voltageV} V, below cold string Voc ${strings.maxArrayVoltage.toFixed(0)} V.`,
      };
    }
    if (!parsed.currentRatingsA.length || parsed.voltageV == null) {
      return {
        status: "unverified",
        warning: `${params.product.name} is missing a readable current or voltage rating. Confirm the datasheet before quoting.`,
      };
    }
  }

  if (params.role === "ac-breaker" || params.role === "ac-isolator" || params.role === "rcd") {
    if (parsed.currentRatingsA.length && !coversCurrent(parsed, strings.designAcCurrent)) {
      return {
        status: "incompatible",
        warning: `${params.product.name} is below the AC design current ${strings.designAcCurrent.toFixed(1)} A.`,
      };
    }
    if (parsed.voltageV != null && parsed.voltageV + 1e-9 < strings.acVoltage) {
      return {
        status: "incompatible",
        warning: `${params.product.name} is rated ${parsed.voltageV} V, below AC system voltage ${strings.acVoltage} V.`,
      };
    }
    const poles = strings.phase === 3 ? 3 : 2;
    if (parsed.poles != null && parsed.poles !== poles && params.role === "ac-breaker") {
      return {
        status: "incompatible",
        warning: `${params.product.name} is ${parsed.poles}P; this ${strings.phase === 3 ? "three-phase" : "single-phase"} circuit needs ${poles}P.`,
      };
    }
    if (!parsed.currentRatingsA.length) {
      return {
        status: "unverified",
        warning: `${params.product.name} has no readable current rating. Confirm the datasheet before quoting.`,
      };
    }
  }

  if (params.role === "dc-spd") {
    if (parsed.voltageV != null && parsed.voltageV + 1e-9 < strings.maxArrayVoltage) {
      return {
        status: "incompatible",
        warning: `${params.product.name} is rated ${parsed.voltageV} V, below cold string Voc ${strings.maxArrayVoltage.toFixed(0)} V.`,
      };
    }
    if (parsed.voltageV == null) {
      return {
        status: "unverified",
        warning: `${params.product.name} has no readable DC voltage rating. Confirm Ucpv before quoting.`,
      };
    }
  }

  if (params.role === "ac-spd") {
    if (parsed.voltageV != null && parsed.voltageV + 1e-9 < strings.acVoltage) {
      return {
        status: "incompatible",
        warning: `${params.product.name} is rated ${parsed.voltageV} V, below AC system voltage ${strings.acVoltage} V.`,
      };
    }
  }

  return { status: "compatible" };
}

export function applyCompatibilityToLine(
  line: BosLine,
  product: BosAccessoryRef | null,
  strings?: StringArrangement | null
): BosLine {
  if (!product) return line;
  const result = assessBosProductCompatibility({ role: line.role, product, strings });
  if (result.status === "compatible") {
    return { ...line, compatibilityStatus: "compatible" };
  }
  return {
    ...line,
    compatibilityStatus: result.status,
    warning: result.warning ?? line.warning,
    verificationRequired: true,
  };
}
