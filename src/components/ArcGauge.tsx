interface Props {
  label: string;
  value: number;
  unit: string;
  /** Full-scale value for the arc. */
  max: number;
  color: string;
  decimals?: number;
  /** Optional marker on the scale, e.g. a health threshold. */
  threshold?: number;
  thresholdLabel?: string;
}

const R = 32;
const CX = 44;
const CY = 42;
const START = 150;
const SWEEP = 240;

function polar(angleDeg: number, radius = R) {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  return { x: CX + radius * Math.cos(a), y: CY + radius * Math.sin(a) };
}

function arcPath(fromDeg: number, toDeg: number, radius = R) {
  const s = polar(fromDeg, radius);
  const e = polar(toDeg, radius);
  const large = toDeg - fromDeg > 180 ? 1 : 0;
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${radius} ${radius} 0 ${large} 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
}

/** A hand-built arc meter — reads as an instrument, not a progress bar. */
export default function ArcGauge({
  label,
  value,
  unit,
  max,
  color,
  decimals = 1,
  threshold,
  thresholdLabel,
}: Props) {
  const frac = Math.max(0, Math.min(1, value / max));
  const valueAngle = START + SWEEP * frac;

  const tickAngles = Array.from({ length: 9 }, (_, i) => START + (SWEEP / 8) * i);
  const thresholdAngle =
    threshold !== undefined
      ? START + SWEEP * Math.max(0, Math.min(1, threshold / max))
      : null;

  return (
    <figure className="flex flex-col items-center">
      <svg
        viewBox="0 0 88 70"
        className="w-full max-w-[112px]"
        role="img"
        aria-label={`${label}: ${value.toFixed(decimals)} ${unit}`}
      >
        {/* Scale ticks */}
        {tickAngles.map((a, i) => {
          const outer = polar(a, R + 4.5);
          const inner = polar(a, R + (i % 2 === 0 ? 0.5 : 2.5));
          return (
            <line
              key={a}
              x1={inner.x}
              y1={inner.y}
              x2={outer.x}
              y2={outer.y}
              stroke="#1E1B38"
              strokeOpacity={i % 2 === 0 ? 0.3 : 0.16}
              strokeWidth={i % 2 === 0 ? 1.2 : 0.8}
              strokeLinecap="round"
            />
          );
        })}

        {/* Track */}
        <path
          d={arcPath(START, START + SWEEP)}
          fill="none"
          stroke="#1E1B38"
          strokeOpacity={0.12}
          strokeWidth={6}
          strokeLinecap="round"
        />

        {/* Value arc */}
        {frac > 0.001 && (
          <path
            d={arcPath(START, valueAngle)}
            fill="none"
            stroke={color}
            strokeWidth={6}
            strokeLinecap="round"
            style={{ transition: "d 500ms cubic-bezier(0.16,1,0.3,1)" }}
          />
        )}

        {/* Health threshold marker */}
        {thresholdAngle !== null && (
          <line
            x1={polar(thresholdAngle, R - 5).x}
            y1={polar(thresholdAngle, R - 5).y}
            x2={polar(thresholdAngle, R + 5).x}
            y2={polar(thresholdAngle, R + 5).y}
            stroke="#1E1B38"
            strokeOpacity={0.55}
            strokeWidth={1.6}
            strokeDasharray="2 1.6"
          />
        )}

        {/* Needle */}
        <line
          x1={CX}
          y1={CY}
          x2={polar(valueAngle, R - 9).x}
          y2={polar(valueAngle, R - 9).y}
          stroke="#1E1B38"
          strokeOpacity={0.75}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
        <circle cx={CX} cy={CY} r={2.6} fill="#1E1B38" />
        <circle cx={CX} cy={CY} r={1} fill="#F7EFE5" />
      </svg>

      <figcaption className="-mt-1 text-center">
        <span
          className="tnum block font-mono text-lg font-bold leading-none"
          style={{ color }}
        >
          {value.toFixed(decimals)}
        </span>
        <span className="mt-1 block font-mono text-[10px] uppercase tracking-wider text-ink/50">
          {label}
        </span>
        <span className="block font-mono text-[10px] text-ink/40">{unit}</span>
        {thresholdLabel && (
          <span className="mt-0.5 block text-[10px] leading-tight text-ink/40">
            {thresholdLabel}
          </span>
        )}
      </figcaption>
    </figure>
  );
}
