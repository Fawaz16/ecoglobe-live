/**
 * EcoGlobe Live — stateless telemetry aggregation.
 *
 * Resilience contract: every external fetch is wrapped in a 2500ms
 * AbortController timeout and degrades to a verified national baseline.
 * A slow or unreachable upstream must never fail the request.
 */

import {
  type CauseCard,
  type CountryRecord,
  type SectorSplit,
  litersPerSec,
  resolveCountry,
} from "./country-db";
import {
  AIR_DRIVERS,
  type Band,
  airCauses,
  isInversion,
  pm25Band,
  waterCauses,
} from "./root-causes";

export const FETCH_TIMEOUT_MS = 2500;
export const REVALIDATE_SECONDS = 300;

export type SourceState = "live" | "baseline" | "unavailable" | "not-applicable";

export interface TelemetryPayload {
  iso3: string;
  name: string;
  flag: string;
  continent: string;
  station: string;
  headlineCause: string;

  /** National freshwater withdrawal rate, litres per second. */
  waterLitersPerSec: number;
  withdrawalKm3PerYear: number;
  sectors: SectorSplit;

  air: {
    pm25: number;
    no2: number;
    windSpeedKmh: number;
  };
  band: Band;
  inversion: boolean;

  /** Live river flow in m³/s, currently wired for GBR only. */
  riverFlowM3PerSec: number | null;
  riverLabel: string | null;
  /** Timestamp of the gauge reading, which the EA may publish with a lag. */
  riverReadingAt: string | null;

  sources: {
    air: SourceState;
    wind: SourceState;
    river: SourceState;
  };
  syncStatus: string;

  waterCauses: CauseCard[];
  airCauses: CauseCard[];
  airDrivers: Array<{
    id: string;
    weight: number;
    label: string;
    signature: "pm25" | "no2" | "mixed";
  }>;

  fetchedAt: string;
  attribution: string[];
}

/* -------------------------------------------------------------------------- */
/* Timeout-guarded fetch                                                      */
/* -------------------------------------------------------------------------- */

async function fetchJson<T>(url: string): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
      next: { revalidate: REVALIDATE_SECONDS },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    // Timeout, DNS failure, upstream error, malformed JSON — all degrade
    // to the verified national baseline rather than failing the request.
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/* -------------------------------------------------------------------------- */
/* Upstream response shapes (only the fields we read)                         */
/* -------------------------------------------------------------------------- */

interface OpenMeteoAirQuality {
  current?: { pm2_5?: number | null; nitrogen_dioxide?: number | null };
}

interface OpenMeteoForecast {
  current?: { wind_speed_10m?: number | null };
}

interface EaStationsResponse {
  items?: Array<{
    "@id"?: string;
    label?: string | string[];
    riverName?: string | string[];
    measures?: Array<string | { "@id"?: string }>;
  }>;
}

