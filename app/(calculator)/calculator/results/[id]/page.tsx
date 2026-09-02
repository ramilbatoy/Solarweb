"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ResultsDashboard } from "@/features/results/components/ResultsDashboard";
import { useCalculatorStore } from "@/features/calculator/store/calculatorStore";
import { Skeleton } from "@/components/ui/skeleton";
import type { EstimateResult } from "@/types";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";

export default function ResultsPage() {
  const params = useParams();
  const id = params.id as string;
  const storeResult = useCalculatorStore((s) => s.result);
  const [result, setResult] = useState<EstimateResult | null>(storeResult);
  const [loading, setLoading] = useState(!storeResult);

  useEffect(() => {
    if (storeResult) {
      setResult(storeResult);
      setLoading(false);
      return;
    }

    async function load() {
      const sessionData = sessionStorage.getItem(`estimate-${id}`);
      if (sessionData) {
        setResult(JSON.parse(sessionData));
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(`/api/v1/projects/${id}`);
        if (res.ok) {
          const project = await res.json();
          if (project.results) {
            setResult(project.results as unknown as EstimateResult);
          }
        }
      } catch {
        // ignore
      }
      setLoading(false);
    }

    load();
  }, [id, storeResult]);

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8 space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  if (!result) {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <p className="text-muted-foreground">Results not found.</p>
        <Link href="/calculator" className="text-solar hover:underline mt-2 inline-block">
          Start a new calculation
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-mesh-gradient">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 no-print">
          <BrandLogo heightClass="h-10 sm:h-12" />
          <Link
            href="/calculator"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground no-print"
          >
            <ArrowLeft className="h-4 w-4" /> New calculation
          </Link>
        </div>
        <ResultsDashboard result={result} projectId={id} />
      </div>
    </div>
  );
}
