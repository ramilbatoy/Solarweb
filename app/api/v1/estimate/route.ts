import { NextResponse } from "next/server";
import { z } from "zod";
import { calculatorInputSchema } from "@/features/calculator/schemas/calculatorSchema";
import { runEstimateAsync } from "@/lib/solar/estimate-server";
import { resolveRequestPricingMode } from "@/lib/pricing/request-mode";
import type { CalculatorInputs } from "@/types";
import type { ComponentOverrides } from "@/lib/solar/estimate";

const bosLineSchema = z.object({
  id: z.string(),
  role: z.string(),
  category: z.enum([
    "mounting",
    "dc_wiring",
    "dc_protection",
    "ac_wiring",
    "ac_protection",
    "grounding",
    "other",
  ]),
  productId: z.string().nullable(),
  productSource: z.enum(["mounting", "cable"]).nullable(),
  productName: z.string(),
  uom: z.string(),
  quantity: z.number().min(0).max(100000),
  unitPrice: z.number().min(0),
  lineTotal: z.number(),
  reason: z.string(),
  origin: z.enum(["AUTO", "AUTO_MODIFIED", "MANUAL"]),
  estimated: z.boolean().optional(),
  warning: z.string().optional(),
  suggestedQuantity: z.number().optional(),
  suggestedProductId: z.string().nullable().optional(),
  suggestedProductName: z.string().optional(),
  suggestedReason: z.string().optional(),
  compatibilityStatus: z.enum(["compatible", "incompatible", "unverified"]).optional(),
  verificationRequired: z.boolean().optional(),
});

const overridesSchema = z
  .object({
    panelId: z.string().optional(),
    panelCount: z.number().int().positive().max(200).optional(),
    inverterId: z.string().optional(),
    batteryId: z.string().optional(),
    batteryCount: z.number().int().positive().max(50).optional(),
    bosInputs: z
      .object({
        dcRouteLengthM: z.number().positive().max(500).optional(),
        acRouteLengthM: z.number().positive().max(500).optional(),
        earthRouteLengthM: z.number().positive().max(500).optional(),
        panelsPerRow: z.number().int().positive().max(40).optional(),
        inverterCount: z.number().int().positive().max(20).optional(),
        panelOrientation: z.enum(["portrait", "landscape"]).optional(),
        minAmbientTempC: z.number().min(-20).max(40).optional(),
        suppressedRoles: z.array(z.string().max(80)).max(80).optional(),
      })
      .optional(),
    bosLines: z.array(bosLineSchema).optional(),
  })
  .optional();

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = calculatorInputSchema.parse(body);
    const overrides = overridesSchema.parse(body.overrides) as ComponentOverrides | undefined;
    const mode = await resolveRequestPricingMode(request);
    const result = await runEstimateAsync(parsed as CalculatorInputs, undefined, overrides, mode);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
