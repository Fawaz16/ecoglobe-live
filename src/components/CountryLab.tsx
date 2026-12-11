"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  Droplets,
  Gauge,
  Radio,
  Share2,
  Wind,
} from "lucide-react";

import AirCanvas, { AIR_MITIGATION_FACTOR } from "./AirCanvas";
import ArcGauge from "./ArcGauge";
import CauseCard from "./CauseCard";
import IslandLegend from "./IslandLegend";
import IslandScene, { seedFromString } from "./IslandScene";
import LiveCounter from "./LiveCounter";
import ScenarioPanel from "./ScenarioPanel";
import WaterCanvas, { WATER_MITIGATION_FACTOR } from "./WaterCanvas";
import type { SectorKey } from "@/lib/country-db";
import { INVERSION_WIND_THRESHOLD_KMH } from "@/lib/root-causes";
import type { TelemetryPayload } from "@/lib/telemetry";

const nf = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

export default function CountryLab({
  data,
  rings,
}: {
  data: TelemetryPayload;
  /** The country's real outline, normalised 0..1. */
  rings: Array<Array<[number, number]>>;
}) {
  const [mitigated, setMitigated] = useState(false);
  const [selectedSector, setSelectedSector] = useState<SectorKey>("agriculture");
  const [selectedDriver, setSelectedDriver] = useState<string>(
    data.airDrivers[0]?.id ?? "",
  );
  const [copied, setCopied] = useState(false);

  const seed = useMemo(() => seedFromString(data.iso3), [data.iso3]);

  const waterAfter = data.waterLitersPerSec * WATER_MITIGATION_FACTOR;
  const pm25After = data.air.pm25 * AIR_MITIGATION_FACTOR;

  const effectiveLps = mitigated ? waterAfter : data.waterLitersPerSec;
  const effectivePm25 = mitigated ? pm25After : data.air.pm25;
  const effectiveNo2 = mitigated
    ? data.air.no2 * AIR_MITIGATION_FACTOR
    : data.air.no2;

  const waterCard = useMemo(
    () =>
      data.waterCauses.find((c) => c.id === `water-${selectedSector}`) ??
      data.waterCauses[0],
    [data.waterCauses, selectedSector],
  );

  const airCard = useMemo(
    () =>
      data.airCauses.find((c) => c.id === `air-${selectedDriver}`) ??
      data.airCauses[0],
    [data.airCauses, selectedDriver],
  );

  const share = useCallback(async () => {
    if (typeof window === "undefined") return;
    const url = window.location.href;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
      } else {
        const ta = document.createElement("textarea");
        ta.value = url;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }, []);

  const inversion = data.air.windSpeedKmh < INVERSION_WIND_THRESHOLD_KMH;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-5 sm:px-6">
      {/* ----------------------------- Header ----------------------------- */}
      <header className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-white/70 px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-sun hover:text-sun-deep"
          >
            <ArrowLeft size={13} aria-hidden="true" />
            Back to the island
          </Link>

          <h1 className="display mt-3 flex items-center gap-3 text-4xl leading-none text-ink sm:text-5xl">
            <span aria-hidden="true">{data.flag}</span>
            {data.name}
            <span className="font-mono text-xs font-semibold tracking-[0.2em] text-ink/35">
              {data.iso3}
            </span>
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink/75">
            {data.headlineCause}
          </p>
        </div>

        <button
          type="button"
          onClick={share}
          className="flex w-fit shrink-0 items-center gap-2 rounded-full border border-ink/15 bg-white/70 px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-sun hover:text-sun-deep"
        >
          {copied ? (
            <>
              <Check size={15} aria-hidden="true" /> Link copied
            </>
          ) : (
            <>
              <Share2 size={15} aria-hidden="true" /> Share
            </>
          )}
        </button>
      </header>

      {/* --------------------------- Island hero --------------------------- */}
      <div className="frame relative mb-6">
        <IslandScene
          seed={seed}
          litersPerSec={effectiveLps}
          pm25={effectivePm25}
          windSpeedKmh={data.air.windSpeedKmh}
          rings={rings}
          detail="full"
          background="none"
          className="block h-[clamp(300px,42vh,460px)] w-full"
          ariaLabel={`${data.name}'s island. Waterfall size shows how fast fresh water is being taken; sky haze shows air pollution.`}
        />
        <div className="pointer-events-none absolute inset-x-4 bottom-4 flex flex-wrap items-end justify-between gap-3">
          <p className="max-w-md rounded-xl bg-white/80 px-3 py-2 text-xs leading-relaxed text-ink/80 backdrop-blur-sm">
            This is {data.name}, drawn from its real borders. Its waterfalls run at{" "}
            <span className="tnum font-mono font-bold text-hydro-deep">
              {nf.format(effectiveLps)}
            </span>{" "}
            litres a second, and the haze is its{" "}
            <span className="font-semibold" style={{ color: data.band.color }}>
              {data.band.label.toLowerCase()}
            </span>{" "}
            air.
          </p>
          {mitigated && (
            <span className="rounded-full bg-clean px-3 py-1.5 text-xs font-bold text-white">
              Showing the fixed version
            </span>
          )}
        </div>
      </div>

      {/* ------------------ 01 — What's happening now ---------------------- */}
      <div className="marker mb-4">
        <span className="marker-num">01</span>
        <h2 className="display text-2xl leading-none text-ink">
          What&rsquo;s happening right now
        </h2>
        <span className="marker-rule" />
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        {/* Water counter */}
        <div className="glass-card p-4">
          <p className="eyebrow flex items-center gap-1.5">
            <Droplets size={13} className="text-hydro-deep" aria-hidden="true" />
            Water taken since you opened this
          </p>
          <p className="mt-1.5 font-mono text-[clamp(1.4rem,3.4vw,2rem)] font-bold leading-none text-ink">
            <LiveCounter ratePerSec={effectiveLps} />
            <span className="ml-1.5 text-sm font-medium text-ink/55">litres</span>
          </p>
          <p className="mt-2 text-xs leading-relaxed text-ink/65">
            That&rsquo;s{" "}
            <span className="tnum font-mono font-bold text-hydro-deep">
              {nf.format(effectiveLps)}
            </span>{" "}
            litres every second — about{" "}
            {nf.format(Math.round(effectiveLps / 150))} full bathtubs.
          </p>
          <p className="mt-1.5 text-[11px] text-ink/45">
            {data.withdrawalKm3PerYear} km³ a year · FAO AQUASTAT
          </p>
        </div>

        {/* Air gauges */}
        <div className="glass-card p-4">
          <p className="eyebrow flex items-center gap-1.5">
            <Wind size={13} className="text-smog-mid" aria-hidden="true" />
            The air right now
          </p>
          <div className="mt-2 grid grid-cols-3 gap-1">
            <ArcGauge
              label="PM2.5"
              unit="µg/m³"
              value={effectivePm25}
              max={100}
              color={data.band.color}
              threshold={12}
            />
            <ArcGauge
              label="NO₂"
              unit="µg/m³"
              value={effectiveNo2}
              max={80}
              color="#EA580C"
            />
            <ArcGauge
              label="Wind"
              unit="km/h"
              value={data.air.windSpeedKmh}
              max={40}
              color="#0284C7"
              threshold={INVERSION_WIND_THRESHOLD_KMH}
            />
          </div>
          <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-snug text-ink/65">
            <span
              className="mt-1 inline-block h-2 w-2 shrink-0 rounded-full"
              style={{ background: data.band.color }}
              aria-hidden="true"
            />
            <span>
              <span className="font-bold text-ink/85">{data.band.label}.</span>{" "}
              {data.band.advice}
            </span>
          </p>
        </div>

        {/* Data source */}
        <div className="glass-card p-4">
          <p className="eyebrow flex items-center gap-1.5">
            <Radio size={13} className="text-clean" aria-hidden="true" />
            Where these numbers come from
          </p>
          <p className="mt-1.5 flex items-center gap-2 text-base font-bold leading-tight text-ink">
            <span
              className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                data.sources.air === "live" || data.sources.river === "live"
                  ? "animate-pulse-slow bg-clean"
                  : "bg-smog-low"
              }`}
              aria-hidden="true"
            />
            {data.syncStatus}
          </p>

          {data.riverFlowM3PerSec !== null && (
            <>
              <p className="mt-2 font-mono text-xs text-ink/70">
                River flow{" "}
                <span className="tnum font-semibold text-hydro-deep">
                  {data.riverFlowM3PerSec.toFixed(3)}
                </span>{" "}
                m³/s
              </p>
              <p className="mt-0.5 text-[11px] text-ink/50">
                {data.riverLabel ?? "Environment Agency gauge"}
                {data.riverReadingAt && (
                  <> · measured {data.riverReadingAt.replace("T", " ")}</>
                )}
              </p>
            </>
          )}

          <dl className="mt-2 space-y-1 text-[11px] text-ink/60">
            <SourceRow label="Air quality" state={data.sources.air} />
            <SourceRow label="Wind" state={data.sources.wind} />
            <SourceRow label="River flow" state={data.sources.river} />
          </dl>
          <p className="mt-1.5 text-[11px] text-ink/45">
            Measured at {data.station}
          </p>
        </div>
      </div>

      {/* ------------------- 02 — Scenario + legend ------------------------ */}
      <div className="mb-6 grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <ScenarioPanel
          active={mitigated}
          onToggle={() => setMitigated((v) => !v)}
          waterNow={data.waterLitersPerSec}
          waterAfter={waterAfter}
          pm25Now={data.air.pm25}
          pm25After={pm25After}
        />
        <IslandLegend compact />
      </div>

      {/* --------------------- 03 — Why it happens ------------------------- */}
      <div className="marker mb-4">
        <span className="marker-num">03</span>
        <h2 className="display text-2xl leading-none text-ink">
          Why it happens — and what fixes it
        </h2>
        <span className="marker-rule" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Left: water */}
        <section className="flex flex-col gap-3">
          <div className="glass-card overflow-hidden p-0">
            <div className="border-b border-ink/10 px-4 py-2.5">
              <h3 className="text-sm font-bold text-ink">Where the water goes</h3>
              <p className="mt-0.5 text-xs text-ink/60">
                The tank is the country&rsquo;s water. Each pipe is one group
                using it — the wider the pipe, the more it takes. Tap a pipe.
              </p>
            </div>
            <WaterCanvas
              sectors={data.sectors}
              litersPerSec={data.waterLitersPerSec}
              mitigated={mitigated}
              selected={selectedSector}
              onSelect={setSelectedSector}
              className="block h-[300px] w-full sm:h-[340px]"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {data.waterCauses.map((c) => {
              const key = c.id.replace("water-", "") as SectorKey;
              const activeSel = selectedSector === key;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedSector(key)}
                  aria-pressed={activeSel}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    activeSel
                      ? "border-hydro-deep bg-hydro-deep text-white"
                      : "border-ink/15 bg-white/70 text-ink hover:border-hydro-deep"
                  }`}
                >
                  {c.title} · {c.share}%
                </button>
              );
            })}
          </div>

          {waterCard && (
            <CauseCard
              card={waterCard}
              accent="#0284C7"
              spokenPrefix={`${data.name}. Freshwater root cause.`}
            />
          )}
        </section>

        {/* Right: air */}
        <section className="flex flex-col gap-3">
          <div className="glass-card overflow-hidden p-0">
            <div className="border-b border-ink/10 px-4 py-2.5">
              <h3 className="text-sm font-bold text-ink">
                Where the pollution comes from
              </h3>
              <p className="mt-0.5 text-xs text-ink/60">
                Each building is one source. Smoke blows with the real wind. Tap
                a building to follow just its pollution.
              </p>
            </div>
            <AirCanvas
              pm25={data.air.pm25}
              no2={data.air.no2}
              windSpeedKmh={data.air.windSpeedKmh}
              drivers={data.airDrivers}
              mitigated={mitigated}
              selected={selectedDriver}
              onSelect={setSelectedDriver}
              className="block h-[300px] w-full sm:h-[340px]"
            />
          </div>

          {inversion && (
            <p className="flex items-start gap-2 rounded-xl border border-amber-400/40 bg-amber-50/70 px-3 py-2 text-xs leading-relaxed text-amber-900">
              <Gauge size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                The wind is only {data.air.windSpeedKmh.toFixed(1)} km/h. With
                air this still, pollution gets trapped near the ground under a
                &ldquo;lid&rdquo; instead of blowing away — that&rsquo;s the
                dashed yellow line.
              </span>
            </p>
          )}

          {data.airDrivers.length === 0 ? (
            <p className="rounded-xl border border-ink/10 bg-white/60 p-3 text-xs leading-relaxed text-ink/70">
              The readings above are measured live for {data.name}. We have not
              researched a verified breakdown of what is producing them here, so
              rather than guess at one, this section stays empty. The sources
              listed at the foot of the page are where a local breakdown would
              have to come from.
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {data.airDrivers.map((d) => {
              const activeSel = selectedDriver === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedDriver(d.id)}
                  aria-pressed={activeSel}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    activeSel
                      ? "border-smog-mid bg-smog-mid text-white"
                      : "border-ink/15 bg-white/70 text-ink hover:border-smog-mid"
                  }`}
                >
                  {d.label} · {d.weight}%
                </button>
              );
            })}
          </div>

          {airCard && (
            <CauseCard
              card={airCard}
              accent="#F97316"
              spokenPrefix={`${data.name}. Air pollution root cause.`}
            />
          )}
        </section>
      </div>

      {/* ------------------------------ Footer ----------------------------- */}
      <footer className="mt-10 border-t border-ink/10 pt-5 text-xs leading-relaxed text-ink/55">
        <p className="font-semibold text-ink/70">Where the data comes from</p>
        <ul className="mt-1.5 space-y-0.5">
          {data.attribution.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
        <p className="mt-2 text-ink/45">
          These are national averages for learning, not official readings. The
          &ldquo;what if we fixed it&rdquo; view is a rough illustration, not a
          prediction.
        </p>
      </footer>
    </div>
  );
}

function SourceRow({
  label,
  state,
}: {
  label: string;
  state: "live" | "baseline" | "unavailable" | "not-applicable";
}) {
  const text =
    state === "live"
      ? "Live"
      : state === "baseline"
        ? "Typical figure"
        : state === "unavailable"
          ? "Unavailable — using typical"
          : "Not applicable";
  const color =
    state === "live"
      ? "text-clean"
      : state === "baseline" || state === "unavailable"
        ? "text-smog-low"
        : "text-ink/40";

  return (
    <div className="flex items-center justify-between gap-2">
      <dt>{label}</dt>
      <dd className={`font-semibold ${color}`}>{text}</dd>
    </div>
  );
}
