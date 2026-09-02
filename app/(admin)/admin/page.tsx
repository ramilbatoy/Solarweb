import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { MarketingHeader } from "@/components/layout/MarketingHeader";
import { prisma } from "@/lib/db";
import { UTILITY_SEED } from "@/config/utilities";
import { GlassCard } from "@/components/ui/glass-card";

export default async function AdminPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "ADMIN") redirect("/dashboard");

  let utilityCount: number = UTILITY_SEED.length;
  let panelCount = 0;
  try {
    utilityCount = await prisma.distributionUtility.count();
    panelCount = await prisma.panel.count();
  } catch {
    // DB unavailable
  }

  const sections = [
    { href: "/admin/products", title: "Products", desc: "Panels, inverters, batteries", count: panelCount },
    { href: "/admin/rates", title: "Electricity Rates", desc: "DU rates and export credits", count: utilityCount },
    { href: "/admin/constants", title: "Calculator Constants", desc: "PSH, performance ratio, defaults", count: "—" },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <MarketingHeader />
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-6">Admin Dashboard</h1>
        <div className="grid gap-4 md:grid-cols-3">
          {sections.map((s) => (
            <Link key={s.href} href={s.href}>
              <GlassCard className="p-6 hover:border-solar/50 transition-colors h-full">
                <h2 className="font-semibold">{s.title}</h2>
                <p className="text-sm text-muted-foreground mt-1">{s.desc}</p>
                <p className="text-2xl font-bold text-solar mt-4">{s.count}</p>
              </GlassCard>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
