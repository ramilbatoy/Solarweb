import { prisma } from "@/lib/db";
import { CATALOG_FALLBACK } from "@/lib/catalog/fallback";
import { CITY_COORDS } from "@/config/utilities";
import type { CalculatorInputs, BatteryRef, InverterRef, PanelRef } from "@/types";
import type { ReferenceData } from "@/lib/solar/consumption";
import { resolveReferenceData } from "@/lib/solar/consumption";
import {
  defaultConstants,
  mergeConstantsFromDb,
  type EstimateConstants,
} from "@/lib/solar/estimate-constants";
import type { CatalogProducts } from "@/lib/solar/cost";
import { toActivePricePhp, type PricingMode } from "@/lib/pricing/active-price";
import { toBosAccessory } from "@/lib/bos/from-db";
import { ACCESSORY_FALLBACK } from "@/lib/bos/fallback-accessories";

const CACHE_TTL_MS = 5 * 60 * 1000;

type CacheEntry<T> = { expires: number; value: T };

let constantsCache: CacheEntry<EstimateConstants> | null = null;
let utilitiesCache: CacheEntry<Map<string, { ratePerKwh: number; exportCredit: number; fixedMonthlyCharge: number; name: string }>> | null = null;
let regionsCache: CacheEntry<Map<string, { psh: number; name: string; cities: { id: string; name: string; lat: number | null; lng: number | null }[] }>> | null = null;

function isFresh<T>(entry: CacheEntry<T> | null): entry is CacheEntry<T> {
  return !!entry && entry.expires > Date.now();
}

export async function loadCalculatorConstants(): Promise<EstimateConstants> {
  if (isFresh(constantsCache)) return constantsCache.value;

  try {
    const rows = await prisma.calculatorConstant.findMany();
    if (rows.length > 0) {
      const merged = mergeConstantsFromDb(
        rows.map((r) => ({ key: r.key, value: r.value }))
      );
      constantsCache = { expires: Date.now() + CACHE_TTL_MS, value: merged };
      return merged;
    }
  } catch {
    // DB unavailable — use file defaults
  }

  const defaults = defaultConstants();
  constantsCache = { expires: Date.now() + CACHE_TTL_MS, value: defaults };
  return defaults;
}

async function loadUtilitiesMap() {
  if (isFresh(utilitiesCache)) return utilitiesCache.value;

  const map = new Map<string, { ratePerKwh: number; exportCredit: number; fixedMonthlyCharge: number; name: string }>();

  try {
    const utilities = await prisma.distributionUtility.findMany({
      where: { isActive: true },
    });
    for (const u of utilities) {
      map.set(u.shortCode, {
        ratePerKwh: Number(u.ratePerKwh),
        exportCredit: Number(u.exportCredit),
        fixedMonthlyCharge: Number(u.fixedMonthlyCharge ?? 0),
        name: u.name,
      });
    }
  } catch {
    // fall through to empty map
  }

  utilitiesCache = { expires: Date.now() + CACHE_TTL_MS, value: map };
  return map;
}

async function loadRegionsMap() {
  if (isFresh(regionsCache)) return regionsCache.value;

  const map = new Map<
    string,
    {
      psh: number;
      name: string;
      cities: { id: string; name: string; lat: number | null; lng: number | null }[];
    }
  >();

  try {
    const regions = await prisma.region.findMany({ include: { cities: true } });
    for (const r of regions) {
      const entry = {
        psh: r.psh,
        name: r.name,
        cities: r.cities.map((c) => ({
          id: c.id,
          name: c.name,
          lat: c.lat,
          lng: c.lng,
        })),
      };
      map.set(r.id, entry);
      map.set(r.name, entry);
    }
  } catch {
    // fall through
  }

  regionsCache = { expires: Date.now() + CACHE_TTL_MS, value: map };
  return map;
}

/**
 * Resolves utility rate, export credit, PSH, and city from PostgreSQL.
 * Falls back to seed constants when DB is empty or unavailable.
 */
