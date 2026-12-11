"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Lightbulb, Pause, Play } from "lucide-react";

/**
 * Every figure on these cards is sourced. Where published estimates disagree,
 * the card says so and gives the range rather than picking a number.
 */
interface Fact {
  /** The short, striking version. */
  stat: string;
  unit?: string;
  headline: string;
  body: string;
  source: string;
  tone: "water" | "air" | "tech" | "farm";
}

const FACTS: Fact[] = [
  {
    stat: "70",
    unit: "%",
    headline: "Farming takes most of it",
    body: "About seven in every ten litres of fresh water people withdraw worldwide goes to agriculture — irrigating crops and watering livestock. Industry and energy take roughly a fifth, and homes and cities the small slice left over.",
    source: "FAO AQUASTAT",
    tone: "farm",
  },
  {
    stat: "3",
    unit: "minutes",
    headline: "AI's water bill, in perspective",
    body: "Google's data centres withdrew about 6.1 billion gallons — roughly 23 billion litres — of water in 2023. That sounds enormous, and it is about three minutes of the whole world's water withdrawal. The problem isn't the total; it's that it lands in a few hot, dry places all at once.",
    source: "Google 2024 Environmental Report; FAO AQUASTAT for the world rate",
    tone: "tech",
  },
  {
    stat: "100",
    unit: "× apart",
    headline: "Nobody agrees on the cost of one AI answer",
    body: "Published estimates for the water behind a single chatbot reply span two orders of magnitude: under 0.3 ml by Google's own 2025 measurement of a median Gemini text prompt, against roughly 10–50 ml per reply in a 2023 UC Riverside study. The gap is mostly about whether you count water evaporated at the power station, and which country the data centre sits in.",
    source: "Google (2025) and Li et al., UC Riverside (2023)",
    tone: "tech",
  },
  {
    stat: "648",
    unit: "km³/yr",
    headline: "India withdraws more than anyone",
    body: "India takes about 648 cubic kilometres of fresh water a year — more than any other country, and 90% of it goes to irrigation. China follows at about 568, then the United States at about 444.",
    source: "World Bank, from FAO AQUASTAT (2022)",
    tone: "water",
  },
  {
    stat: "30",
    unit: "× thinner",
    headline: "Why PM2.5 gets into your blood",
    body: "PM2.5 particles are under 2.5 micrometres across — about thirty times thinner than a human hair. That is small enough to slip past the nose and throat, reach the deepest part of the lungs, and cross into the bloodstream.",
    source: "US EPA particle pollution basics",
    tone: "air",
  },
  {
    stat: "13",
    unit: "km/h",
    headline: "Still air is dirty air",
    body: "Wind is what clears a city. When it drops below roughly 13 km/h, warm air above can cap the cool air below like a lid, and the day's exhaust fumes and smoke sit at street level instead of blowing away. That's why calm winter mornings are often the worst.",
    source: "Standard meteorological inversion threshold used in this app",
    tone: "air",
  },
  {
    stat: "2,700",
    unit: "litres",
    headline: "One cotton T-shirt",
    body: "Growing and processing the cotton for a single T-shirt takes roughly 2,700 litres of water — about what one person drinks in three years. A kilogram of beef runs to roughly 15,000 litres.",
    source: "Water Footprint Network",
    tone: "farm",
  },
  {
    stat: "126.8",
    unit: "M litres/sec",
    headline: "The number ticking at the top of this page",
    body: "Spread evenly across a year, humanity withdraws about 126.8 million litres of fresh water every second. The counter on this page isn't a guess at this instant — it's that annual total, running at a steady pace since you opened the tab.",
    source: "FAO AQUASTAT, divided across 31,556,952 seconds",
    tone: "water",
  },
];

const TONES: Record<
  Fact["tone"],
  { chip: string; stat: string; glow: string; label: string }
