/**
 * Import Angel Solar flyer products into the local catalog.
 *
 * Rules:
 * - Flyer amounts are supplier prices. Existing Angel markup is preserved:
 *   BOS accessories × 1.5, panels/inverters/batteries × 1.2.
 * - Match existing rows; never create a second copy of the same SKU.
 * - Do not invent DC MCB amp ratings from unreadable labels such as "2DA".
 * - Clamp / L-foot wrenches are tools and are not treated as installable hardware.
 *
 * Usage: npx tsx scripts/import-angel-flyer.ts
 */
import { Prisma, PrismaClient } from "@prisma/client";
import { catalogSku } from "../lib/catalog/normalize";

const prisma = new PrismaClient();
const SUPPLIER = "Angel Solar";
const PRICE_DATE = "angel.jpeg";
const BOS_MARKUP = 1.5;
const EQUIPMENT_MARKUP = 1.2;

type LogRow = { action: string; name: string; detail: string };

function money(n: number): number {
  return Math.round(n * 100) / 100;
}

function sellingFromSupplier(supplier: number, markup: number): number {
  return money(supplier * markup);
}

function asJson(value: Record<string, unknown>): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

async function upsertMounting(params: {
  name: string;
  kitType: string;
  supplierPrice: number;
  description: string;
  specs?: Record<string, unknown>;
  log: LogRow[];
}) {
  const sku = catalogSku(["mounting", params.name, "pcs", SUPPLIER]);
  const existing =
    (await prisma.mountingKit.findUnique({ where: { sku } })) ??
    (await prisma.mountingKit.findFirst({
      where: {
        name: { equals: params.name, mode: "insensitive" },
        supplier: SUPPLIER,
      },
    }));
  const sellingPrice = sellingFromSupplier(params.supplierPrice, BOS_MARKUP);
  const data = {
    name: params.name,
    sku: existing?.sku ?? sku,
    brand: SUPPLIER,
    description: params.description,
    uom: "pcs",
    kitType: params.kitType,
    sellingPrice,
    supplierPrice: params.supplierPrice,
    supplier: SUPPLIER,
    priceDate: PRICE_DATE,
    specs: asJson({
      ...(typeof existing?.specs === "object" && existing.specs ? (existing.specs as object) : {}),
      source: "angel.jpeg",
      priceDate: PRICE_DATE,
      ...(params.specs ?? {}),
    }),
    isActive: true,
  };
  if (existing) {
    if (
      Number(existing.supplierPrice) === params.supplierPrice &&
      Number(existing.sellingPrice) === sellingPrice &&
      existing.kitType === params.kitType
    ) {
      params.log.push({ action: "unchanged", name: params.name, detail: `supplier ${params.supplierPrice}` });
      return;
    }
    await prisma.mountingKit.update({ where: { id: existing.id }, data });
    params.log.push({
      action: "updated",
      name: params.name,
      detail: `supplier ${Number(existing.supplierPrice)} → ${params.supplierPrice}; selling ${Number(existing.sellingPrice)} → ${sellingPrice}`,
    });
    return;
  }
  await prisma.mountingKit.create({ data });
  params.log.push({
    action: "created",
    name: params.name,
    detail: `supplier ${params.supplierPrice}; selling ${sellingPrice}`,
  });
}

