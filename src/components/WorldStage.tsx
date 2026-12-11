"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Droplets, Hand, Wind } from "lucide-react";

import CountryPicker from "./CountryPicker";
import Globe from "./Globe";
import IslandScene, { seedFromString } from "./IslandScene";
import LiveCounter from "./LiveCounter";
import type { LonLat } from "@/lib/globe-data";
import type { ContinentGroup, PillCountry, Ring } from "./LandingExperience";

interface Props {
  /** Flat, continent-ordered list — the order you travel in. */
  countries: PillCountry[];
  groups: ContinentGroup[];
  activeIso3: string;
  onSelect: (iso3: string) => void;
  /** Fires as the pointer passes over a globe dot or a country pill. */
  onHover: (iso3: string | null) => void;
  land: LonLat[][];
  /** The opening country's outline, rendered server-side to avoid a flash. */
  openingIso3: string;
  openingRings: Ring[];
}

const nf = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

/** PM2.5 to a plain-language verdict, matching the app's bands. */
function airWord(pm25: number): { label: string; color: string } {
  if (pm25 <= 12) return { label: "Good", color: "#10B981" };
  if (pm25 <= 35) return { label: "Fair", color: "#F59E0B" };
  if (pm25 <= 53) return { label: "Poor", color: "#F97316" };
  return { label: "Very poor", color: "#EF4444" };
}