> = {
  water: {
    chip: "bg-hydro-light/15 text-hydro-deep",
    stat: "text-hydro-deep",
    glow: "rgba(56,189,248,0.16)",
    label: "Water",
  },
  air: {
    chip: "bg-smog-mid/15 text-smog-deep",
    stat: "text-smog-deep",
    glow: "rgba(249,115,22,0.16)",
    label: "Air",
  },
  tech: {
    chip: "bg-ink/10 text-ink",
    stat: "text-ink",
    glow: "rgba(30,27,56,0.12)",
    label: "Data centres",
  },
  farm: {
    chip: "bg-clean/15 text-clean-deep",
    stat: "text-clean-deep",
    glow: "rgba(16,185,129,0.16)",
    label: "Farming",
  },
};

const DWELL_MS = 11_000;

export default function DidYouKnow() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const holdRef = useRef(false);

  const go = useCallback((delta: number) => {
    setIndex((i) => (i + delta + FACTS.length) % FACTS.length);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    const id = window.setInterval(() => {
      if (!holdRef.current) setIndex((i) => (i + 1) % FACTS.length);
    }, DWELL_MS);
    return () => window.clearInterval(id);
  }, [playing]);

  const fact = FACTS[index];
  const tone = TONES[fact.tone];

  const dots = useMemo(() => FACTS.map((_, i) => i), []);

  return (
    <section
      className="mt-12"
      aria-label="Did you know"
      onMouseEnter={() => (holdRef.current = true)}
      onMouseLeave={() => (holdRef.current = false)}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="marker min-w-0 flex-1">
          <span className="marker-num">03</span>
          <h2 className="display text-[clamp(1.6rem,3.6vw,2.4rem)] leading-none text-ink">
            Did you know?
          </h2>
          <span className="marker-rule" />
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="grid h-8 w-8 place-items-center rounded-full border border-ink/15 bg-white/70 text-ink/70 transition-colors hover:bg-white hover:text-ink"
            aria-label={playing ? "Pause the cards" : "Play the cards"}
          >
            {playing ? <Pause size={13} /> : <Play size={13} />}
          </button>
          <button
            type="button"
            onClick={() => go(-1)}
            className="grid h-8 w-8 place-items-center rounded-full border border-ink/15 bg-white/70 text-ink/70 transition-colors hover:bg-white hover:text-ink"
            aria-label="Previous fact"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            className="grid h-8 w-8 place-items-center rounded-full border border-ink/15 bg-white/70 text-ink/70 transition-colors hover:bg-white hover:text-ink"
            aria-label="Next fact"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div
        className="glass-card relative overflow-hidden p-5 sm:p-7"
        style={{
          backgroundImage: `radial-gradient(120% 140% at 12% 0%, ${tone.glow} 0%, transparent 60%)`,
        }}
      >
        <div
          key={index}
          className="rise grid gap-5 sm:grid-cols-[minmax(0,auto)_minmax(0,1fr)] sm:gap-7"
        >
          <div className="sm:max-w-[13rem]">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ${tone.chip}`}
            >
              <Lightbulb size={11} aria-hidden="true" />
              {tone.label}
            </span>
            <p
              className={`mt-3 font-mono text-[clamp(2.6rem,8vw,4.4rem)] font-bold leading-[0.85] tracking-tight ${tone.stat}`}
            >
              <span className="tnum">{fact.stat}</span>
            </p>
            {fact.unit ? (
              <p className="mt-1.5 text-sm font-semibold text-ink/60">
                {fact.unit}
              </p>
            ) : null}
          </div>

          <div className="min-w-0">
            <h3 className="display text-[clamp(1.3rem,3vw,1.95rem)] leading-tight text-ink">
              {fact.headline}
            </h3>
            <p className="mt-2.5 max-w-[58ch] text-[15px] leading-relaxed text-ink/80">
              {fact.body}
            </p>
            <p className="mt-4 text-[11px] uppercase tracking-[0.12em] text-ink/45">
              Source · {fact.source}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-1.5" role="tablist" aria-label="Facts">
          {dots.map((i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Fact ${i + 1} of ${FACTS.length}`}
              onClick={() => setIndex(i)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === index
                  ? "w-7 bg-sun-deep"
                  : "w-1.5 bg-ink/20 hover:bg-ink/40"
              }`}
            />
          ))}
          <span className="ml-auto font-mono text-[11px] text-ink/45">
            <span className="tnum">{String(index + 1).padStart(2, "0")}</span> /{" "}
            {FACTS.length}
          </span>
        </div>
      </div>
    </section>
  );
}
