import LandingExperience, {
  type ContinentGroup,
  type PillCountry,
} from "@/components/LandingExperience";
import {
  ALL_COUNTRIES,
  CONTINENT_ORDER,
  GLOBAL_LITERS_PER_SEC,
  countriesByContinent,
  litersPerSec,
} from "@/lib/country-db";
import { getCountryShape } from "@/lib/country-shape";
import { getLandRings } from "@/lib/globe-data";
import { REGION_COUNTRY_TOTAL, REGION_TOTAL } from "@/lib/regions";

/** Static shell: all live telemetry is fetched per country, on demand. */
export const revalidate = 3600;

/** The country the page opens on. */
const OPENING_ISO3 = "GBR";

export default function Home() {
  const byContinent = countriesByContinent();

  // Outlines are NOT included here. With every country in the world on the
  // page that would be megabytes of geometry; the browser fetches the one it
  // is showing from /api/shape/[iso3] instead.
  const toPill = (c: (typeof ALL_COUNTRIES)[number]): PillCountry => ({
    iso3: c.iso3,
    name: c.name,
    flag: c.flag,
    continent: c.continent,
    lat: c.lat,
    lon: c.lon,
    litersPerSec: Math.round(litersPerSec(c)),
    withdrawalKm3PerYear: c.withdrawalKm3PerYear,
    withdrawalYear: c.withdrawalYear,
    hasWater: c.provenance.water === "published",
    sectors: c.sectors,
    sectorsAreWorldAverage: c.provenance.sectors === "worldAverage",
    pm25: c.baseline.pm25,
    windSpeedKmh: c.baseline.windSpeedKmh,
    headlineCause: c.headlineCause,
  });

  const groups: ContinentGroup[] = CONTINENT_ORDER.map((continent) => ({
    continent,
    countries: byContinent[continent].map(toPill),
  }));

  return (
    <main>
      <LandingExperience
        groups={groups}
        globalLitersPerSec={GLOBAL_LITERS_PER_SEC}
        // Coastlines for the globe, projected in the browser.
        land={getLandRings()}
        regionTotal={REGION_TOTAL}
        regionCountryTotal={REGION_COUNTRY_TOTAL}
        openingIso3={OPENING_ISO3}
        // Just the first island, so the hero paints without a round trip.
        openingRings={getCountryShape(OPENING_ISO3)?.rings ?? []}
      />
    </main>
  );
}
