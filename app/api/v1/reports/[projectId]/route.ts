import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { generateProposalPdf } from "@/lib/pdf/generate";
import type { EstimateResult } from "@/types";

interface ReportBody {
  results?: EstimateResult;
  isCustomized?: boolean;
  variant?: "standard" | "client";
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await params;

  let body: ReportBody = {};
  try {
    body = (await request.json()) as ReportBody;
  } catch {
    // No JSON body — fall back to stored project.
  }

  let result: EstimateResult | null = body.results ?? null;
  const isCustomized = body.isCustomized ?? !!result?.tuned;
  const variant = body.variant === "client" ? "client" : "standard";

  if (!result) {
    try {
      const project = await prisma.project.findFirst({
        where: { OR: [{ id: projectId }, { shareToken: projectId }] },
      });
      if (project?.results) {
        result = project.results as unknown as EstimateResult;
      }
    } catch {
      // use fallback
    }
  }

  if (!result) {
    return NextResponse.json(
      { error: "No proposal data. Open your results page and try again." },
      { status: 404 }
    );
  }

  try {
    const pdfBuffer = await generateProposalPdf(result, {
      projectId,
      isCustomized,
      generatedAt: new Date(),
      variant,
    });
    const filename =
      variant === "client"
        ? `solar-proposal-client-${projectId.slice(0, 8)}.pdf`
        : `solar-proposal-${projectId.slice(0, 8)}.pdf`;
    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "PDF generation failed" }, { status: 500 });
  }
}
