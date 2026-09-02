import { auth } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { ResultsDashboard } from "@/features/results/components/ResultsDashboard";
import type { EstimateResult } from "@/types";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { id } = await params;

  try {
    const project = await prisma.project.findFirst({
      where: { id, userId: session.user.id },
    });
    if (!project) notFound();
    return (
      <div className="container mx-auto px-4 py-8">
        <ResultsDashboard
          result={project.results as unknown as EstimateResult}
          projectId={project.id}
        />
      </div>
    );
  } catch {
    notFound();
  }
}
