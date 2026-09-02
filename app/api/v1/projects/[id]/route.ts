import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { auth } from "@/lib/auth";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const project = await prisma.project.findFirst({
      where: { OR: [{ id }, { shareToken: id }] },
    });
    if (project) {
      return NextResponse.json({
        ...project,
        results: project.results,
      });
    }
  } catch {
    // fall through
  }

  return NextResponse.json({ id, results: null }, { status: 404 });
}

/**
 * Persist an updated configuration (e.g. a tuned proposal) back onto a project
 * so PDFs, shares, and reloads reflect the customized system.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const body = await request.json();
    const { results, inputs, title } = body;

    const project = await prisma.project.findFirst({
      where: { OR: [{ id }, { shareToken: id }] },
    });
    if (!project) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    // Owned projects may only be edited by their owner; anonymous projects are
    // editable by anyone who holds the (unguessable) id / share token.
    if (project.userId) {
      const session = await auth();
      if (session?.user?.id !== project.userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
      }
    }

    const updated = await prisma.project.update({
      where: { id: project.id },
      data: {
        ...(results !== undefined && { results }),
        ...(inputs !== undefined && { inputs }),
        ...(title !== undefined && { title }),
      },
    });
    return NextResponse.json({ ...updated, results: updated.results });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
