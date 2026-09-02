"use client";

import Link from "next/link";
import { HelpCircle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface EducationalTooltipProps {
  term: string;
  explanation: string;
  learnMoreSlug?: string;
}

export function EducationalTooltip({ term, explanation, learnMoreSlug }: EducationalTooltipProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1 text-left underline decoration-dotted underline-offset-4 hover:text-solar transition-colors"
        >
          {term}
          <HelpCircle className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs bg-popover text-popover-foreground border shadow-md p-3">
        <p className="text-sm">{explanation}</p>
        {learnMoreSlug && (
          <Link
            href={`/learn/${learnMoreSlug}`}
            className="mt-2 block text-xs text-solar hover:underline"
          >
            Learn more →
          </Link>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
