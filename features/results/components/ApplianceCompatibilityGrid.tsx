import type { ApplianceCompatibility } from "@/types";
import { CheckCircle2, XCircle } from "lucide-react";

export function ApplianceCompatibilityGrid({
  compatibility,
}: {
  compatibility: ApplianceCompatibility[];
}) {
  return (
    <div className="rounded-xl border p-6">
      <h2 className="text-lg font-semibold mb-4">Appliance Compatibility</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {compatibility.map((app) => (
          <div
            key={app.name}
            className="flex items-start gap-3 rounded-lg border p-3"
          >
            {app.compatible ? (
              <CheckCircle2 className="h-5 w-5 text-savings shrink-0" />
            ) : (
              <XCircle className="h-5 w-5 text-destructive shrink-0" />
            )}
            <div>
              <p className="font-medium text-sm">{app.name}</p>
              <p className="text-xs text-muted-foreground">{app.watts}W — {app.note}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
