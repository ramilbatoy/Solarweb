import type { AIRecommendation } from "@/types";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { Sparkles } from "lucide-react";

export function AIRecommendationsList({
  recommendations,
}: {
  recommendations: AIRecommendation[];
}) {
  if (!recommendations.length) return null;

  return (
    <div className="rounded-xl border p-6">
      <div className="flex items-center gap-2 mb-4">
        <Sparkles className="h-5 w-5 text-solar" />
        <h2 className="text-lg font-semibold">AI Recommendations</h2>
      </div>
      <div className="space-y-4">
        {recommendations.map((rec) => (
          <div key={rec.id} className="rounded-lg border p-4 space-y-2">
            <div className="flex items-center gap-2">
              <Badge
                variant={rec.priority === "high" ? "solar" : "secondary"}
              >
                {rec.priority}
              </Badge>
              <h3 className="font-medium">{rec.title}</h3>
            </div>
            <p className="text-sm text-muted-foreground">{rec.reason}</p>
            <p className="text-sm text-savings">{rec.impact}</p>
            {rec.learnMoreSlug && (
              <Link
                href={`/learn/${rec.learnMoreSlug}`}
                className="text-xs text-solar hover:underline"
              >
                Learn more →
              </Link>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