interface EaReadingsResponse {
  items?: Array<{ value?: number | null; dateTime?: string }>;
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/* -------------------------------------------------------------------------- */
/* UK Environment Agency hydrology (GBR only)                                 */
/* -------------------------------------------------------------------------- */

interface RiverRead {
  flow: number | null;
  label: string | null;
  readingAt: string | null;
}

const NO_RIVER: RiverRead = { flow: null, label: null, readingAt: null };

function firstString(v: string | string[] | undefined): string | null {
  if (Array.isArray(v)) return typeof v[0] === "string" ? v[0] : null;
  return typeof v === "string" ? v : null;
}

/**
 * Live river flow near Ware on the River Lea.
 *
 * The hydrology `measures` collection does not accept a lat/long/dist filter
 * (it answers 400), so the geographic search runs against `stations`, and the
 * station's own flow measure is then read for its latest value.
 */
async function fetchUkRiverFlow(country: CountryRecord): Promise<RiverRead> {
  const stationsUrl =
    `https://environment.data.gov.uk/hydrology/id/stations` +
    `?lat=${country.lat}&long=${country.lon}&dist=15` +
    `&observedProperty=waterFlow&_limit=10`;

  const stations = await fetchJson<EaStationsResponse>(stationsUrl);
  const items = stations?.items ?? [];
  if (items.length === 0) return NO_RIVER;

  // Prefer a station actually on the Lea/Lee; otherwise take the nearest.
  const onTheLea = items.find((s) => {
    const names = Array.isArray(s.riverName) ? s.riverName : [s.riverName];
    return names.some((n) => /\ble[ae]\b/i.test(String(n ?? "")));
  });
  const station = onTheLea ?? items[0];

  const measureIds = (station.measures ?? [])
    .map((m) => (typeof m === "string" ? m : m?.["@id"]))
    .filter((id): id is string => typeof id === "string");

  // Prefer the 15-minute instantaneous flow series over daily aggregates.
  const measureId =
    measureIds.find((id) => id.includes("flow-i-900-m3s")) ??
    measureIds.find((id) => id.includes("flow") && id.includes("m3s"));
  if (!measureId) return NO_RIVER;

  const readings = await fetchJson<EaReadingsResponse>(
    `${measureId.replace(/^http:/, "https:")}/readings?latest`,
  );

  const reading = readings?.items?.[0];
  if (!isFiniteNumber(reading?.value)) return NO_RIVER;

  const river = firstString(station.riverName);
  const site = firstString(station.label);
  const label = river && site ? `${river} at ${site}` : (site ?? river);

  return {
    flow: reading.value,
    label,
    readingAt: typeof reading.dateTime === "string" ? reading.dateTime : null,
  };
}

/* -------------------------------------------------------------------------- */
/* Aggregator                                                                 */
/* -------------------------------------------------------------------------- */

export async function fetchTelemetry(iso3: string): Promise<TelemetryPayload> {
  const country = resolveCountry(iso3);
  const isUk = country.iso3 === "GBR";

  const airUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality` +
    `?latitude=${country.lat}&longitude=${country.lon}` +
    `&current=pm2_5,nitrogen_dioxide`;
  const windUrl =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${country.lat}&longitude=${country.lon}` +
    `&current=wind_speed_10m`;

  const [airRes, windRes, riverRes] = await Promise.all([
    fetchJson<OpenMeteoAirQuality>(airUrl),
    fetchJson<OpenMeteoForecast>(windUrl),
    isUk ? fetchUkRiverFlow(country) : Promise.resolve<RiverRead>(NO_RIVER),
  ]);

  const livePm25 = airRes?.current?.pm2_5;
  const liveNo2 = airRes?.current?.nitrogen_dioxide;
  const liveWind = windRes?.current?.wind_speed_10m;

  const airLive = isFiniteNumber(livePm25) && isFiniteNumber(liveNo2);
  const windLive = isFiniteNumber(liveWind);

  const pm25 = airLive ? round1(livePm25) : country.baseline.pm25;
  const no2 = airLive ? round1(liveNo2) : country.baseline.no2;
  const windSpeedKmh = windLive
    ? round1(liveWind)
    : country.baseline.windSpeedKmh;

  const riverSource: SourceState = !isUk
    ? "not-applicable"
    : riverRes.flow !== null
      ? "live"
      : "unavailable";

  const syncStatus =
    isUk && riverRes.flow !== null
      ? "Live River Lea Flow (Ware)"
      : airLive || windLive
        ? "Live Satellite & Station Sync"
        : "Verified National Baseline";

  return {
    iso3: country.iso3,
    name: country.name,
    flag: country.flag,
    continent: country.continent,
    station: country.station,
    headlineCause: country.headlineCause,

    waterLitersPerSec: Math.round(litersPerSec(country)),
    withdrawalKm3PerYear: country.withdrawalKm3PerYear,
    sectors: country.sectors,

    air: { pm25, no2, windSpeedKmh },
    band: pm25Band(pm25),
    inversion: isInversion(windSpeedKmh),

    riverFlowM3PerSec: riverRes.flow,
    riverLabel: riverRes.label,
    riverReadingAt: riverRes.readingAt,

    sources: {
      air: airLive ? "live" : "baseline",
      wind: windLive ? "live" : "baseline",
      river: riverSource,
    },
    syncStatus,

    waterCauses: waterCauses(country),
    airCauses: airCauses(country),
    airDrivers: country.airDrivers.map((d) => ({
      id: d.id,
      weight: d.weight,
      label: AIR_DRIVERS[d.id].label,
      signature: AIR_DRIVERS[d.id].signature,
    })),

    fetchedAt: new Date().toISOString(),
    attribution: [
      "Freshwater withdrawals & sector shares: FAO AQUASTAT",
      "Air quality & wind: Open-Meteo (CC BY 4.0)",
      ...(isUk
        ? [
            "River flow: UK Environment Agency hydrology data (Open Government Licence v3.0)",
          ]
        : []),
    ],
  };
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}
