import { z } from "zod";

export const calculatorInputSchema = z.object({
  inputMode: z.enum(["bill", "kwh"]),
  clientName: z.string().trim().max(100).optional(),
  monthlyBill: z.number().min(500).max(100000).optional(),
  monthlyKwh: z.number().min(50).max(5000).optional(),
  utilityId: z.string().min(1),
  roofType: z.enum(["FLAT", "PITCHED", "METAL", "TILE", "CONCRETE"]),
  cityId: z.string().optional(),
  regionId: z.string().min(1),
  systemType: z.enum(["GRID_TIE", "HYBRID", "OFF_GRID"]),
  batteryPreference: z.enum(["none", "backup_4h", "backup_8h", "overnight"]),
  budgetMax: z.number().min(50000).max(5000000).optional(),
  appliances: z
    .array(
      z.object({
        name: z.string(),
        watts: z.number().positive(),
        hours: z.number().min(0).max(24),
      })
    )
    .optional(),
  netMetering: z.boolean().default(false),
});

export type CalculatorFormValues = z.infer<typeof calculatorInputSchema>;

export const wizardSteps = [
  { id: 1, title: "Energy Usage", description: "Client & monthly usage" },
  { id: 2, title: "Utility", description: "Your distribution utility" },
  { id: 3, title: "Roof", description: "Roof type" },
  { id: 4, title: "Location", description: "City and region" },
  { id: 5, title: "Power", description: "Grid connection type" },
  { id: 6, title: "Battery", description: "Backup preference" },
  { id: 7, title: "Budget", description: "Optional budget cap" },
] as const;

export const stepSchemas = [
  z.object({
    inputMode: z.enum(["bill", "kwh"]),
    clientName: z.string().trim().max(100).optional(),
    monthlyBill: z.number().min(500).max(100000).optional(),
    monthlyKwh: z.number().min(50).max(5000).optional(),
  }).refine(
    (d) => (d.inputMode === "bill" ? !!d.monthlyBill : !!d.monthlyKwh),
    { message: "Please enter your monthly bill or kWh usage" }
  ),
  z.object({ utilityId: z.string().min(1) }),
  z.object({ roofType: z.enum(["FLAT", "PITCHED", "METAL", "TILE", "CONCRETE"]) }),
  z.object({ regionId: z.string().min(1), cityId: z.string().optional() }),
  z.object({
    systemType: z.enum(["GRID_TIE", "HYBRID", "OFF_GRID"]),
    netMetering: z.boolean().default(false),
  }),
  z.object({ batteryPreference: z.enum(["none", "backup_4h", "backup_8h", "overnight"]) }),
  z.object({ budgetMax: z.number().min(50000).max(5000000).optional() }),
];
