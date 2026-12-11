"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Cpu, Factory, Home, Sprout } from "lucide-react";

export interface DrainCountry {
  iso3: string;
  name: string;
  flag: string;
  withdrawalKm3PerYear: number;
  withdrawalYear: number | null;
  hasWater: boolean;
  litersPerSec: number;
  sectors: { agriculture: number; industry: number; municipal: number };
}

interface Props {
  countries: DrainCountry[];
  globalLitersPerSec: number;
  onSelect: (iso3: string) => void;
}

const nf = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

/**
 * The global split of freshwater withdrawal by sector (FAO AQUASTAT).
 * These are the headline world shares, not an average of the 20 countries
 * this app tracks.
 */
const WORLD_SECTORS = [
  {
    key: "agriculture",
    label: "Farming",
    detail: "Irrigating crops and watering livestock",
    share: 70,
    color: "#10B981",
    Icon: Sprout,
  },
  {
    key: "industry",
    label: "Industry & energy",
    detail: "Factories, mines, and cooling power stations",
    share: 19,
    color: "#F97316",
    Icon: Factory,
  },
  {
    key: "municipal",
    label: "Homes & cities",
    detail: "Taps, toilets, showers, street cleaning",
    share: 11,
    color: "#38BDF8",
    Icon: Home,
  },
] as const;

/** Reveal the bars once the section scrolls into view. */
function useInView<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          obs.disconnect();
        }
      },
      { threshold: 0.18 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [seen]);

  return { ref, seen };
}