async function updateCableByName(params: {
  name: string;
  supplierPrice: number;
  log: LogRow[];
}) {
  const existing = await prisma.cable.findFirst({
    where: { name: params.name, supplier: SUPPLIER },
  });
  if (!existing) {
    params.log.push({ action: "missing", name: params.name, detail: "no Angel catalog row to update" });
    return;
  }
  const sellingPrice = sellingFromSupplier(params.supplierPrice, BOS_MARKUP);
  const prevSupplier = Number(existing.supplierPrice);
  const prevSelling = Number(existing.sellingPrice);
  if (prevSupplier === params.supplierPrice && prevSelling === sellingPrice) {
    params.log.push({ action: "unchanged", name: params.name, detail: `supplier ${params.supplierPrice}` });
    return;
  }
  await prisma.cable.update({
    where: { id: existing.id },
    data: {
      supplierPrice: params.supplierPrice,
      sellingPrice,
      priceDate: PRICE_DATE,
      specs: asJson({
        ...(typeof existing.specs === "object" && existing.specs ? (existing.specs as object) : {}),
        angelFlyerPrice: params.supplierPrice,
        priceDate: PRICE_DATE,
      }),
    },
  });
  params.log.push({
    action: "updated",
    name: params.name,
    detail: `supplier ${prevSupplier} → ${params.supplierPrice}; selling ${prevSelling} → ${sellingPrice}`,
  });
}

async function upsertCable(params: {
  name: string;
  cableType: string;
  supplierPrice: number;
  description: string;
  log: LogRow[];
}) {
  const sku = catalogSku(["cable", params.name, "pcs", SUPPLIER]);
  const existing =
    (await prisma.cable.findUnique({ where: { sku } })) ??
    (await prisma.cable.findFirst({
      where: { name: { equals: params.name, mode: "insensitive" }, supplier: SUPPLIER },
    }));
  const sellingPrice = sellingFromSupplier(params.supplierPrice, BOS_MARKUP);
  const data = {
    name: params.name,
    sku: existing?.sku ?? sku,
    brand: SUPPLIER,
    description: params.description,
    uom: "pcs",
    cableType: params.cableType,
    sellingPrice,
    supplierPrice: params.supplierPrice,
    supplier: SUPPLIER,
    priceDate: PRICE_DATE,
    specs: asJson({
      ...(typeof existing?.specs === "object" && existing.specs ? (existing.specs as object) : {}),
      source: "angel.jpeg",
      priceDate: PRICE_DATE,
    }),
    isActive: true,
  };
  if (existing) {
    if (Number(existing.supplierPrice) === params.supplierPrice && Number(existing.sellingPrice) === sellingPrice) {
      params.log.push({ action: "unchanged", name: params.name, detail: `supplier ${params.supplierPrice}` });
      return;
    }
    await prisma.cable.update({ where: { id: existing.id }, data });
    params.log.push({
      action: "updated",
      name: params.name,
      detail: `supplier ${Number(existing.supplierPrice)} → ${params.supplierPrice}; selling ${Number(existing.sellingPrice)} → ${sellingPrice}`,
    });
    return;
  }
  await prisma.cable.create({ data });
  params.log.push({
    action: "created",
    name: params.name,
    detail: `supplier ${params.supplierPrice}; selling ${sellingPrice}`,
  });
}

async function updateMountingByName(params: { name: string; supplierPrice: number; log: LogRow[] }) {
  const existing = await prisma.mountingKit.findFirst({
    where: { name: params.name, supplier: SUPPLIER },
  });
  if (!existing) {
    params.log.push({ action: "missing", name: params.name, detail: "no Angel catalog row to update" });
    return;
  }
  const sellingPrice = sellingFromSupplier(params.supplierPrice, BOS_MARKUP);
  const prevSupplier = Number(existing.supplierPrice);
  if (prevSupplier === params.supplierPrice && Number(existing.sellingPrice) === sellingPrice) {
    params.log.push({ action: "unchanged", name: params.name, detail: `supplier ${params.supplierPrice}` });
    return;
  }
  await prisma.mountingKit.update({
    where: { id: existing.id },
    data: {
      supplierPrice: params.supplierPrice,
      sellingPrice,
      priceDate: PRICE_DATE,
    },
  });
  params.log.push({
    action: "updated",
    name: params.name,
    detail: `supplier ${prevSupplier} → ${params.supplierPrice}; selling ${Number(existing.sellingPrice)} → ${sellingPrice}`,
  });
}

