import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { GlassCard } from "@/components/ui/glass-card";
import { formatCurrency } from "@/utils/format";
import type { EstimateResult } from "@/types";

export default async function ProjectsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  let projects: { id: string; title: string; updatedAt: Date; results: unknown; shareToken: string }[] = [];
  try {
    projects = await prisma.project.findMany({
      where: { userId: session.user.id },
      orderBy: { updatedAt: "desc" },
    });
  } catch {
    // DB unavailable
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">Saved Projects</h1>
      {projects.length === 0 ? (
        <GlassCard className="p-8 text-center text-muted-foreground">
          No projects saved. <Link href="/calculator" className="text-solar hover:underline">Create one</Link>
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {projects.map((p) => {
            const results = p.results as unknown as EstimateResult;
            return (
              <GlassCard key={p.id} className="p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <Link href={`/dashboard/projects/${p.id}`} className="font-medium hover:text-solar">
                      {p.title}
                    </Link>
                    <p className="text-sm text-muted-foreground mt-1">
                      {results?.systemSizeKw?.toFixed(1)} kW · {results?.panelCount} panels ·{" "}
                      {formatCurrency(results?.financial?.totalCost ?? 0, true)}
                    </p>
                  </div>
                  <div className="flex gap-2 text-sm">
                    <Link href={`/calculator/results/${p.id}`} className="text-solar hover:underline">
                      View
                    </Link>
                    <Link href={`/calculator/results/${p.shareToken}`} className="text-muted-foreground hover:underline">
                      Share
                    </Link>
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
