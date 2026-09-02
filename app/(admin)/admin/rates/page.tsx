import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { UTILITY_SEED } from "@/config/utilities";
import { MarketingHeader } from "@/components/layout/MarketingHeader";
import { GlassCard } from "@/components/ui/glass-card";
import Link from "next/link";

export default async function AdminRatesPage() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") redirect("/dashboard");

  let utilities: {
    name: string;
    shortCode: string;
    ratePerKwh: number;
    exportCredit: number;
    region: string;
  }[] = UTILITY_SEED.map((u) => ({
    name: u.name,
    shortCode: u.shortCode,
    ratePerKwh: u.ratePerKwh,
    exportCredit: u.exportCredit,
    region: u.region,
  }));

  try {
    const dbUtilities = await prisma.distributionUtility.findMany({ orderBy: { name: "asc" } });
    if (dbUtilities.length) {
      utilities = dbUtilities.map((u) => ({
        name: u.name,
        shortCode: u.shortCode,
        ratePerKwh: Number(u.ratePerKwh),
        exportCredit: Number(u.exportCredit),
        region: u.region,
      }));
    }
  } catch {
    // use seed
  }

  return (
    <div className="flex min-h-screen flex-col">
      <MarketingHeader />
      <div className="container mx-auto px-4 py-8">
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">← Admin</Link>
        <h1 className="text-2xl font-bold mt-4 mb-6">Electricity Rates</h1>
        <div className="space-y-3">
          {utilities.map((u) => (
            <GlassCard key={u.shortCode} className="p-4 flex justify-between items-center">
              <div>
                <p className="font-medium">{u.name}</p>
                <p className="text-sm text-muted-foreground">{u.region}</p>
              </div>
              <div className="text-right text-sm">
                <p>₱{u.ratePerKwh}/kWh retail</p>
                <p className="text-muted-foreground">₱{u.exportCredit}/kWh export</p>
              </div>
            </GlassCard>
          ))}
        </div>
      </div>
    </div>
  );
}
