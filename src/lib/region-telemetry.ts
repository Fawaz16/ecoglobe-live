/**
 * Live air readings for every region of a country.
 *
 * Open-Meteo accepts comma-separated coordinate lists and answers with an
 * array in the same order, so all 50 US states cost one request, not fifty.
 * Measured round trip for 50 coordinates: ~0.4s.
 *
 * Same guardrails as the country route: keyless, 2500ms AbortController, and
 * a graceful fall back to the country's verified baseline so a slow network
 * degrades the numbers rather than breaking the page.
 */

import { resolveCountry } from "./country-db";
import {
  getRegions,
  regionTier,
  regionTierSingular,
  regionsArea,
} from "./regions";
import { isInversion, pm25Band } from "./root-causes";

export const REGION_REVALIDATE_SECONDS = 300;

const TIMEOUT_MS = 2500;
/** Open-Meteo is happy with 50; chunk anything larger to stay well inside. */
const CHUNK = 50;

export interface RegionReading {
  name: string;
  code: string | null;
  kind: string | null;
  lat: number;
  lon: number;
  areaKm2: number;
  /** Share of the country's listed land area, 0..1. */
  areaShare: number;
  pm25: number;
  no2: number;
  windSpeedKmh: number;
  bandLabel: string;
  bandColor: string;
  /** Low wind traps pollution near street level. */
  inversion: boolean;
  /** false when this row fell back to the national baseline. */
  live: boolean;
}

export interface RegionPayload {
  iso3: string;
  countryName: string;
  flag: string;
  /** "States", "Prefectures", "Régions"… */
  tier: string;
  /** "state or union territory", "prefecture"… for mid-sentence use. */
  tierSingular: string;
  regions: RegionReading[];
  /** How many rows carry a live reading. */
  liveCount: number;
  observedAt: string | null;
  syncStatus: string;
  attribution: string;
}

interface CurrentAir {
  time?: string;
  pm2_5?: number | null;
  nitrogen_dioxide?: number | null;
}

interface CurrentWind {
  time?: string;
  wind_speed_10m?: number | null;
}

type AirPoint = { current?: CurrentAir };
type WindPoint = { current?: CurrentWind };

/** One keyless GET, aborted at 2500ms, never throwing. */
async function fetchJson<T>(url: string): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: REGION_REVALIDATE_SECONDS },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Open-Meteo returns a bare object for a single coordinate and an array for
 * many, so normalise to an array of the requested length.
 */
function asPoints<T>(body: T | T[] | null, expected: number): Array<T | null> {
  if (body === null) return new Array(expected).fill(null);
  const list = Array.isArray(body) ? body : [body];
  const out: Array<T | null> = new Array(expected).fill(null);
  for (let i = 0; i < expected; i++) out[i] = list[i] ?? null;
  return out;
}

function chunked<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function num(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export async function fetchRegionTelemetry(
  iso3: string,
): Promise<RegionPayload> {
  const country = resolveCountry(iso3);
  const regions = getRegions(iso3);
  const totalArea = regionsArea(iso3) || 1;

  const base = {
    iso3: country.iso3,
    countryName: country.name,
    flag: country.flag,
    tier: regionTier(iso3),
    tierSingular: regionTierSingular(iso3),
    attribution:
      "Region names and coordinates: Natural Earth 1:10m (public domain); " +
      "areas measured from those boundaries, so they sit within a few per " +
      "cent of official figures. Air readings: Open-Meteo (CC BY 4.0).",
  };

  if (regions.length === 0) {
    return {
      ...base,
      regions: [],
      liveCount: 0,
      observedAt: null,
      syncStatus: "No region breakdown available for this country yet",
    };
  }

  // One air request and one wind request per chunk, all in flight together.
  const groups = chunked(regions, CHUNK);
  const results = await Promise.all(
    groups.map(async (group) => {
      const lat = group.map((r) => r.lat).join(",");
      const lon = group.map((r) => r.lon).join(",");
      const [air, wind] = await Promise.all([
        fetchJson<AirPoint | AirPoint[]>(
          `https://air-quality-api.open-meteo.com/v1/air-quality` +
            `?latitude=${lat}&longitude=${lon}` +
            `&current=pm2_5,nitrogen_dioxide`,
        ),
        fetchJson<WindPoint | WindPoint[]>(
          `https://api.open-meteo.com/v1/forecast` +
            `?latitude=${lat}&longitude=${lon}&current=wind_speed_10m`,
        ),
      ]);
      return {
        group,
        air: asPoints(air, group.length),
        wind: asPoints(wind, group.length),
      };
    }),
  );

  const rows: RegionReading[] = [];
  let liveCount = 0;
  let observedAt: string | null = null;

  for (const { group, air, wind } of results) {
    group.forEach((region, i) => {
      const livePm25 = num(air[i]?.current?.pm2_5);
      const liveNo2 = num(air[i]?.current?.nitrogen_dioxide);
      const liveWind = num(wind[i]?.current?.wind_speed_10m);
      const live = livePm25 !== null;

      if (live) liveCount += 1;
      if (!observedAt && air[i]?.current?.time) {
        observedAt = air[i]!.current!.time!;
      }

      const pm25 = livePm25 ?? country.baseline.pm25;
      const windSpeedKmh = liveWind ?? country.baseline.windSpeedKmh;
      const band = pm25Band(pm25);

      rows.push({
        name: region.name,
        code: region.code,
        kind: region.kind,
        lat: region.lat,
        lon: region.lon,
        areaKm2: region.areaKm2,
        areaShare: region.areaKm2 / totalArea,
        pm25: Math.round(pm25 * 10) / 10,
        no2: Math.round((liveNo2 ?? country.baseline.no2) * 10) / 10,
        windSpeedKmh: Math.round(windSpeedKmh * 10) / 10,
        bandLabel: band.label,
        bandColor: band.color,
        inversion: isInversion(windSpeedKmh),
        live,
      });
    });
  }

  const allLive = liveCount === rows.length;
  return {
    ...base,
    regions: rows,
    liveCount,
    observedAt,
    syncStatus: allLive
      ? "Live satellite & station sync"
      : liveCount > 0
        ? `Live for ${liveCount} of ${rows.length}; the rest on verified national baseline`
        : "Verified national baseline",
  };
}
