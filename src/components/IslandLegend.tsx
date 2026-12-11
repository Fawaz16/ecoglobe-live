import { Bird, Droplets, Mountain, Sun, Wind } from "lucide-react";

const ITEMS = [
  {
    icon: Droplets,
    color: "#0284C7",
    what: "Waterfalls",
    means: "How fast fresh water is being taken — faster, heavier falls mean more.",
  },
  {
    icon: Sun,
    color: "#EA580C",
    what: "Hazy sky",
    means: "How much PM2.5 pollution is in the air right now. Clearer sky, cleaner air.",
  },
  {
    icon: Wind,
    color: "#F59E0B",
    what: "Drifting clouds",
    means: "The live wind speed. Wind blows pollution away; still air traps it.",
  },
  {
    icon: Bird,
    color: "#10B981",
    what: "Birds",
    means: "A simple health check — more birds means cleaner air.",
  },
  {
    icon: Mountain,
    color: "#1E1B38",
    what: "The land itself",
    means:
      "Each country is drawn from its real borders, so you are looking at that country's actual shape.",
  },
];

/**
 * Plain-language key to what the animation is showing.
 *
 * Folded away by default: it is reference material, and left open it added a
 * screenful of scrolling between the island and the footer.
 */
export default function IslandLegend({ compact = false }: { compact?: boolean }) {
  return (
    <details className="glass-card group p-4">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
        <span>
          <span className="block text-sm font-bold text-ink">
            What the island is showing you
          </span>
          <span className="mt-1 block text-xs leading-relaxed text-ink/60">
            Nothing here is decoration — each part of the picture is a real
            measurement.
          </span>
        </span>
        <span
          aria-hidden="true"
          className="shrink-0 rounded-full bg-ink/[0.07] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-ink/60 transition-colors group-open:bg-ink group-open:text-parchment-100"
        >
          <span className="group-open:hidden">Show key</span>
          <span className="hidden group-open:inline">Hide</span>
        </span>
      </summary>
      <ul
        className={`mt-3 grid gap-x-5 gap-y-2.5 ${
          compact ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2"
        }`}
      >
        {ITEMS.map(({ icon: Icon, color, what, means }) => (
          <li key={what} className="flex gap-2.5">
            <span
              className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
              style={{ background: `${color}1A` }}
            >
              <Icon size={13} style={{ color }} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-ink">{what}</span>
              <span className="block text-xs leading-relaxed text-ink/65">
                {means}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
