import Link from "next/link";
import { GlassCard } from "@/components/ui/glass-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/utils/format";
import { loadCatalog, loadCalculatorConstants } from "@/lib/db/estimate-context";
import { buildSolarPackages } from "@/lib/solar/packages";

export const metadata = {
  title: "Solar Packages",
  description: "Pre-defined solar setups for common Philippine home sizes with live catalog pricing.",
};

export default async function PackagesPage() {
  const [catalog, constants] = await Promise.all([
    loadCatalog(),
    loadCalculatorConstants(),
  ]);
  const packages = buildSolarPackages(catalog, constants);

  return (
    <div className="container mx-auto px-4 py-16">
      <div className="text-center mb-12">
        <h1 className="text-3xl font-bold">Solar Packages</h1>
        <p className="text-muted-foreground mt-2 max-w-2xl mx-auto">
          Pre-defined setups for common Philippine home sizes. Prices use current catalog SRP
          for panels, inverters, and optional batteries — updated from our product database.
        </p>
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {packages.map((pkg) => (
          <GlassCard key={pkg.id} className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">{pkg.name}</h2>
              <Badge variant="solar">{pkg.voltage}V</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{pkg.description}</p>
            <ul className="text-sm space-y-1.5">
              <li>
                {pkg.panelCount}× {pkg.panelBrand} {pkg.panelWattage}W
                <span className="text-muted-foreground"> ({formatCurrency(pkg.panelUnitPrice)} each)</span>
              </li>
              <li>
                {pkg.inverterBrand} {pkg.inverterModel}
                <span className="text-muted-foreground"> ({pkg.inverterPowerKw} kW {pkg.inverterType})</span>
              </li>
              {pkg.batteryOption ? (
                <li className="text-muted-foreground">
                  + {pkg.batteryOption.label} backup optional
                </li>
              ) : (
                <li>LiFePO4 battery optional</li>
              )}
            </ul>
            <div className="space-y-1">
              <p className="font-semibold text-solar">
                From {formatCurrency(pkg.estimatedCost, true)}
              </p>
              {pkg.batteryOption && (
                <p className="text-xs text-muted-foreground">
                  With 4h backup: {formatCurrency(pkg.batteryOption.totalWithBattery, true)}
                </p>
              )}
            </div>
            <Button variant="outline" className="w-full" asChild>
              <Link href={`/calculator?preset=${pkg.systemKw}`}>Customize This Package</Link>
            </Button>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
