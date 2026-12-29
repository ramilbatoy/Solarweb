import type { EstimateResult } from "@/types";
import { formatCurrency, formatKw, formatKwh, formatYears } from "@/utils/format";
import type { ProposalPdfMeta } from "@/lib/pdf/proposal-meta";
import { sanitizePdfText } from "@/lib/pdf/text";

function pdfCurrency(n: number): string {
  return sanitizePdfText(formatCurrency(n));
}

function pdfYears(years: number | null): string {
  return sanitizePdfText(formatYears(years));
}

export interface GenerateProposalPdfOptions {
  generatedAt?: Date;
  isCustomized?: boolean;
  projectId?: string;
  variant?: "standard" | "client";
}

export async function generateProposalPdf(
  result: EstimateResult,
  options: GenerateProposalPdfOptions = {}
): Promise<Buffer> {
  const { renderToBuffer } = await import("@react-pdf/renderer");
  const { ProposalDocument } = await import("./proposal-document");

  const meta: ProposalPdfMeta = {
    generatedAt: options.generatedAt ?? new Date(),
    isCustomized: options.isCustomized ?? !!result.tuned,
    projectId: options.projectId,
    variant: options.variant ?? "standard",
  };

  const buffer = await renderToBuffer(
    ProposalDocument({
      result,
      meta,
      formatCurrency: pdfCurrency,
      formatKw,
      formatKwh,
      formatYears: pdfYears,
    })
  );

  return Buffer.from(buffer);
}
