"use client";

import { useState } from "react";
import type { EstimateResult } from "@/types";
import { Button } from "@/components/ui/button";
import { Download, Loader2, Printer, Share2, Bookmark } from "lucide-react";
import { useSession } from "next-auth/react";

interface ResultsActionsProps {
  result: EstimateResult;
  projectId: string;
  /** True when the live proposal differs from the initial estimate. */
  isCustomized?: boolean;
}

export function ResultsActions({ result, projectId, isCustomized = false }: ResultsActionsProps) {
  const { data: session } = useSession();
  const [downloading, setDownloading] = useState<"standard" | "client" | null>(null);

  const handlePrint = () => window.print();

  const handleShare = async () => {
    const url = `${window.location.origin}/calculator/results/${projectId}`;
    if (navigator.share) {
      await navigator.share({ title: "Solar Proposal", url });
    } else {
      await navigator.clipboard.writeText(url);
    }
  };

  const handlePdf = async (variant: "standard" | "client" = "standard") => {
    setDownloading(variant);
    try {
      const res = await fetch(`/api/v1/reports/${projectId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          results: result,
          isCustomized: isCustomized || !!result.tuned,
          variant,
        }),
      });
      if (!res.ok) {
        handlePrint();
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        variant === "client"
          ? `solar-proposal-client-${projectId.slice(0, 8)}.pdf`
          : `solar-proposal-${projectId.slice(0, 8)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      handlePrint();
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="flex flex-wrap gap-2 no-print">
      <Button variant="outline" size="sm" onClick={handlePrint}>
        <Printer className="h-4 w-4" /> Print
      </Button>
      <Button variant="outline" size="sm" onClick={() => handlePdf("standard")} disabled={!!downloading}>
        {downloading === "standard" ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> PDF…
          </>
        ) : (
          <>
            <Download className="h-4 w-4" /> PDF
          </>
        )}
      </Button>
      <Button variant="outline" size="sm" onClick={() => handlePdf("client")} disabled={!!downloading}>
        {downloading === "client" ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> PDF Client…
          </>
        ) : (
          <>
            <Download className="h-4 w-4" /> PDF Client
          </>
        )}
      </Button>
      <Button variant="outline" size="sm" onClick={handleShare}>
        <Share2 className="h-4 w-4" /> Share
      </Button>
      {session && (
        <Button variant="solar" size="sm" asChild>
          <a href="/dashboard/projects">
            <Bookmark className="h-4 w-4" /> Saved
          </a>
        </Button>
      )}
    </div>
  );
}
