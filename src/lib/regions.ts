/**
 * Sub-national regions — states, provinces, prefectures, governorates.
 *
 * Every name, coordinate and area here derives from Natural Earth's 1:10m
 * admin-1 dataset (public domain), extracted once and committed so the app
 * needs no network call to know what the regions *are*. Only their live air
 * readings are fetched, and those come from Open-Meteo, which takes any
 * lat/lon.
 *
 * These are the ISO 3166-2 subdivisions, so the tier differs by country: the
 * United States has 50 states, Japan 47 prefectures, and the United Kingdom
 * 231 unitary authorities and boroughs. Each country's label is derived from
 * what its own subdivisions are called, not hard-coded.
 *
 * Natural Earth leaves `area_sqkm` empty, so areas are measured from the
 * boundary polygons themselves and land within a few per cent of published
 * figures.
 */

import regionsJson from "@/data/regions.json";

export interface RegionRecord {
  /** Official name, in English where Natural Earth carries one. */
  name: string;
  /** ISO 3166-2 subdivision code, where the dataset has one. */
  code: string | null;
  /** What this tier is called locally: "State", "Province", "Prefecture"… */
  kind: string | null;
  lat: number;
  lon: number;
  areaKm2: number;
}

interface RegionSet {
  /** Plural label, e.g. "States and union territories". */
  tier: string;
  /** Singular label for mid-sentence use, e.g. "state or union territory". */
  tierSingular: string;
  items: RegionRecord[];
}

const DB = regionsJson as unknown as Record<string, RegionSet>;

function setFor(iso3: string): RegionSet | null {
  return DB[iso3.toUpperCase()] ?? null;
}

export function getRegions(iso3: string): RegionRecord[] {
  return setFor(iso3)?.items ?? [];
}

export function hasRegions(iso3: string): boolean {
  return getRegions(iso3).length > 0;
}

/** "States", "Prefectures", "Governorates"… */
export function regionTier(iso3: string): string {
  return setFor(iso3)?.tier ?? "Regions";
}

/** "state", "prefecture", "state or union territory"… */
export function regionTierSingular(iso3: string): string {
  return setFor(iso3)?.tierSingular ?? "region";
}

/** Total land area of a country's listed regions, km². */
export function regionsArea(iso3: string): number {
  return getRegions(iso3).reduce((sum, r) => sum + r.areaKm2, 0);
}

/** How many regions the whole app can break countries into. */
export const REGION_TOTAL = Object.values(DB).reduce(
  (n, set) => n + set.items.length,
  0,
);

/** How many countries have a region breakdown. */
export const REGION_COUNTRY_TOTAL = Object.keys(DB).length;

export const REGION_ATTRIBUTION =
  "Region names, coordinates and areas: Natural Earth 1:10m admin-1 (public domain).";