async function updateInverter(params: {
  brand: string;
  modelContains: string[];
  powerKw: number;
  type: string;
  supplierPrice: number;
  log: LogRow[];
}) {
  const rows = await prisma.inverter.findMany({
    where: { brand: params.brand, powerKw: params.powerKw, type: params.type, supplier: SUPPLIER },
  });
  const match = rows.find((row) =>
    params.modelContains.every((token) => row.model.toLowerCase().includes(token.toLowerCase()))
  );
  const label = `${params.brand} ${params.powerKw}kW ${params.type} ${params.modelContains.join(" ")}`;
  if (!match) {
    params.log.push({ action: "missing", name: label, detail: "no unique Angel inverter match" });
    return;
  }
  if (rows.filter((row) => params.modelContains.every((token) => row.model.toLowerCase().includes(token.toLowerCase()))).length !== 1) {
    params.log.push({ action: "skipped", name: label, detail: "ambiguous inverter match" });
    return;
  }
  const selling = sellingFromSupplier(params.supplierPrice, EQUIPMENT_MARKUP);
  const prev = Number(match.supplierPrice);
  if (prev === params.supplierPrice && Number(match.pricePhp) === selling) {
    params.log.push({ action: "unchanged", name: match.model, detail: `supplier ${params.supplierPrice}` });
    return;
  }
  await prisma.inverter.update({
    where: { id: match.id },
    data: { supplierPrice: params.supplierPrice, pricePhp: selling },
  });
  params.log.push({
    action: "updated",
    name: match.model,
    detail: `supplier ${prev} → ${params.supplierPrice}; selling ${Number(match.pricePhp)} → ${selling}`,
  });
}

async function upsertPanel(params: {
  brand: string;
  model: string;
  wattage: number;
  efficiency: number;
  supplierPrice: number;
  specs: Record<string, unknown>;
  log: LogRow[];
}) {
  const existing = await prisma.panel.findUnique({
    where: { brand_model: { brand: params.brand, model: params.model } },
  });
  const selling = sellingFromSupplier(params.supplierPrice, EQUIPMENT_MARKUP);
  const data = {
    brand: params.brand,
    model: params.model,
    wattage: params.wattage,
    efficiency: params.efficiency,
    pricePhp: selling,
    supplierPrice: params.supplierPrice,
    supplier: SUPPLIER,
    specs: asJson({ source: "angel.jpeg", priceDate: PRICE_DATE, ...params.specs }),
    isActive: true,
  };
  if (existing) {
    if (Number(existing.supplierPrice) === params.supplierPrice && Number(existing.pricePhp) === selling) {
      params.log.push({
        action: "unchanged",
        name: `${params.brand} ${params.model}`,
        detail: `supplier ${params.supplierPrice}`,
      });
      return;
    }
    await prisma.panel.update({ where: { id: existing.id }, data });
    params.log.push({
      action: "updated",
      name: `${params.brand} ${params.model}`,
      detail: `supplier ${Number(existing.supplierPrice)} → ${params.supplierPrice}; selling ${Number(existing.pricePhp)} → ${selling}`,
    });
    return;
  }
  await prisma.panel.create({ data });
  params.log.push({
    action: "created",
    name: `${params.brand} ${params.model}`,
    detail: `supplier ${params.supplierPrice}; selling ${selling}`,
  });
}

