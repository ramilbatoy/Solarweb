import { describe, expect, it } from "vitest";
import { PDFParse } from "pdf-parse";
import { generateProposalPdf } from "@/lib/pdf/generate";
import { runEstimate } from "@/lib/solar/estimate";
import { applyClientViewMarkup } from "@/lib/solar/client-view";
import { CATALOG_FALLBACK } from "@/lib/catalog/fallback";
import type { CalculatorInputs } from "@/types";

const inputs: CalculatorInputs = {
  inputMode: "bill",
  monthlyBill: 5500,
  utilityId: "MERALCO",
  roofType: "METAL",
  regionId: "Metro Manila",
  systemType: "HYBRID",
  batteryPreference: "backup_8h",
  netMetering: true,
  clientName: "Juan Dela Cruz",
};

async function pdfText(buffer: Buffer): Promise<{ text: string; pages: number }> {
  const parser = new PDFParse({ data: buffer });
  const result = await parser.getText();
  await parser.destroy();
  return { text: result.text, pages: result.total ?? result.pages?.length ?? 0 };
}

describe("client proposal PDF", () => {
  it("is one page and keeps only the total installed cost", async () => {
    const result = applyClientViewMarkup(runEstimate(inputs, CATALOG_FALLBACK));
    const buffer = await generateProposalPdf(
      { ...result, tuned: true, clientView: true },
      { variant: "client", isCustomized: true, projectId: "clientpdf1" }
    );
    const { text, pages } = await pdfText(buffer);

    const compact = text.replace(/\s+/g, " ");
    expect(pages).toBe(1);
    expect(compact).toMatch(/Total installed cost/i);
    expect(compact).toMatch(/Bill of Materials/i);
    expect(compact).toMatch(/Prepared for\s*Juan Dela Cruz/);
    expect(compact).not.toMatch(/CUSTOMIZED CONFIGURATION/i);
    expect(compact).not.toMatch(/Client Proposal Snapshot/i);
    expect(compact).not.toMatch(/Consumption/i);
    expect(compact).not.toMatch(/Battery preference/i);
    expect(compact).not.toMatch(/System size/i);
    expect(compact).not.toMatch(/Daily production/i);
    expect(compact).not.toMatch(/Est\. backup/i);
    expect(compact).not.toMatch(/\bSRP\b/);
    expect(compact).not.toMatch(/Hardware subtotal/i);
    expect(compact).not.toMatch(/Installation & BOS/i);
    expect(compact).not.toMatch(/Page 2 of 2/);
    expect(compact).not.toMatch(/Financial Snapshot/i);
  });

  it("leaves the standard proposal PDF unchanged", async () => {
    const result = runEstimate(inputs, CATALOG_FALLBACK);
    const buffer = await generateProposalPdf(result, { projectId: "standard1" });
    const { text, pages } = await pdfText(buffer);
    const compact = text.replace(/\s+/g, " ");

    expect(pages).toBeGreaterThan(1);
    expect(compact).toMatch(/Hardware subtotal/i);
    expect(compact).toMatch(/\bSRP\b/);
    expect(compact).toMatch(/Page 2 of 2/);
  });
});
