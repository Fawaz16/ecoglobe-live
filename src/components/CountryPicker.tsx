"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Globe2, Search, X } from "lucide-react";

import type { ContinentGroup, PillCountry } from "./LandingExperience";

interface Props {
  groups: ContinentGroup[];
  countries: PillCountry[];
  activeIso3: string;
  onSelect: (iso3: string) => void;
  onHover: (iso3: string | null) => void;
}

const ALL = "All";

export default function CountryPicker({
  groups,
  countries,
  activeIso3,
  onSelect,
  onHover,
}: Props) {
  const active = countries.find((c) => c.iso3 === activeIso3);
  const [continent, setContinent] = useState<string>(
    active?.continent ?? groups[0]?.continent ?? ALL,
  );
  const [query, setQuery] = useState("");
  const stripRef = useRef<HTMLDivElement | null>(null);

  // Follow the globe: picking a country elsewhere moves the tab to match.
  useEffect(() => {
    if (active && !query) setContinent(active.continent);
  }, [active, query]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base =
      q || continent === ALL
        ? countries
        : (groups.find((g) => g.continent === continent)?.countries ?? []);
    if (!q) return base;
    return countries
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) || c.iso3.toLowerCase().includes(q),
      )
      .slice(0, 60);
  }, [countries, groups, continent, query]);

  // Keep the selected pill in view as you travel. This scrolls the strip
  // itself rather than calling scrollIntoView, which would also scroll every
  // ancestor — including the window, yanking the page down on first paint.
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const el = strip.querySelector<HTMLElement>('[data-active="true"]');
    if (!el) return;
    const target =
      el.offsetTop - strip.clientHeight / 2 + el.offsetHeight / 2;
    strip.scrollTo({
      top: Math.max(0, target),
      behavior: strip.scrollTop === 0 ? "auto" : "smooth",
    });
  }, [activeIso3, continent, query]);

  return (
    <nav
      className="glass-card p-3 sm:p-4"
      aria-label="Travel between continents and countries"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            setContinent(ALL);
            setQuery("");
          }}
          aria-pressed={continent === ALL && !query}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
            continent === ALL && !query
              ? "bg-ink text-parchment-100 shadow-glass"
              : "bg-ink/[0.06] text-ink/70 hover:bg-ink/12 hover:text-ink"
          }`}
        >
          <Globe2 size={12} aria-hidden="true" />
          Everywhere
          <span className="font-mono text-[10px] opacity-60">
            {countries.length}
          </span>
        </button>

        {groups.map((g) => {
          const on = g.continent === continent && !query;
          return (
            <button
              key={g.continent}
              type="button"
              onClick={() => {
                setContinent(g.continent);
                setQuery("");
              }}
              aria-pressed={on}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                on
                  ? "bg-ink text-parchment-100 shadow-glass"
                  : "bg-ink/[0.06] text-ink/70 hover:bg-ink/12 hover:text-ink"
              }`}
            >
              {g.continent}
              <span className="ml-1.5 font-mono text-[10px] opacity-60">
                {g.countries.length}
              </span>
            </button>
          );
        })}

        <label className="relative ml-auto flex min-w-[9.5rem] flex-1 items-center sm:max-w-[16rem]">
          <Search
            size={13}
            className="pointer-events-none absolute left-3 text-ink/40"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${countries.length} countries…`}
            aria-label="Search countries"
            className="w-full rounded-full border border-ink/12 bg-white/70 py-1.5 pl-8 pr-7 text-xs text-ink placeholder:text-ink/40 focus:border-sun-deep focus:outline-none focus:ring-2 focus:ring-sun-deep/20"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2 grid h-5 w-5 place-items-center rounded-full text-ink/45 hover:bg-ink/10 hover:text-ink"
            >
              <X size={11} />
            </button>
          ) : null}
        </label>
      </div>

      <div
        ref={stripRef}
        className="mt-3 flex max-h-[7.5rem] flex-wrap gap-1.5 overflow-y-auto border-t border-ink/10 pt-3"
      >
        {shown.length === 0 ? (
          <p className="py-2 text-xs text-ink/60">
            No country matches &ldquo;{query}&rdquo;.
          </p>
        ) : (
          shown.map((c) => {
            const on = c.iso3 === activeIso3;
            return (
              <button
                key={c.iso3}
                type="button"
                data-active={on}
                onClick={() => onSelect(c.iso3)}
                onMouseEnter={() => onHover(c.iso3)}
                onMouseLeave={() => onHover(null)}
                onFocus={() => onHover(c.iso3)}
                onBlur={() => onHover(null)}
                aria-pressed={on}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition-all duration-150 ${
                  on
                    ? "bg-sun-deep text-white shadow-glass"
                    : "bg-white/60 text-ink/75 hover:bg-white hover:text-ink"
                }`}
              >
                <span aria-hidden="true">{c.flag}</span>
                {c.name}
              </button>
            );
          })
        )}
      </div>
    </nav>
  );
}
