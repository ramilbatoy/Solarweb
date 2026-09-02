import type { PVGISMonthlyRow, PVGISResult } from "@/types";

const PVGIS_BASE = "https://re.jrc.ec.europa.eu/api/v5_2/PVcalc";

export interface PVGISRequest {
  lat: number;
  lon: number;
  peakPowerKw: number;
  tiltDeg?: number;
  azimuthDeg?: number;
  lossPercent?: number;
}

type CacheEntry = { expires: number; result: PVGISResult };
const cache = new Map<string, CacheEntry>();
const DEFAULT_TTL_MS = 1000 * 60 * 60 * 6;

function cacheKey(req: PVGISRequest): string {
  return JSON.stringify({
    lat: Math.round(req.lat * 1e6) / 1e6,
    lon: Math.round(req.lon * 1e6) / 1e6,
    kwp: Math.round(req.peakPowerKw * 1000) / 1000,
  });
}

function bearingToPvgisAspect(bearingFromNorthClockwise: number): number {
  let aspect = bearingFromNorthClockwise - 180;
  if (aspect > 180) aspect -= 360;
  if (aspect < -180) aspect += 360;
  return aspect;
}

function parseMonthly(months: unknown): PVGISMonthlyRow[] {
  if (!Array.isArray(months)) return [];
  return months.map((m, idx) => {
    const row = m as Record<string, number>;
    return {
      month: idx + 1,
      E_d: row?.E_d ?? 0,
      E_m: row?.E_m ?? 0,
      H_d: row?.H_d ?? 0,
      H_m: row?.H_m ?? 0,
    };
  });
}

export function fallbackProduction(peakPowerKw: number, psh = 4.5): PVGISResult {
  const annualKwh = peakPowerKw * psh * 365 * 0.86;
  const monthly = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    E_d: annualKwh / 365,
    E_m: annualKwh / 12,
    H_d: psh,
    H_m: psh * 30,
  }));
  return {
    annualKwh,
    monthly,
    dailyAverageKwh: annualKwh / 365,
    source: "fallback",
  };
}

export async function fetchPVGISProduction(
  req: PVGISRequest,
  options?: { ttlMs?: number; signal?: AbortSignal }
): Promise<PVGISResult> {
  const key = cacheKey(req);
  const ttl = options?.ttlMs ?? DEFAULT_TTL_MS;
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expires > now) return hit.result;

  const loss = req.lossPercent ?? 14;
  const tilt = req.tiltDeg ?? 10;
  const aspect = bearingToPvgisAspect(req.azimuthDeg ?? 180);

  const params = new URLSearchParams({
    lat: String(req.lat),
    lon: String(req.lon),
    peakpower: String(req.peakPowerKw),
    loss: String(loss),
    fixed: "1",
    angle: String(tilt),
    aspect: String(aspect),
    mountingplace: "building",
    pvtechchoice: "crystSi",
    outputformat: "json",
  });

  try {
    const res = await fetch(`${PVGIS_BASE}?${params}`, {
      signal: options?.signal,
      next: { revalidate: 21600 },
    });
    if (!res.ok) throw new Error(`PVGIS ${res.status}`);
    const data = await res.json();
    const outputs = data?.outputs ?? {};
    const totals = outputs?.totals?.fixed ?? {};
    const monthly = parseMonthly(outputs?.monthly?.fixed?.monthly);
    const annualKwh = totals?.E_y ?? 0;

    const result: PVGISResult = {
      annualKwh,
      monthly,
      dailyAverageKwh: totals?.E_d ?? annualKwh / 365,
      source: "pvgis",
    };
    cache.set(key, { expires: now + ttl, result });
    return result;
  } catch {
    return fallbackProduction(req.peakPowerKw);
  }
}
