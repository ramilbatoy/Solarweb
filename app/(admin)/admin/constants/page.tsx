import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { MarketingHeader } from "@/components/layout/MarketingHeader";
import { GlassCard } from "@/components/ui/glass-card";
import { Badge } from "@/components/ui/badge";
import { loadCalculatorConstants } from "@/lib/db/estimate-context";
import Link from "next/link";

export default async function AdminConstantsPage() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") redirect("/dashboard");

  const constants = await loadCalculatorConstants();
  const entries = Object.entries(constants).map(([key, value]) => ({
    key,
    value: String(value),
  }));

  return (
    <div className="flex min-h-screen flex-col">
      <MarketingHeader />
      <div className="container mx-auto px-4 py-8">
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">← Admin</Link>
        <div className="flex items-center gap-3 mt-4 mb-2">
          <h1 className="text-2xl font-bold">Calculator Constants</h1>
          <Badge variant="savings">Live from DB</Badge>
        </div>
        <p className="text-sm text-muted-foreground mb-6">
          These values power the estimate engine. Update via Prisma seed, Studio, or SQL — cache refreshes every 5 minutes.
        </p>
        <div className="grid gap-3 md:grid-cols-2 max-w-2xl">
          {entries.map((c) => (
            <GlassCard key={c.key} className="p-4 flex justify-between">
              <span className="text-sm font-mono text-muted-foreground">{c.key}</span>
              <span className="font-medium">{c.value}</span>
            </GlassCard>
          ))}
        </div>
      </div>
    </div>
  );
}
