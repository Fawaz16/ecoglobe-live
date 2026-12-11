"use client";

import { useState } from "react";
import { Droplets, Lightbulb, MapPinned } from "lucide-react";

import DidYouKnow from "./DidYouKnow";
import GlobalDrain, { type DrainCountry } from "./GlobalDrain";
import RegionGrid from "./RegionGrid";

type TabKey = "regions" | "facts" | "drain";

interface Props {
  iso3: string;
  countryName: string;
  flag: string;
  countries: DrainCountry[];
  globalLitersPerSec: number;
  onSelect: (iso3: string) => void;
}

/**
 * Three deep sections behind one tab bar.
 *
 * Stacked, these ran to four screens of scrolling and most people never
 * reached the bottom. One panel at a time keeps the whole thing within reach
 * on a phone while losing nothing.
 */
export default function ExploreTabs({
  iso3,
  countryName,
  flag,
  countries,
  globalLitersPerSec,
  onSelect,
}: Props) {
  const [tab, setTab] = useState<TabKey>("regions");

  const TABS: Array<{
    key: TabKey;
    label: string;
    short: string;
    Icon: typeof MapPinned;
  }> = [
    { key: "regions", label: `Inside ${countryName}`, short: "Regions", Icon: MapPinned },
    { key: "facts", label: "Did you know", short: "Facts", Icon: Lightbulb },
    { key: "drain", label: "Where the water goes", short: "World", Icon: Droplets },
  ];

  return (
    <section className="mt-5 sm:mt-7" aria-label="Explore the data">
      <div
        role="tablist"
        aria-label="Explore the data"
        className="glass-card flex gap-1 overflow-x-auto p-1.5"
      >
        {TABS.map((t) => {
          const on = t.key === tab;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              id={`tab-${t.key}`}
              aria-selected={on}
              aria-controls={`panel-${t.key}`}
              onClick={() => setTab(t.key)}
              className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-all duration-150 ${
                on
                  ? "bg-ink text-parchment-100 shadow-glass"
                  : "text-ink/65 hover:bg-ink/[0.06] hover:text-ink"
              }`}
            >
              <t.Icon size={14} aria-hidden="true" className="shrink-0" />
              <span className="truncate sm:hidden">{t.short}</span>
              <span className="hidden truncate sm:inline">{t.label}</span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
        tabIndex={-1}
      >
        {tab === "regions" ? (
          <RegionGrid iso3={iso3} countryName={countryName} flag={flag} />
        ) : tab === "facts" ? (
          <DidYouKnow />
        ) : (
          <GlobalDrain
            countries={countries}
            globalLitersPerSec={globalLitersPerSec}
            onSelect={onSelect}
          />
        )}
      </div>
    </section>
  );
}