export async function loadReferenceData(inputs: CalculatorInputs): Promise<ReferenceData> {
  const [utilities, regions] = await Promise.all([loadUtilitiesMap(), loadRegionsMap()]);

  const seedRef = resolveReferenceData(inputs);
  const utility = utilities.get(inputs.utilityId);
  const region = regions.get(inputs.regionId);

  if (!utility && !region) {
    return seedRef;
  }

  let cityName = inputs.cityId ?? seedRef.cityName;
  let lat: number | null = null;
  let lng: number | null = null;

  if (region && inputs.cityId) {
    const city =
      region.cities.find((c) => c.id === inputs.cityId || c.name === inputs.cityId) ??
      region.cities[0];
    if (city) {
      cityName = city.name;
      lat = city.lat;
      lng = city.lng;
    }
  } else if (region?.cities[0]) {
    cityName = region.cities[0].name;
    lat = region.cities[0].lat;
    lng = region.cities[0].lng;
  }

  // Fall back to seed coordinates so PVGIS still works when DB rows lack lat/lng.
  const seedCoords = CITY_COORDS[cityName];

  return {
    utilityRate: utility?.ratePerKwh ?? seedRef.utilityRate,
    exportCredit: utility?.exportCredit ?? seedRef.exportCredit,
    fixedMonthlyCharge: utility?.fixedMonthlyCharge ?? seedRef.fixedMonthlyCharge,
    psh: region?.psh ?? seedRef.psh,
    utilityName: utility?.name ?? seedRef.utilityName,
    regionName: region?.name ?? seedRef.regionName,
    cityName,
    lat: lat ?? seedCoords?.lat ?? null,
    lng: lng ?? seedCoords?.lng ?? null,
    source: utility || region ? "database" : "seed",
  };
}

export async function loadCatalog(mode: PricingMode = "selling"): Promise<CatalogProducts> {
  try {
    const [panels, inverters, batteries, kits, cables] = await Promise.all([
      prisma.panel.findMany({ where: { isActive: true }, orderBy: { wattage: "desc" } }),
      prisma.inverter.findMany({ where: { isActive: true }, orderBy: { powerKw: "asc" } }),
      prisma.battery.findMany({ where: { isActive: true }, orderBy: { capacityKwh: "asc" } }),
      prisma.mountingKit.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
      prisma.cable.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    ]);

    if (!panels.length) return CATALOG_FALLBACK;

    const accessories = [
      ...kits.map((k) => toBosAccessory(k, "mounting", mode)),
      ...cables.map((c) => toBosAccessory(c, "cable", mode)),
    ];

    return {
      panels: panels.map((p) => ({
        id: p.id,
        brand: p.brand,
        model: p.model,
        wattage: p.wattage,
        pricePhp: toActivePricePhp(p, mode),
        specs: p.specs as Record<string, unknown>,
      })) as PanelRef[],
      inverters: inverters.map((i) => ({
        id: i.id,
        brand: i.brand,
        model: i.model,
        type: i.type,
        powerKw: i.powerKw,
        voltage: i.voltage,
        pricePhp: toActivePricePhp(i, mode),
        specs: i.specs as Record<string, unknown>,
      })) as InverterRef[],
      batteries: batteries.map((b) => ({
        id: b.id,
        brand: b.brand,
        model: b.model,
        capacityKwh: b.capacityKwh,
        chemistry: b.chemistry,
        voltage: b.voltage,
        pricePhp: toActivePricePhp(b, mode),
        specs: b.specs as Record<string, unknown>,
      })) as BatteryRef[],
      accessories: accessories.length ? accessories : ACCESSORY_FALLBACK,
    };
  } catch {
    return CATALOG_FALLBACK;
  }
}

export interface EstimateContext {
  catalog: CatalogProducts;
  referenceData: ReferenceData;
  constants: EstimateConstants;
}

export async function loadEstimateContext(
  inputs: CalculatorInputs,
  mode: PricingMode = "selling"
): Promise<EstimateContext> {
  const [catalog, referenceData, constants] = await Promise.all([
    loadCatalog(mode),
    loadReferenceData(inputs),
    loadCalculatorConstants(),
  ]);

  return { catalog, referenceData, constants };
}

/** Invalidate caches after admin updates rates or constants. */
export function invalidateEstimateCaches(): void {
  constantsCache = null;
  utilitiesCache = null;
  regionsCache = null;
}