export default function WorldStage({
  countries,
  groups,
  activeIso3,
  onSelect,
  onHover,
  land,
  openingIso3,
  openingRings,
}: Props) {
  const index = Math.max(
    0,
    countries.findIndex((c) => c.iso3 === activeIso3),
  );
  const active = countries[index] ?? countries[0];

  /* --------------------- Outlines, fetched on demand --------------------- */
  // Every country in the world is navigable, so geometry arrives one island
  // at a time rather than all at once. Already-seen shapes stay in memory.
  const cacheRef = useRef<Map<string, Ring[]>>(
    new Map([[openingIso3, openingRings]]),
  );
  const [rings, setRings] = useState<Ring[]>(
    activeIso3 === openingIso3 ? openingRings : [],
  );

  useEffect(() => {
    const cached = cacheRef.current.get(activeIso3);
    if (cached) {
      setRings(cached);
      return;
    }
    const controller = new AbortController();
    fetch(`/api/shape/${activeIso3}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("bad status"))))
      .then((payload: { iso3: string; rings: Ring[] }) => {
        cacheRef.current.set(activeIso3, payload.rings);
        setRings(payload.rings);
      })
      .catch(() => {
        // A missing outline just means the generic island is drawn instead.
        if (!controller.signal.aborted) setRings([]);
      });
    return () => controller.abort();
  }, [activeIso3]);

  /* ------------------------------ Travel --------------------------------- */
  const travel = useCallback(
    (delta: number) => {
      if (countries.length === 0) return;
      const next = (index + delta + countries.length) % countries.length;
      onSelect(countries[next].iso3);
    },
    [countries, index, onSelect],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Don't hijack arrows while someone is typing in a search box.
      const el = document.activeElement;
      if (
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        travel(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        travel(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [travel]);

  /* ------------------------- Swipe on the island ------------------------- */
  const swipe = useRef({ down: false, x: 0, fired: false });

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    swipe.current = { down: true, x: e.clientX, fired: false };
  }, []);

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!swipe.current.down || swipe.current.fired) return;
      const dx = e.clientX - swipe.current.x;
      if (Math.abs(dx) > 64) {
        swipe.current.fired = true;
        travel(dx < 0 ? 1 : -1);
      }
    },
    [travel],
  );

  const endSwipe = useCallback(() => {
    swipe.current.down = false;
  }, []);

  /* --------------------------- Derived display --------------------------- */
  const air = airWord(active.pm25);

  const globeMarkers = useMemo(
    () =>
      countries.map((c) => ({
        iso3: c.iso3,
        name: c.name,
        flag: c.flag,
        lat: c.lat,
        lon: c.lon,
        litersPerSec: c.litersPerSec,
        pm25: c.pm25,
      })),
    [countries],
  );

  const sectors = [
    { key: "Farming", value: active.sectors.agriculture, color: "#10B981" },
    { key: "Industry", value: active.sectors.industry, color: "#F97316" },
    { key: "Homes", value: active.sectors.municipal, color: "#38BDF8" },
  ];

  return (
    <section aria-label="The island you are looking at">
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)]">
        {/* ============================ The island ========================== */}
        <div
          className="frame relative select-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endSwipe}
          onPointerLeave={endSwipe}
        >
          <IslandScene
            key={active.iso3}
            seed={seedFromString(active.iso3)}
            litersPerSec={active.litersPerSec}
            pm25={active.pm25}
            windSpeedKmh={active.windSpeedKmh}
            rings={rings}
            detail="full"
            background="none"
            className="block h-[clamp(300px,54vh,620px)] w-full"
            ariaLabel={`${active.name}, drawn from its real outline, floating as an island.`}
          />

          {/* Who you're looking at */}
          <div className="pointer-events-none absolute left-4 top-4 max-w-[76%] sm:left-5 sm:top-5">
            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-ink/55 sm:text-[10px]">
              You are looking at
            </p>
            <h2 className="display mt-1 flex items-center gap-2 text-[clamp(1.6rem,5.4vw,3.4rem)] leading-[0.95] text-ink sm:gap-2.5">
              <span aria-hidden="true" className="text-[0.6em]">
                {active.flag}
              </span>
              {active.name}
            </h2>
            <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.14em] text-ink/50 sm:text-xs sm:tracking-[0.16em]">
              {active.continent} ·{" "}
              <span className="tnum font-mono">
                {String(index + 1).padStart(2, "0")}
              </span>{" "}
              of {countries.length}
            </p>
          </div>

          {/* Travel arrows */}
          <button
            type="button"
            onClick={() => travel(-1)}
            aria-label="Previous country"
            className="absolute left-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-white/40 bg-white/60 text-ink/70 backdrop-blur-sm transition-all hover:-translate-x-0.5 hover:bg-white hover:text-ink sm:left-3 sm:h-10 sm:w-10"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={() => travel(1)}
            aria-label="Next country"
            className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-white/40 bg-white/60 text-ink/70 backdrop-blur-sm transition-all hover:translate-x-0.5 hover:bg-white hover:text-ink sm:right-3 sm:h-10 sm:w-10"
          >
            <ChevronRight size={18} />
          </button>

          {/* Live readings */}
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-end justify-between gap-2 sm:bottom-5 sm:left-5 sm:right-5">
            <div className="rounded-2xl border border-white/35 bg-white/70 px-3 py-2 backdrop-blur-sm sm:px-3.5 sm:py-2.5">
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-ink/55 sm:text-[10px]">
                {active.hasWater ? "Taken since you arrived" : "Water withdrawal"}
              </p>
              {active.hasWater ? (
                <>
                  <p className="mt-0.5 font-mono text-[clamp(1rem,3vw,1.6rem)] font-bold leading-none text-ink">
                    <LiveCounter
                      key={active.iso3}
                      ratePerSec={active.litersPerSec}
                    />
                    <span className="ml-1.5 text-[10px] font-medium text-ink/55 sm:text-[11px]">
                      litres
                    </span>
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-ink/60 sm:text-[11px]">
                    <Droplets
                      size={10}
                      className="mr-1 inline text-hydro-deep"
                      aria-hidden="true"
                    />
                    <span className="tnum">
                      {nf.format(active.litersPerSec)}
                    </span>{" "}
                    litres every second
                  </p>
                </>
              ) : (
                <p className="mt-0.5 max-w-[16rem] text-[11px] leading-snug text-ink/70">
                  Not published for {active.name}. The air readings below are
                  still measured live.
                </p>
              )}
            </div>

            <div
              className="rounded-2xl border border-white/35 bg-white/70 px-3 py-2 text-right backdrop-blur-sm sm:px-3.5 sm:py-2.5"
              style={{ borderBottomColor: air.color }}
            >
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-ink/55 sm:text-[10px]">
                Air right now
              </p>
              <p
                className="mt-0.5 font-mono text-[clamp(1rem,3vw,1.6rem)] font-bold leading-none"
                style={{ color: air.color }}
              >
                <span className="tnum">{active.pm25.toFixed(0)}</span>
                <span className="ml-1 text-[10px] font-medium text-ink/55 sm:text-[11px]">
                  µg/m³
                </span>
              </p>
              <p className="mt-1 font-mono text-[10px] text-ink/60 sm:text-[11px]">
                <Wind size={10} className="mr-1 inline" aria-hidden="true" />
                {air.label} ·{" "}
                <span className="tnum">{active.windSpeedKmh.toFixed(0)}</span>{" "}
                km/h
              </p>
            </div>
          </div>

          <p className="pointer-events-none absolute bottom-5 left-1/2 hidden -translate-x-1/2 items-center gap-1.5 rounded-full bg-ink/70 px-3 py-1 text-[10px] font-medium text-parchment-100 xl:flex">
            <Hand size={10} aria-hidden="true" />
            Drag, or use ← →
          </p>
        </div>

        {/* ============================== The globe ========================= */}
        <div className="flex flex-col gap-3 sm:gap-4">
          <div className="glass-card overflow-hidden p-3 sm:p-4">
            <div className="mb-2 flex items-baseline justify-between gap-2 sm:mb-3">
              <h3 className="eyebrow">Jump anywhere</h3>
              <span className="font-mono text-[10px] uppercase tracking-wider text-ink/45">
                Live · 60fps
              </span>
            </div>

            <Globe
              land={land}
              markers={globeMarkers}
              activeIso3={active.iso3}
              onSelect={onSelect}
              onHover={onHover}
              className="mx-auto block aspect-square w-full max-w-[15rem] sm:max-w-[20rem] lg:max-w-none"
            />

            <p className="mt-2 text-center text-[11px] leading-snug text-ink/60">
              Spin it with a drag. Each dot is a country — bigger means it takes
              more water, redder means dirtier air. Click one to travel.
            </p>
          </div>

          {/* --------------------------- Data rail -------------------------- */}
          <div className="glass-card p-4">
            <h3 className="eyebrow mb-3">
              Who uses {active.name}&rsquo;s water
            </h3>

            <div className="flex h-7 w-full overflow-hidden rounded-lg border border-ink/10">
              {sectors.map((s) => (
                <div
                  key={s.key}
                  className="grid place-items-center transition-[width] duration-700 ease-out"
                  style={{ width: `${s.value}%`, backgroundColor: s.color }}
                  title={`${s.key}: ${s.value}%`}
                >
                  <span className="font-mono text-[10px] font-bold text-white/95">
                    {s.value >= 14 ? `${s.value}%` : ""}
                  </span>
                </div>
              ))}
            </div>

            <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
              {sectors.map((s) => (
                <li
                  key={s.key}
                  className="flex items-center gap-1.5 text-[11px] text-ink/70"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  {s.key} <span className="tnum font-mono">{s.value}%</span>
                </li>
              ))}
            </ul>

            {active.sectorsAreWorldAverage ? (
              <p className="mt-2 text-[10px] leading-snug text-ink/50">
                {active.name} does not publish a sector split, so this shows the
                world average.
              </p>
            ) : null}

            <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-ink/10 pt-3">
              <div>
                <dt className="text-[10px] uppercase tracking-wider text-ink/50">
                  Taken each year
                </dt>
                <dd className="font-mono text-sm font-bold text-ink">
                  {active.hasWater ? (
                    <>
                      <span className="tnum">
                        {active.withdrawalKm3PerYear >= 10
                          ? nf.format(active.withdrawalKm3PerYear)
                          : active.withdrawalKm3PerYear.toFixed(2)}
                      </span>
                      <span className="ml-1 text-[10px] font-medium text-ink/55">
                        km³
                      </span>
                    </>
                  ) : (
                    <span className="text-ink/45">—</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-wider text-ink/50">
                  Every second
                </dt>
                <dd className="font-mono text-sm font-bold text-hydro-deep">
                  {active.hasWater ? (
                    <>
                      <span className="tnum">
                        {nf.format(active.litersPerSec)}
                      </span>
                      <span className="ml-1 text-[10px] font-medium text-ink/55">
                        L
                      </span>
                    </>
                  ) : (
                    <span className="text-ink/45">—</span>
                  )}
                </dd>
              </div>
            </dl>

            <p className="mt-3 border-t border-ink/10 pt-3 text-xs leading-relaxed text-ink/75">
              {active.headlineCause}
            </p>

            <Link
              href={`/country/${active.iso3}`}
              className="mt-3 flex items-center justify-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-parchment-100 transition-all duration-150 hover:-translate-y-0.5 hover:bg-sun-deep"
            >
              Open the {active.name} lab
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* ====================== Continent + country rail ==================== */}
      <div className="mt-3 sm:mt-4">
        <CountryPicker
          groups={groups}
          countries={countries}
          activeIso3={active.iso3}
          onSelect={onSelect}
          onHover={onHover}
        />
      </div>
    </section>
  );
}
