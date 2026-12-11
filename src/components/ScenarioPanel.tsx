import { ArrowRight, Leaf, Power } from "lucide-react";

interface Props {
  active: boolean;
  onToggle: () => void;
  waterNow: number;
  waterAfter: number;
  pm25Now: number;
  pm25After: number;
}

const nf = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

/** The fixes the scenario stands for, in plain words. */
const FIXES = [
  "Drip irrigation instead of flooding fields",
  "Fixing leaking water pipes",
  "Closed-loop cooling at power stations",
  "Clean electricity instead of coal",
  "Electric buses, taxis and delivery vans",
];

function ComparisonRow({
  title,
  unit,
  now,
  after,
  active,
  decimals = 0,
  color,
}: {
  title: string;
  unit: string;
  now: number;
  after: number;
  active: boolean;
  decimals?: number;
  color: string;
}) {
  const shown = active ? after : now;
  const cut = now > 0 ? Math.round((1 - after / now) * 100) : 0;
  const fmt = (v: number) =>
    decimals > 0 ? v.toFixed(decimals) : nf.format(Math.round(v));

  return (
    <div className="border-t border-ink/10 pt-3 first:border-0 first:pt-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs font-semibold text-ink/70">{title}</span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-ink/40">
          {unit}
        </span>
      </div>

      <div className="mt-1.5 flex items-baseline gap-2">
        <span
          className={`tnum font-mono text-xl font-bold leading-none transition-colors duration-300 ${
            active ? "text-clean" : ""
          }`}
          style={{ color: active ? undefined : color }}
        >
          {fmt(shown)}
        </span>
        {active && (
          <>
            <span className="font-mono text-xs text-ink/35 line-through">
              {fmt(now)}
            </span>
            <span className="rounded-full bg-clean/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-clean">
              −{cut}%
            </span>
          </>
        )}
      </div>

      {/* Reduction bar */}
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10">
        <div
          className="h-full rounded-full transition-[width,background-color] duration-700 ease-out"
          style={{
            width: active ? `${(after / now) * 100}%` : "100%",
            background: active ? "#10B981" : color,
          }}
        />
      </div>
    </div>
  );
}

export default function ScenarioPanel({
  active,
  onToggle,
  waterNow,
  waterAfter,
  pm25Now,
  pm25After,
}: Props) {
  return (
    <section
      className={`glass-card relative overflow-hidden p-4 transition-shadow duration-300 ${
        active ? "ring-2 ring-clean/40" : ""
      }`}
      aria-label="What if we fixed it"
    >
      <div className="marker">
        <span className="marker-num">02</span>
        <h2 className="display text-xl leading-none text-ink">
          What if we fixed it?
        </h2>
        <span className="marker-rule" />
      </div>

      <p className="mt-2.5 text-sm leading-relaxed text-ink/70">
        Flip the switch to apply the proven fixes listed below. The numbers and
        both animations change to show what this country would look like if they
        were already in place.
      </p>

      <button
        type="button"
        onClick={onToggle}
        aria-pressed={active}
        className={`group mt-3.5 flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all duration-200 ${
          active
            ? "border-clean bg-clean text-white shadow-glass"
            : "border-ink/15 bg-white/70 text-ink hover:-translate-y-0.5 hover:border-clean hover:shadow-glass"
        }`}
      >
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
            active ? "bg-white/20" : "bg-clean/12 group-hover:bg-clean/20"
          }`}
        >
          {active ? (
            <Leaf size={17} aria-hidden="true" />
          ) : (
            <Power size={17} className="text-clean" aria-hidden="true" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold leading-tight">
            {active ? "Fixes are switched on" : "Switch the fixes on"}
          </span>
          <span
            className={`block text-xs leading-tight ${
              active ? "text-white/80" : "text-ink/55"
            }`}
          >
            {active
              ? "Showing the cleaner version — tap to go back to reality"
              : "See the same country with the problems solved"}
          </span>
        </span>
        <span
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${
            active ? "bg-white/30" : "bg-ink/15"
          }`}
          aria-hidden="true"
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-200 ${
              active ? "left-[22px]" : "left-0.5"
            }`}
          />
        </span>
      </button>

      <div className="mt-4 space-y-3">
        <ComparisonRow
          title="Fresh water taken"
          unit="litres / second"
          now={waterNow}
          after={waterAfter}
          active={active}
          color="#0284C7"
        />
        <ComparisonRow
          title="PM2.5 in the air"
          unit="µg / m³"
          now={pm25Now}
          after={pm25After}
          active={active}
          decimals={1}
          color="#F97316"
        />
      </div>

      <h3 className="eyebrow mt-4">The fixes being applied</h3>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {FIXES.map((f) => (
          <li
            key={f}
            className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition-colors duration-300 ${
              active
                ? "border-clean/40 bg-clean/10 text-clean"
                : "border-ink/12 bg-white/50 text-ink/55"
            }`}
          >
            {active && <ArrowRight size={10} aria-hidden="true" />}
            {f}
          </li>
        ))}
      </ul>

      <p className="mt-3 text-[11px] leading-relaxed text-ink/45">
        A rough illustration of what these measures can achieve, not a
        prediction for this country.
      </p>
    </section>
  );
}
