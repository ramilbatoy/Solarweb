import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { invalidateEstimateCaches } from "@/lib/db/estimate-context";

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { shortCode, ratePerKwh, exportCredit, fixedMonthlyCharge } = body;

    if (!shortCode) {
      return NextResponse.json({ error: "shortCode required" }, { status: 400 });
    }

    const utility = await prisma.distributionUtility.update({
      where: { shortCode },
      data: {
        ...(ratePerKwh !== undefined && { ratePerKwh }),
        ...(exportCredit !== undefined && { exportCredit }),
        ...(fixedMonthlyCharge !== undefined && { fixedMonthlyCharge }),
        effectiveDate: new Date(),
      },
    });

    invalidateEstimateCaches();

    return NextResponse.json({
      shortCode: utility.shortCode,
      ratePerKwh: Number(utility.ratePerKwh),
      exportCredit: Number(utility.exportCredit),
      fixedMonthlyCharge: Number(utility.fixedMonthlyCharge),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Update failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
