import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { auth } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const session = await auth();
    const { title, inputs, results } = body;

    try {
      const project = await prisma.project.create({
        data: {
          title: title ?? "Solar Estimate",
          inputs,
          results,
          userId: session?.user?.id,
        },
      });
      return NextResponse.json(project);
    } catch {
      const id = crypto.randomUUID();
      return NextResponse.json({
        id,
        shareToken: id,
        title: title ?? "Solar Estimate",
        inputs,
        results,
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const projects = await prisma.project.findMany({
      where: { userId: session.user.id },
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json(projects);
  } catch {
    return NextResponse.json([]);
  }
}
