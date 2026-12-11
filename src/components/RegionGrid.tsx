"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Radio, Search, Wind } from "lucide-react";

import type { RegionPayload, RegionReading } from "@/lib/region-telemetry";

interface Props {
  iso3: string;
  countryName: string;
  flag: string;
}

type SortKey = "dirtiest" | "cleanest" | "name" | "biggest";

const SORTS: Array<{ key: SortKey; label: string }> = [
  { key: "dirtiest", label: "Worst air first" },
  { key: "cleanest", label: "Cleanest first" },
  { key: "name", label: "A–Z" },
  { key: "biggest", label: "Largest first" },
];

const nf = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

function sortRows(rows: RegionReading[], key: SortKey): RegionReading[] {
  const out = [...rows];
  switch (key) {
    case "dirtiest":
      return out.sort((a, b) => b.pm25 - a.pm25);
    case "cleanest":
      return out.sort((a, b) => a.pm25 - b.pm25);
    case "biggest":
      return out.sort((a, b) => b.areaKm2 - a.areaKm2);
    default:
      return out.sort((a, b) => a.name.localeCompare(b.name, "en"));
  }
}

export default function RegionGrid({ iso3, countryName, flag }: Props) {
  const [data, setData] = useState<RegionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [sort, setSort] = useState<SortKey>("dirtiest");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);

  // Keep the last good payload on screen while the next country loads.
  const shownIso = useRef<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    setQuery("");
    setExpanded(false);

    fetch(`/api/regions/${iso3}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("bad status"))))
      .then((payload: RegionPayload) => {
        setData(payload);
        shownIso.current = iso3;
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === "AbortError") return;
        setFailed(true);
        setLoading(false);
      });

    return () => controller.abort();
  }, [iso3]);

  const fresh = data && shownIso.current === iso3 ? data : null;
  /** "state", "prefecture", "region or nation"… used throughout the copy. */
  const unit = fresh ? fresh.tierSingular.toLowerCase() : "region";

  const rows = useMemo(() => {
    if (!fresh) return [];
    const q = query.trim().toLowerCase();
    const filtered = q
      ? fresh.regions.filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            (r.code ?? "").toLowerCase().includes(q),
        )
      : fresh.regions;
    return sortRows(filtered, sort);
  }, [fresh, sort, query]);

  const PREVIEW = 9;
  const visible =
    expanded || rows.length <= PREVIEW ? rows : rows.slice(0, PREVIEW);
  const worst = useMemo(
    () => (fresh ? sortRows(fresh.regions, "dirtiest")[0] : null),
    [fresh],
  );
  const best = useMemo(
    () => (fresh ? sortRows(fresh.regions, "cleanest")[0] : null),
    [fresh],
  );

  return (
    <section className="mt-12" aria-label={`Regions of ${countryName}`}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="marker">
            <span className="marker-num">02</span>
            <h2 className="display text-[clamp(1.6rem,3.6vw,2.4rem)] leading-none text-ink">
              <span aria-hidden="true">{flag}</span> {countryName} &mdash; every{" "}
              {unit}
            </h2>
            <span className="marker-rule" />
          </div>
          <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-ink/70">
            National averages hide a lot. These are live air readings taken at
            each {unit}&rsquo;s own coordinates, so you can see which parts of a
            country are actually breathing the worst of it.
          </p>
        </div>

        {fresh ? (
          <span
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/70 px-2.5 py-1 font-mono text-[11px] text-ink/70"
            title={fresh.syncStatus}
          >
            <Radio
              size={11}
              className={fresh.liveCount > 0 ? "text-clean-deep" : "text-ink/40"}
              aria-hidden="true"
            />
            <span className="tnum">{fresh.liveCount}</span>/
            <span className="tnum">{fresh.regions.length}</span> live
          </span>
        ) : null}
      </div>

      {/* --------------------------- Quick summary -------------------------- */}
      {fresh && worst && best && fresh.regions.length > 1 ? (
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <div className="glass-card flex items-center gap-3 p-4">
            <span
              className="h-9 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: worst.bandColor }}
            />
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-ink/55">
                Worst air right now
              </p>
              <p className="truncate text-sm font-semibold text-ink">
                {worst.name}
              </p>
            </div>
            <p className="ml-auto shrink-0 text-right font-mono">
              <span className="text-lg font-bold" style={{ color: worst.bandColor }}>
                <span className="tnum">{worst.pm25.toFixed(1)}</span>
              </span>
              <span className="ml-1 text-[11px] text-ink/50">µg/m³</span>
            </p>
          </div>
          <div className="glass-card flex items-center gap-3 p-4">
            <span
              className="h-9 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: best.bandColor }}
            />
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-ink/55">
                Cleanest right now
              </p>
              <p className="truncate text-sm font-semibold text-ink">
                {best.name}
              </p>
            </div>
            <p className="ml-auto shrink-0 text-right font-mono">
              <span className="text-lg font-bold" style={{ color: best.bandColor }}>
                <span className="tnum">{best.pm25.toFixed(1)}</span>
              </span>
              <span className="ml-1 text-[11px] text-ink/50">µg/m³</span>
            </p>
          </div>
        </div>
      ) : null}

      {/* ----------------------------- Controls ---------------------------- */}
      <div className="glass-card p-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <label className="relative flex min-w-[11rem] flex-1 items-center">
            <Search
              size={13}
              className="pointer-events-none absolute left-3 text-ink/40"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Find a ${unit}\u2026`}
              aria-label={`Search regions of ${countryName}`}
              className="w-full rounded-full border border-ink/12 bg-white/70 py-2 pl-8 pr-3 text-sm text-ink placeholder:text-ink/40 focus:border-sun-deep focus:outline-none focus:ring-2 focus:ring-sun-deep/20"
            />
          </label>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Sort regions">
            {SORTS.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setSort(s.key)}
                aria-pressed={sort === s.key}
                className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                  sort === s.key
                    ? "bg-ink text-parchment-100"
                    : "bg-ink/[0.06] text-ink/65 hover:bg-ink/10 hover:text-ink"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* ------------------------------ Rows ----------------------------- */}
        {loading && !fresh ? (
          <p className="flex items-center gap-2 py-8 text-sm text-ink/60">
            <Loader2 size={15} className="animate-spin" aria-hidden="true" />
            Reading the air over every {countryName} {unit}…
          </p>
        ) : failed && !fresh ? (
          <p className="py-8 text-sm text-ink/70">
            Those readings would not load just now. The rest of the page is
            unaffected — try again in a moment.
          </p>
        ) : rows.length === 0 ? (
          <p className="py-8 text-sm text-ink/70">
            Nothing matches &ldquo;{query}&rdquo;.
          </p>
        ) : (
          <>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((r) => (
                <li
                  key={`${r.name}-${r.lat}-${r.lon}`}
                  className="group relative overflow-hidden rounded-xl border border-ink/8 bg-white/55 p-2.5 transition-colors hover:border-ink/20 hover:bg-white/80 sm:p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold leading-tight text-ink">
                        {r.name}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[10px] uppercase tracking-wider text-ink/45">
                        {r.code ?? r.kind ?? "Region"}
                      </p>
                    </div>
                    <span
                      className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold"
                      style={{
                        backgroundColor: `${r.bandColor}22`,
                        color: r.bandColor,
                      }}
                    >
                      {r.bandLabel}
                    </span>
                  </div>

                  <div className="mt-2 flex items-end gap-3">
                    <p className="font-mono leading-none">
                      <span
                        className="text-[19px] font-bold sm:text-[22px]"
                        style={{ color: r.bandColor }}
                      >
                        <span className="tnum">{r.pm25.toFixed(1)}</span>
                      </span>
                      <span className="ml-1 text-[10px] text-ink/50">
                        µg/m³ PM2.5
                      </span>
                    </p>
                    <p className="ml-auto flex items-center gap-1 font-mono text-[10px] text-ink/55">
                      <Wind size={10} aria-hidden="true" />
                      <span className="tnum">{r.windSpeedKmh.toFixed(0)}</span>
                      km/h
                    </p>
                  </div>

                  {/* Share of national land area — real arithmetic, not a model. */}
                  <div className="mt-2 flex items-center gap-2">
                    <span className="h-[3px] flex-1 overflow-hidden rounded-full bg-ink/8">
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${Math.min(100, r.areaShare * 100)}%`,
                          backgroundColor: r.bandColor,
                          opacity: 0.55,
                        }}
                      />
                    </span>
                    <span className="font-mono text-[10px] text-ink/40">
                      <span className="tnum">{nf.format(r.areaKm2)}</span> km²
                    </span>
                  </div>

                  {r.inversion ? (
                    <p className="mt-2 rounded-md bg-smog-low/15 px-2 py-1 text-[10px] font-medium leading-snug text-smog-deep">
                      Wind under 13 km/h — pollution is sitting still here
                    </p>
                  ) : null}

                  {!r.live ? (
                    <p className="mt-2 text-[10px] text-ink/45">
                      National baseline (live read unavailable)
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>

            {rows.length > PREVIEW ? (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="mt-3 w-full rounded-lg border border-ink/12 py-2 text-xs font-semibold text-ink/70 transition-colors hover:bg-ink/[0.04] hover:text-ink"
              >
                {expanded
                  ? "Collapse"
                  : `Show all ${rows.length} — ${rows.length - PREVIEW} more`}
              </button>
            ) : null}
          </>
        )}

        {fresh ? (
          <p className="mt-4 border-t border-ink/10 pt-3 text-[11px] leading-relaxed text-ink/50">
            {fresh.attribution} {fresh.syncStatus}
            {fresh.observedAt ? ` · reading hour ${fresh.observedAt}` : ""}.
          </p>
        ) : null}
      </div>
    </section>
  );
}
