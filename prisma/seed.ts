import { PrismaClient } from "@prisma/client";
import { UTILITY_SEED, REGION_SEED, CITY_COORDS } from "../config/utilities";
import { CATALOG_FALLBACK } from "../lib/catalog/fallback";
import { CALCULATOR_DEFAULTS } from "../config/constants";
import { LEARNING_ARTICLES } from "../features/learning/content";
import { hashPassword } from "../lib/auth/password";
import { seedPriceListCatalog } from "../lib/catalog/import";

const prisma = new PrismaClient();

/** True once any product carries the workbook source tag. */
async function hasWorkbookCatalog(): Promise<boolean> {
  const [panels, inverters, batteries] = await Promise.all([
    prisma.panel.findMany({ select: { specs: true } }),
    prisma.inverter.findMany({ select: { specs: true } }),
    prisma.battery.findMany({ select: { specs: true } }),
  ]);
  return [...panels, ...inverters, ...batteries].some(
    (row) =>
      !!row.specs &&
      typeof row.specs === "object" &&
      (row.specs as { source?: unknown }).source === "updated.xlsx"
  );
}

async function main() {
  console.log("Seeding database...");

  const adminHash = await hashPassword("Neoboy1985");
  await prisma.user.upsert({
    where: { username: "admin" },
    update: {
      passwordHash: adminHash,
      role: "ADMIN",
      name: "Administrator",
      email: "admin@solarweb.local",
    },
    create: {
      username: "admin",
      email: "admin@solarweb.local",
      name: "Administrator",
      passwordHash: adminHash,
      role: "ADMIN",
    },
  });
  console.log("Default admin user ready (username: admin)");

  const userHash = await hashPassword("User12345");
  await prisma.user.upsert({
    where: { username: "user" },
    update: {
      passwordHash: userHash,
      role: "USER",
      name: "Regular User",
      email: "user@solarweb.local",
    },
    create: {
      username: "user",
      email: "user@solarweb.local",
      name: "Regular User",
      passwordHash: userHash,
      role: "USER",
    },
  });
  console.log("Default regular user ready (username: user)");

  // The curated PDF price list only bootstraps an empty catalog. Once the
  // workbook has been imported it is the authoritative source, and re-seeding
  // the PDF list would re-create every product the workbook renamed.
  if (await hasWorkbookCatalog()) {
    console.log("Price list catalog: skipped (workbook catalog already imported)");
  } else {
    const priceListResult = await seedPriceListCatalog(prisma);
    console.log(
      `Price list catalog: ${priceListResult.created} created, ${priceListResult.updated} updated`
    );
  }

  for (const u of UTILITY_SEED) {
    await prisma.distributionUtility.upsert({
      where: { shortCode: u.shortCode },
      update: {
        ratePerKwh: u.ratePerKwh,
        exportCredit: u.exportCredit,
        fixedMonthlyCharge: u.fixedMonthlyCharge,
      },
      create: {
        name: u.name,
        shortCode: u.shortCode,
        region: u.region,
        ratePerKwh: u.ratePerKwh,
        exportCredit: u.exportCredit,
        fixedMonthlyCharge: u.fixedMonthlyCharge,
      },
    });
  }

  for (const r of REGION_SEED) {
    const region = await prisma.region.upsert({
      where: { name: r.name },
      update: { psh: r.psh },
      create: { name: r.name, psh: r.psh },
    });

    for (const cityName of r.cities) {
      const coords = CITY_COORDS[cityName];
      await prisma.city.upsert({
        where: { name_regionId: { name: cityName, regionId: region.id } },
        update: { lat: coords?.lat ?? null, lng: coords?.lng ?? null },
        create: {
          name: cityName,
          regionId: region.id,
          lat: coords?.lat ?? null,
          lng: coords?.lng ?? null,
        },
      });
    }
  }

  // The offline-fallback products only bootstrap an empty catalog. Once real
  // products exist, seeding them again would resurrect rows that catalog
  // reconciliation deliberately merged into their workbook equivalents.
  const [panelCount, inverterCount, batteryCount] = await Promise.all([
    prisma.panel.count(),
    prisma.inverter.count(),
    prisma.battery.count(),
  ]);

  for (const panel of panelCount > 0 ? [] : CATALOG_FALLBACK.panels) {
    const efficiency =
      typeof (panel.specs as { efficiency?: number })?.efficiency === "number"
        ? (panel.specs as { efficiency: number }).efficiency
        : 22.5;
    const namedPanel = await prisma.panel.findUnique({
      where: { brand_model: { brand: panel.brand, model: panel.model } },
    });
    if (namedPanel) continue;
    await prisma.panel.upsert({
      where: { id: panel.id },
      update: {},
      create: {
        id: panel.id,
        brand: panel.brand,
        model: panel.model,
        wattage: panel.wattage,
        efficiency,
        pricePhp: panel.pricePhp,
        supplierPrice: 0,
        tier: "tier1",
        specs: (panel.specs ?? {}) as object,
      },
    });
  }

  for (const inv of inverterCount > 0 ? [] : CATALOG_FALLBACK.inverters) {
    const namedInverter = await prisma.inverter.findUnique({
      where: { brand_model: { brand: inv.brand, model: inv.model } },
    });
    if (namedInverter) continue;
    await prisma.inverter.upsert({
      where: { id: inv.id },
      update: {},
      create: {
        id: inv.id,
        brand: inv.brand,
        model: inv.model,
        type: inv.type,
        powerKw: inv.powerKw,
        voltage: inv.voltage,
        pricePhp: inv.pricePhp,
        supplierPrice: 0,
        specs: (inv.specs ?? {}) as object,
      },
    });
  }

  for (const bat of batteryCount > 0 ? [] : CATALOG_FALLBACK.batteries) {
    const namedBattery = await prisma.battery.findUnique({
      where: { brand_model: { brand: bat.brand, model: bat.model } },
    });
    if (namedBattery) continue;
    await prisma.battery.upsert({
      where: { id: bat.id },
      update: {},
      create: {
        id: bat.id,
        brand: bat.brand,
        model: bat.model,
        capacityKwh: bat.capacityKwh,
        chemistry: bat.chemistry,
        voltage: bat.voltage,
        pricePhp: bat.pricePhp,
        supplierPrice: 0,
        specs: (bat.specs ?? {}) as object,
      },
    });
  }

  for (const [key, value] of Object.entries(CALCULATOR_DEFAULTS)) {
    await prisma.calculatorConstant.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
  }

  for (const article of LEARNING_ARTICLES) {
    await prisma.learningArticle.upsert({
      where: { slug: article.slug },
      update: { title: article.title, excerpt: article.excerpt, content: article.content },
      create: {
        slug: article.slug,
        title: article.title,
        excerpt: article.excerpt,
        content: article.content,
        publishedAt: new Date(),
      },
    });
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