async function main() {
  const log: LogRow[] = [];

  await updateMountingByName({ name: "Aluminum Railing 2.4m", supplierPrice: 520, log });
  await updateMountingByName({ name: "Rail Splice", supplierPrice: 64, log });
  await updateMountingByName({ name: "Grounding Lug", supplierPrice: 38, log });
  await updateMountingByName({ name: "Grounding Clip", supplierPrice: 8, log });

  await upsertMounting({
    name: "Mid Clamp",
    kitType: "clamp",
    supplierPrice: 45,
    description: "Angel Solar mid clamp for framed PV modules on aluminum rail. Clamp range not printed on the flyer.",
    specs: { role: "mid-clamp" },
    log,
  });
  await upsertMounting({
    name: "End Clamp",
    kitType: "clamp",
    supplierPrice: 45,
    description: "Angel Solar end clamp for framed PV modules on aluminum rail. Clamp range not printed on the flyer.",
    specs: { role: "end-clamp" },
    log,
  });
  await upsertMounting({
    name: "L-Foot",
    kitType: "bracket",
    supplierPrice: 68,
    description: "Angel Solar L-foot roof attachment for aluminum rail. Roof type and included fastener not printed on the flyer.",
    specs: { role: "l-foot" },
    log,
  });

  const cableUpdates: Array<[string, number]> = [
    ["MC4-1000V", 46],
    ["DC SPD 20/40KA", 700],
    ["DC MCCB 2P 250A", 3200],
    ["Battery Cable 35mm", 550],
    ["Battery Cable 50mm", 650],
    ["PV DC CABLE 1x4mm WIRE", 4600],
    ["PV DC CABLE 1x6mm WIRE", 6600],
    ["PV DC CABLE 2x4mm WIRE", 9500],
    ["PV DC CABLE 2x6mm WIRE", 14800],
    ["CABLE & CONNECTOR - 1x4mm wire Black/Red", 4600],
    ["CABLE & CONNECTOR - 1x6mm wire Black/Red", 6600],
    ["CABLE & CONNECTOR - 2x4mm wire Black", 9500],
    ["CABLE & CONNECTOR - 2x6mm wire Black", 14800],
    ["ATS Automatic Transfer Switch 63A", 1600],
    ["ATS Automatic Transfer Switch 125A", 1800],
    ["ATS Automatic Transfer Switch 160A", 2500],
    ["ATS Automatic Transfer Switch 200A", 6000],
    ["ATS Automatic Transfer Switch 250A", 9500],
    ["Distribution Box - 8 WAYS", 700],
    ["Distribution Box - 12 WAYS", 1000],
    ["Distribution Box - 18 WAYS", 1200],
  ];
  for (const [name, price] of cableUpdates) {
    await updateCableByName({ name, supplierPrice: price, log });
  }

  await upsertCable({
    name: "ATS Automatic Transfer Switch 100A",
    cableType: "switch",
    supplierPrice: 1800,
    description: "Angel Solar ATS 100A. Poles and voltage not printed on the flyer.",
    log,
  });
  await upsertCable({
    name: "Distribution Box - 10 WAYS",
    cableType: "enclosure",
    supplierPrice: 900,
    description: "Angel Solar 10-way distribution box. IP rating not printed on the flyer.",
    log,
  });

  const inverterUpdates: Array<{
    brand: string;
    modelContains: string[];
    powerKw: number;
    type: string;
    supplierPrice: number;
  }> = [
    { brand: "Solis", modelContains: ["6kW Hybrid", "1PH"], powerKw: 6, type: "hybrid", supplierPrice: 50000 },
    { brand: "Solis", modelContains: ["8kW Hybrid", "1PH"], powerKw: 8, type: "hybrid", supplierPrice: 73000 },
    { brand: "Solis", modelContains: ["10kW Hybrid", "1PH"], powerKw: 10, type: "hybrid", supplierPrice: 85000 },
    { brand: "Solis", modelContains: ["12kW Hybrid", "1PH"], powerKw: 12, type: "hybrid", supplierPrice: 98000 },
    { brand: "Solis", modelContains: ["16kW Hybrid", "1PH"], powerKw: 16, type: "hybrid", supplierPrice: 113000 },
    { brand: "Solis", modelContains: ["9kW LV Hybrid", "3ph"], powerKw: 9, type: "hybrid", supplierPrice: 101000 },
    { brand: "Solis", modelContains: ["30kW LV Hybrid", "3ph"], powerKw: 30, type: "hybrid", supplierPrice: 240000 },
    { brand: "Solis", modelContains: ["60kW LV Hybrid", "3ph"], powerKw: 60, type: "hybrid", supplierPrice: 488000 },
    { brand: "Solis", modelContains: ["75kW LV Hybrid", "3ph"], powerKw: 75, type: "hybrid", supplierPrice: 560000 },
    { brand: "Solis", modelContains: ["125kW LV Hybrid", "3ph"], powerKw: 125, type: "hybrid", supplierPrice: 550000 },
    { brand: "Solis", modelContains: ["50kW HV Hybrid", "3ph"], powerKw: 50, type: "hybrid", supplierPrice: 310000 },
    { brand: "Solis", modelContains: ["6kW LV Grid-tie", "1ph"], powerKw: 6, type: "grid-tie", supplierPrice: 25000 },
    { brand: "Solis", modelContains: ["10kW LV Grid-tie", "1ph"], powerKw: 10, type: "grid-tie", supplierPrice: 39500 },
    { brand: "Solis", modelContains: ["50kW LV Grid-tie", "3ph"], powerKw: 50, type: "grid-tie", supplierPrice: 193000 },
    { brand: "Solis", modelContains: ["60kW LV Grid-tie", "3ph"], powerKw: 60, type: "grid-tie", supplierPrice: 202000 },
    { brand: "Solis", modelContains: ["75kW LV Grid-tie", "3ph"], powerKw: 75, type: "grid-tie", supplierPrice: 216000 },
    { brand: "Solis", modelContains: ["150kW LV Grid-tie", "3ph"], powerKw: 150, type: "grid-tie", supplierPrice: 255000 },
    { brand: "Solis", modelContains: ["200kW HV Grid-tie", "3ph"], powerKw: 200, type: "grid-tie", supplierPrice: 288000 },
    { brand: "Goodwe", modelContains: ["GW6K"], powerKw: 6, type: "hybrid", supplierPrice: 50000 },
    { brand: "Goodwe", modelContains: ["GW8K"], powerKw: 8, type: "hybrid", supplierPrice: 73000 },
    { brand: "Goodwe", modelContains: ["GW10K"], powerKw: 10, type: "hybrid", supplierPrice: 85000 },
    { brand: "Goodwe", modelContains: ["GW12K"], powerKw: 12, type: "hybrid", supplierPrice: 98000 },
  ];
  for (const row of inverterUpdates) {
    await updateInverter({ ...row, log });
  }

  const moduleDims = { widthM: 1.134, lengthM: 2.382, thicknessMm: 30 };
  await upsertPanel({
    brand: "Jinko",
    model: "Tiger Neo III 66QL6-BDV 650W",
    wattage: 650,
    efficiency: 24.06,
    supplierPrice: 6150,
    specs: {
      ...moduleDims,
      voc: 50.26,
      isc: 15.98,
      vmp: 42.57,
      imp: 15.27,
      vocTempCoeff: -0.0024,
      maxSeriesFuseA: 35,
      maxSystemVoltageV: 1500,
      specSource: "angelsolar.net Tiger Neo III 66QL6-BDV 650W product page",
    },
    log,
  });
  await upsertPanel({
    brand: "Trina",
    model: "Vertex N TSM-NEG19RC.20 625W",
    wattage: 625,
    efficiency: 23.1,
    supplierPrice: 5800,
    specs: {
      ...moduleDims,
      voc: 48.7,
      isc: 16.32,
      vmp: 40.46,
      imp: 15.45,
      vocTempCoeff: -0.0024,
      maxSeriesFuseA: 35,
      maxSystemVoltageV: 1500,
      specSource: "Trina Vertex N TSM-NEG19RC.20 datasheet; Angel site lists this family",
    },
    log,
  });
  await upsertPanel({
    brand: "Trina",
    model: "Vertex N TSM-NEG19RC.20 635W",
    wattage: 635,
    efficiency: 23.5,
    supplierPrice: 6050,
    specs: {
      ...moduleDims,
      voc: 49.1,
      isc: 16.44,
      vmp: 40.84,
      imp: 15.55,
      vocTempCoeff: -0.0024,
      maxSeriesFuseA: 35,
      maxSystemVoltageV: 1500,
      specSource: "angelsolar.net Vertex N TSM-NEG19RC.20 635W and Trina datasheet",
    },
    log,
  });
  await upsertPanel({
    brand: "Sunpro",
    model: "Max Series 630W",
    wattage: 630,
    efficiency: 23.32,
    supplierPrice: 5600,
    specs: {
      ...moduleDims,
      voc: 49.73,
      isc: 15.99,
      vmp: 41.7,
      imp: 15.11,
      vocTempCoeff: -0.0025,
      maxSeriesFuseA: 30,
      maxSystemVoltageV: 1500,
      specSource: "angelsolar.net Sunpro Max Series 630W dimensions; SPDG630-N132R12 datasheet electricals",
    },
    log,
  });

  const oliter = await prisma.battery.findFirst({
    where: { brand: "Oliter", capacityKwh: 10.24, supplier: SUPPLIER },
  });
  if (oliter) {
    const selling = sellingFromSupplier(72000, EQUIPMENT_MARKUP);
    if (Number(oliter.supplierPrice) === 72000 && Number(oliter.pricePhp) === selling) {
      log.push({ action: "unchanged", name: oliter.model, detail: "supplier 72000" });
    } else {
      await prisma.battery.update({
        where: { id: oliter.id },
        data: {
          supplierPrice: 72000,
          pricePhp: selling,
          specs: asJson({
            ...(typeof oliter.specs === "object" && oliter.specs ? (oliter.specs as object) : {}),
            nominalVoltageV: 51.2,
            ampHours: 200,
            specSource: "angelsolar.net Oliter 51.2V 200Ah",
            angelFlyerPrice: 72000,
          }),
        },
      });
      log.push({
        action: "updated",
        name: oliter.model,
        detail: `supplier ${Number(oliter.supplierPrice)} → 72000; selling ${Number(oliter.pricePhp)} → ${selling}`,
      });
    }
  } else {
    log.push({ action: "missing", name: "Oliter 10.24kWh", detail: "no Angel battery match" });
  }

  const haloExisting = await prisma.battery.findUnique({
    where: { brand_model: { brand: "Halo", model: "HL-2 16.07kWh 314Ah" } },
  });
  const haloData = {
    brand: "Halo",
    model: "HL-2 16.07kWh 314Ah",
    capacityKwh: 16.07,
    chemistry: "LiFePO4",
    voltage: 48,
    pricePhp: sellingFromSupplier(93000, EQUIPMENT_MARKUP),
    supplierPrice: 93000,
    supplier: SUPPLIER,
    specs: asJson({
      source: "angel.jpeg",
      nominalVoltageV: 51.2,
      ampHours: 314,
      specSource: "angelsolar.net Halo HL-2 16.07kWh 314Ah",
    }),
    isActive: true,
  };
  if (haloExisting) {
    if (Number(haloExisting.supplierPrice) === 93000 && Number(haloExisting.pricePhp) === haloData.pricePhp) {
      log.push({ action: "unchanged", name: haloData.model, detail: "supplier 93000" });
    } else {
      await prisma.battery.update({ where: { id: haloExisting.id }, data: haloData });
      log.push({ action: "updated", name: haloData.model, detail: `supplier 93000; selling ${haloData.pricePhp}` });
    }
  } else {
    await prisma.battery.create({ data: haloData });
    log.push({ action: "created", name: haloData.model, detail: `supplier 93000; selling ${haloData.pricePhp}` });
  }

  const created = log.filter((r) => r.action === "created").length;
  const updated = log.filter((r) => r.action === "updated").length;
  const unchanged = log.filter((r) => r.action === "unchanged").length;
  const missing = log.filter((r) => r.action === "missing" || r.action === "skipped").length;
  console.log(JSON.stringify({ created, updated, unchanged, missing, log }, null, 2));
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
