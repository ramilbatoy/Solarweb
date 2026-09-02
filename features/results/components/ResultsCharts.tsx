"use client";

import dynamic from "next/dynamic";
import type { EstimateResult } from "@/types";
import { Skeleton } from "@/components/ui/skeleton";

const ChartsInner = dynamic(
  () => import("./ChartsInner").then((m) => m.ChartsInner),
  { ssr: false, loading: () => <Skeleton className="h-80 w-full rounded-xl" /> }
);

export function ResultsCharts({ result }: { result: EstimateResult }) {
  return <ChartsInner result={result} />;
}
