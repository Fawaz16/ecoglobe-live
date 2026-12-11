"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { ArrowRight, Droplets } from "lucide-react";

import ExploreTabs from "./ExploreTabs";
import IslandLegend from "./IslandLegend";
import LiveCounter from "./LiveCounter";
import Newsletter from "./Newsletter";
import StickyNav from "./StickyNav";
import WorldStage from "./WorldStage";
import type { LonLat } from "@/lib/globe-data";

/** A closed outline ring in normalised 0..1 space. */
export type Ring = Array<[number, number]>;

export interface PillCountry {
  iso3: string;
  name: string;
  flag: string;
  continent: string;
  /** Representative monitoring point, used to place the globe marker. */
  lat: number;
  lon: number;
  litersPerSec: number;
  withdrawalKm3PerYear: number;
  withdrawalYear: number | null;
  /** False when the country publishes no withdrawal figure. */
  hasWater: boolean;
  sectors: { agriculture: number; industry: number; municipal: number };
  /** True when the split shown is the world average, not this country's. */
  sectorsAreWorldAverage: boolean;
  pm25: number;
  windSpeedKmh: number;
  headlineCause: string;
}

export interface ContinentGroup {
  continent: string;
  countries: PillCountry[];
}

interface Props {
  groups: ContinentGroup[];
  globalLitersPerSec: number;
  /** Coastlines for the globe, in [lon, lat] degrees. */
  land: LonLat[][];
  regionTotal: number;
  regionCountryTotal: number;
  openingIso3: string;
  openingRings: Ring[];
}

const nf = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

export default function LandingExperience({
  groups,
  globalLitersPerSec,
  land,
  regionTotal,
  regionCountryTotal,
  openingIso3,
  openingRings,
}: Props) {
  const countries = useMemo(() => groups.flatMap((g) => g.countries), [groups]);

  // One country is in focus at a time: the island you are standing on.
  const [activeIso3, setActiveIso3] = useState(openingIso3);
  const [hoveredIso3, setHoveredIso3] = useState<string | null>(null);

  const active = useMemo(
    () => countries.find((c) => c.iso3 === activeIso3) ?? countries[0],
    [countries, activeIso3],
  );
  const hovered = useMemo(
    () => countries.find((c) => c.iso3 === hoveredIso3) ?? null,
    [countries, hoveredIso3],
  );

  const onSelect = useCallback((iso3: string) => setActiveIso3(iso3), []);
  const onHover = useCallback(
    (iso3: string | null) => setHoveredIso3(iso3),
    [],
  );

  return (
    <div
      id="top"
      className="mx-auto w-full max-w-[1400px] px-3 pb-12 pt-4 sm:px-6 sm:pb-16 sm:pt-5"
    >
      <StickyNav
        globalLitersPerSec={globalLitersPerSec}
        activeFlag={active.flag}
        activeName={active.name}
      />

      {/* ----------------------------- Header ----------------------------- */}
      <header className="glass-card mb-3 flex flex-col gap-3 p-3.5 sm:mb-5 sm:gap-4 sm:p-4 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
        <div className="min-w-0 lg:w-[34%]">
          <p className="eyebrow flex items-center gap-1.5">
            <Droplets
              size={13}
              className="text-hydro-deep"
              aria-hidden="true"
            />
            Fresh water taken since you opened this page
          </p>
          <p className="mt-1 font-mono text-[clamp(1.4rem,4.2vw,2.3rem)] font-bold leading-none text-ink">
            <LiveCounter ratePerSec={globalLitersPerSec} />
            <span className="ml-1.5 text-sm font-medium text-ink/55">
              litres
            </span>
          </p>
          <p
            className="mt-1.5 font-mono text-xs text-ink/70"
            aria-live="polite"
            aria-atomic="true"
          >
            {hovered ? (
              <>
                <span aria-hidden="true">{hovered.flag}</span>{" "}
                <span className="font-semibold text-sun-deep">
                  {hovered.name}
                </span>{" "}
                {hovered.hasWater ? (
                  <>
                    takes{" "}
                    <span className="tnum">
                      {nf.format(hovered.litersPerSec)}
                    </span>{" "}
                    litres a second
                  </>
                ) : (
                  <>publishes no withdrawal figure</>
                )}
              </>
            ) : (
              <>
                The whole world takes{" "}
                <span className="tnum">{nf.format(globalLitersPerSec)}</span>{" "}
                litres a second
              </>
            )}
          </p>
        </div>

        <div className="min-w-0 text-center lg:w-[32%]">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-sun-deep sm:text-[11px]">
            OpenGuard AI • EcoGlobe Live
          </p>
          <h1 className="mt-1.5 text-base font-bold leading-snug text-ink sm:text-lg">
            See how fast the world is using up its water and dirtying its air
          </h1>
          <p className="mt-1 text-[13px] leading-snug text-ink/70 sm:text-sm">
            <span className="tnum font-mono">{countries.length}</span> countries
            and <span className="tnum font-mono">{nf.format(regionTotal)}</span>{" "}
            states and regions across{" "}
            <span className="tnum font-mono">{regionCountryTotal}</span> of
            them, reading live.
          </p>
        </div>

        <div className="lg:w-[34%] lg:text-right">
          <Link
            href={`/country/${active.iso3}`}
            className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-parchment-100 shadow-glass transition-all duration-150 hover:-translate-y-0.5 hover:bg-sun-deep"
          >
            Open the {active.name} lab
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* ----------------------- The island you're on ---------------------- */}
      <div id="island" className="scroll-mt-20">
        <WorldStage
          countries={countries}
          groups={groups}
          activeIso3={active.iso3}
          onSelect={onSelect}
          onHover={onHover}
          land={land}
          openingIso3={openingIso3}
          openingRings={openingRings}
        />
      </div>

      {/* ------------------------- Everything else ------------------------- */}
      <div id="explore" className="scroll-mt-20">
        <ExploreTabs
          iso3={active.iso3}
          countryName={active.name}
          flag={active.flag}
          countries={countries}
          globalLitersPerSec={globalLitersPerSec}
          onSelect={onSelect}
        />
      </div>

      <div className="mt-4">
        <IslandLegend />
      </div>

      <Newsletter id="subscribe" />

      {/* ------------------------------ Footer ----------------------------- */}
      <footer className="glass-card mt-6 p-4 text-[11px] leading-relaxed text-ink/60 sm:mt-10 sm:p-5 sm:text-xs">
        <p className="font-semibold text-ink/70">
          Free, open source and non-commercial. No accounts, no cookies, no
          tracking, no personal data collected.
        </p>
        <p className="mt-1.5">
          Water withdrawal and sector shares: World Bank, sourced from FAO
          AQUASTAT. PM2.5 country baselines: World Bank. Live air quality and
          wind: Open-Meteo (CC BY 4.0). UK river flow: Environment Agency, Open
          Government Licence v3.0. Country outlines, coastlines, capitals and
          region names: Natural Earth (public domain). National figures are
          published averages for learning, not official readings.
        </p>
      </footer>
    </div>
  );
}
