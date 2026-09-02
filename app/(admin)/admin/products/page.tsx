import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { CATALOG_FALLBACK } from "@/lib/catalog/fallback";
import { MarketingHeader } from "@/components/layout/MarketingHeader";
import { GlassCard } from "@/components/ui/glass-card";
import { formatCurrency } from "@/utils/format";
import Link from "next/link";

export default async function AdminProductsPage() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") redirect("/dashboard");

  let panels = CATALOG_FALLBACK.panels;
  let inverters = CATALOG_FALLBACK.inverters;
  let batteries = CATALOG_FALLBACK.batteries;

  try {
    const [p, i, b] = await Promise.all([
      prisma.panel.findMany(),
      prisma.inverter.findMany(),
      prisma.battery.findMany(),
    ]);
    if (p.length) panels = p.map((x) => ({ ...x, pricePhp: Number(x.pricePhp), wattage: x.wattage, specs: x.specs as Record<string, unknown> }));
    if (i.length) inverters = i.map((x) => ({ ...x, pricePhp: Number(x.pricePhp), powerKw: x.powerKw, voltage: x.voltage, type: x.type, specs: x.specs as Record<string, unknown> }));
    if (b.length) batteries = b.map((x) => ({ ...x, pricePhp: Number(x.pricePhp), capacityKwh: x.capacityKwh, chemistry: x.chemistry, voltage: x.voltage, specs: x.specs as Record<string, unknown> }));
  } catch {
    // use fallback
  }

  return (
    <div className="flex min-h-screen flex-col">
      <MarketingHeader />
      <div className="container mx-auto px-4 py-8 space-y-8">
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">← Admin</Link>
        <h1 className="text-2xl font-bold">Product Catalog</h1>

        <section>
          <h2 className="font-semibold mb-3">Solar Panels ({panels.length})</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {panels.map((p) => (
              <GlassCard key={p.id} className="p-4 text-sm">
                <p className="font-medium">{p.brand} {p.model}</p>
                <p className="text-muted-foreground">{p.wattage}W · {formatCurrency(p.pricePhp)}</p>
              </GlassCard>
            ))}
          </div>
        </section>

        <section>
          <h2 className="font-semibold mb-3">Inverters ({inverters.length})</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {inverters.map((i) => (
              <GlassCard key={i.id} className="p-4 text-sm">
                <p className="font-medium">{i.brand} {i.model}</p>
                <p className="text-muted-foreground">{i.powerKw}kW · {i.voltage}V · {formatCurrency(i.pricePhp)}</p>
              </GlassCard>
            ))}
          </div>
        </section>

        <section>
          <h2 className="font-semibold mb-3">Batteries ({batteries.length})</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {batteries.map((b) => (
              <GlassCard key={b.id} className="p-4 text-sm">
                <p className="font-medium">{b.brand} {b.model}</p>
                <p className="text-muted-foreground">{b.capacityKwh}kWh · {formatCurrency(b.pricePhp)}</p>
              </GlassCard>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