export default function GlobalDrain({
  countries,
  globalLitersPerSec,
  onSelect,
}: Props) {
  const { ref, seen } = useInView<HTMLDivElement>();
  const [showAll, setShowAll] = useState(false);

  // Only countries that actually publish a figure can be ranked.
  const ranked = useMemo(
    () =>
      countries
        .filter((c) => c.hasWater && c.withdrawalKm3PerYear > 0)
        .sort((a, b) => b.withdrawalKm3PerYear - a.withdrawalKm3PerYear),
    [countries],
  );

  const unpublished = countries.length - ranked.length;
  const top = showAll ? ranked : ranked.slice(0, 10);
  const max = ranked[0]?.withdrawalKm3PerYear || 1;

  /**
   * Google's 2023 data-centre withdrawal, 6.1 billion US gallons, in litres —
   * then expressed as seconds of total world withdrawal, which is arithmetic
   * on two published figures rather than a new claim.
   */
  const googleLitres = 6.1e9 * 3.785411784;
  const googleSeconds = googleLitres / globalLitersPerSec;

  return (
    <section className="mt-12" aria-label="Where the world's fresh water goes">
      <div className="mb-4">
        <div className="marker">
          <span className="marker-num">04</span>
          <h2 className="display text-[clamp(1.6rem,3.6vw,2.4rem)] leading-none text-ink">
            Where the world&rsquo;s fresh water goes
          </h2>
          <span className="marker-rule" />
        </div>
        <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-ink/70">
          Every second, people pull about{" "}
          <span className="tnum font-mono font-semibold text-ink">
            {nf.format(globalLitersPerSec)}
          </span>{" "}
          litres of fresh water out of rivers, lakes and underground stores.
          Here is who is pulling, and how hard.
        </p>
      </div>

      <div
        ref={ref}
        className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]"
      >
        {/* ------------------------- The sector split ------------------------ */}
        <div className="glass-card p-5">
          <h3 className="eyebrow mb-4">What it is used for</h3>

          {/* One bar, three parts — the whole world's water in a single line. */}
          <div className="flex h-11 w-full overflow-hidden rounded-xl border border-ink/10">
            {WORLD_SECTORS.map((s) => (
              <div
                key={s.key}
                className="relative grid place-items-center transition-[width] duration-[1100ms] ease-out"
                style={{
                  width: seen ? `${s.share}%` : "0%",
                  backgroundColor: s.color,
                }}
                title={`${s.label}: ${s.share}%`}
              >
                <span className="font-mono text-xs font-bold text-white/95">
                  {s.share >= 15 ? `${s.share}%` : ""}
                </span>
              </div>
            ))}
          </div>

          <ul className="mt-4 space-y-3">
            {WORLD_SECTORS.map((s) => (
              <li key={s.key} className="flex items-start gap-3">
                <span
                  className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg"
                  style={{ backgroundColor: `${s.color}22`, color: s.color }}
                >
                  <s.Icon size={14} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    {s.label}{" "}
                    <span className="font-mono text-ink/55">
                      <span className="tnum">{s.share}</span>%
                    </span>
                  </p>
                  <p className="text-xs leading-snug text-ink/65">{s.detail}</p>
                </div>
              </li>
            ))}
          </ul>

          <p className="mt-4 border-t border-ink/10 pt-3 text-[11px] leading-relaxed text-ink/50">
            Shares are of total freshwater withdrawal worldwide. Source: FAO
            AQUASTAT.
          </p>
        </div>

        {/* --------------------------- The leaderboard ----------------------- */}
        <div className="glass-card p-5">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h3 className="eyebrow">Who takes the most</h3>
            <span className="font-mono text-[11px] text-ink/45">km³ a year</span>
          </div>

          <ol
            className={`space-y-2 ${showAll ? "max-h-[26rem] overflow-y-auto pr-1" : ""}`}
          >
            {top.map((c, i) => {
              const pct = (c.withdrawalKm3PerYear / max) * 100;
              return (
                <li key={c.iso3}>
                  <button
                    type="button"
                    onClick={() => onSelect(c.iso3)}
                    className="group grid w-full grid-cols-[1.2rem_1.35rem_minmax(0,1fr)_3.4rem] items-center gap-2 rounded-lg px-1 py-1 text-left transition-colors hover:bg-ink/[0.04]"
                  >
                    <span className="font-mono text-[11px] text-ink/40">
                      <span className="tnum">{i + 1}</span>
                    </span>
                    <span aria-hidden="true" className="text-sm">
                      {c.flag}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-medium text-ink group-hover:text-sun-deep">
                        {c.name}
                      </span>
                      <span className="mt-1 block h-[5px] w-full overflow-hidden rounded-full bg-ink/8">
                        <span
                          className="block h-full rounded-full bg-gradient-to-r from-hydro-light to-hydro-deep transition-[width] duration-[900ms] ease-out"
                          style={{
                            width: seen ? `${pct}%` : "0%",
                            transitionDelay: `${i * 55}ms`,
                          }}
                        />
                      </span>
                    </span>
                    <span className="text-right font-mono text-[12px] font-semibold text-ink/80">
                      <span className="tnum">
                        {c.withdrawalKm3PerYear >= 10
                          ? nf.format(c.withdrawalKm3PerYear)
                          : c.withdrawalKm3PerYear.toFixed(1)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          {ranked.length > 10 ? (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="mt-3 w-full rounded-lg border border-ink/12 py-2 text-xs font-semibold text-ink/70 transition-colors hover:bg-ink/[0.04] hover:text-ink"
            >
              {showAll
                ? "Show the top 10 only"
                : `Show all ${ranked.length} countries`}
            </button>
          ) : null}

          <p className="mt-3 text-[11px] leading-relaxed text-ink/50">
            Total freshwater withdrawal, all sectors. Click a country to travel
            there. Source: World Bank, from FAO AQUASTAT.
            {unpublished > 0
              ? ` ${unpublished} of the ${countries.length} countries here publish no withdrawal figure, so they are not ranked.`
              : ""}
          </p>
        </div>
      </div>

      {/* ------------------- The two drains people ask about ---------------- */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <article className="glass-card relative overflow-hidden p-5">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "radial-gradient(110% 130% at 100% 0%, rgba(16,185,129,0.14) 0%, transparent 58%)",
            }}
          />
          <div className="relative">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-clean/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-clean-deep">
              <Sprout size={11} aria-hidden="true" />
              The biggest drain
            </span>
            <h3 className="display mt-3 text-[clamp(1.25rem,2.6vw,1.75rem)] leading-tight text-ink">
              Farming, by a very long way
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink/80">
              Nothing else comes close. Seven in ten litres withdrawn worldwide
              go to agriculture, and a large share never reaches a plant —
              it evaporates from open channels or soaks past the roots. Where
              irrigation runs on pumped groundwater, the water taken is often
              older than the farm taking it.
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-white/55 p-3">
                <dt className="text-[11px] uppercase tracking-wider text-ink/55">
                  One cotton T-shirt
                </dt>
                <dd className="mt-0.5 font-mono text-lg font-bold text-clean-deep">
                  <span className="tnum">2,700</span>
                  <span className="ml-1 text-xs font-medium text-ink/55">
                    litres
                  </span>
                </dd>
              </div>
              <div className="rounded-xl bg-white/55 p-3">
                <dt className="text-[11px] uppercase tracking-wider text-ink/55">
                  One kilo of beef
                </dt>
                <dd className="mt-0.5 font-mono text-lg font-bold text-clean-deep">
                  <span className="tnum">15,000</span>
                  <span className="ml-1 text-xs font-medium text-ink/55">
                    litres
                  </span>
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-[11px] leading-relaxed text-ink/50">
              Product footprints: Water Footprint Network. Sector share: FAO
              AQUASTAT.
            </p>
          </div>
        </article>

        <article className="glass-card relative overflow-hidden p-5">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "radial-gradient(110% 130% at 100% 0%, rgba(30,27,56,0.12) 0%, transparent 58%)",
            }}
          />
          <div className="relative">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink">
              <Cpu size={11} aria-hidden="true" />
              The one in the headlines
            </span>
            <h3 className="display mt-3 text-[clamp(1.25rem,2.6vw,1.75rem)] leading-tight text-ink">
              AI data centres
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink/80">
              Data centres drink because they evaporate water to stay cool.
              Google reported about{" "}
              <strong className="font-semibold">23 billion litres</strong>{" "}
              withdrawn across its data centres in 2023 — which works out to
              roughly{" "}
              <strong className="font-semibold">
                {googleSeconds < 120
                  ? `${Math.round(googleSeconds)} seconds`
                  : `${(googleSeconds / 60).toFixed(1)} minutes`}
              </strong>{" "}
              of the whole world&rsquo;s water withdrawal. So it is small
              nationally and enormous locally: it concentrates in a handful of
              hot, dry places, next to towns on the same aquifer.
            </p>
            <div className="mt-4 rounded-xl border border-ink/10 bg-white/55 p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink/55">
                Water behind one AI answer
              </p>
              <div className="mt-2 flex items-end gap-2 font-mono">
                <span className="text-lg font-bold text-ink">
                  <span className="tnum">0.3</span>
                </span>
                <span className="mb-0.5 text-xs text-ink/50">to</span>
                <span className="text-lg font-bold text-ink">
                  <span className="tnum">50</span>
                </span>
                <span className="mb-0.5 text-xs text-ink/50">ml</span>
              </div>
              <p className="mt-1.5 text-xs leading-snug text-ink/65">
                Published estimates sit about a hundredfold apart. The low end
                is Google&rsquo;s own 2025 measurement of a median Gemini text
                prompt; the high end comes from a 2023 UC Riverside study that
                also counts water evaporated at the power station. Anyone
                quoting you one confident number is hiding that gap.
              </p>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-ink/50">
              Sources: Google 2024 Environmental Report (2023 data) and Google
              (2025); Li et al., UC Riverside (2023).
            </p>
          </div>
        </article>
      </div>
    </section>
  );
}
