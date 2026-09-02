import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/utils/format";
import { Plus, FolderOpen, FileText } from "lucide-react";
import type { EstimateResult } from "@/types";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  let projects: { id: string; title: string; updatedAt: Date; results: unknown }[] = [];
  try {
    projects = await prisma.project.findMany({
      where: { userId: session.user.id },
      orderBy: { updatedAt: "desc" },
      take: 5,
    });
  } catch {
    // DB unavailable
  }

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Welcome, {session.user.name ?? "there"}</h1>
          <p className="text-muted-foreground">Manage your solar projects</p>
        </div>
        <Button variant="solar" asChild>
          <Link href="/calculator"><Plus className="h-4 w-4" /> New Project</Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <GlassCard className="p-6">
          <FolderOpen className="h-8 w-8 text-solar mb-2" />
          <p className="text-2xl font-bold">{projects.length}</p>
          <p className="text-sm text-muted-foreground">Saved Projects</p>
        </GlassCard>
        <GlassCard className="p-6">
          <FileText className="h-8 w-8 text-solar mb-2" />
          <p className="text-2xl font-bold">—</p>
          <p className="text-sm text-muted-foreground">PDF Reports</p>
        </GlassCard>
        <GlassCard className="p-6">
          <p className="text-2xl font-bold text-savings">Free</p>
          <p className="text-sm text-muted-foreground">Current Plan</p>
        </GlassCard>
      </div>

      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Recent Projects</h2>
          <Link href="/dashboard/projects" className="text-sm text-solar hover:underline">View all</Link>
        </div>
        {projects.length === 0 ? (
          <GlassCard className="p-8 text-center text-muted-foreground">
            No saved projects yet.{" "}
            <Link href="/calculator" className="text-solar hover:underline">Start a calculation</Link>
          </GlassCard>
        ) : (
          <div className="space-y-3">
            {projects.map((p) => {
              const results = p.results as unknown as EstimateResult;
              return (
                <Link key={p.id} href={`/dashboard/projects/${p.id}`}>
                  <GlassCard className="p-4 hover:border-solar/50 transition-colors">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-medium">{p.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {results?.systemSizeKw?.toFixed(1)} kW · {formatCurrency(results?.savings?.monthly ?? 0)}/mo savings
                        </p>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {new Date(p.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                  </GlassCard>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
