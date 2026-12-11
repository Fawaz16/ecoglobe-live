"use client";

import { useEffect, useRef } from "react";

/* -------------------------------------------------------------------------- */
/* Public API                                                                 */
/* -------------------------------------------------------------------------- */

export interface IslandSceneProps {
  /** Per-country seed: the same seed always yields the same island. */
  seed: number;
  /** Freshwater withdrawal rate, litres/second — drives the cascades. */
  litersPerSec: number;
  /** PM2.5 µg/m³ — drives atmospheric haze and bird count. */
  pm25: number;
  /** Live wind, km/h — drives cloud speed, spray drift and stream lean. */
  windSpeedKmh: number;
  /** "full" adds distant islands and god rays. */
  detail?: "full" | "compact";
  /**
   * "sky" paints the parchment sky. "none" leaves the canvas transparent so
   * the island composites onto whatever colour field sits behind it.
   */
  background?: "sky" | "none";
  className?: string;
  /** Overrides the generated accessible description. */
  ariaLabel?: string;
  /**
   * The country's real outline in normalised 0..1 space. When supplied, the
   * landmass is that country's actual shape rather than a generic island.
   */
  rings?: Array<Array<[number, number]>>;
}

/** Stable 32-bit hash, so an ISO-3 code always maps to the same island. */
export function seedFromString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/* -------------------------------------------------------------------------- */
/* Internals                                                                  */
/* -------------------------------------------------------------------------- */

type Pt = [number, number];

interface Tip {
  x: number;
  y: number;
  w: number;
  main: boolean;
}

interface Blob {
  x: number;
  y: number;
  r: number;
  color: string;
  wob: number[];
}

interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
  depth: number; // 0 far .. 1 near
  puffs: Array<[number, number, number]>;
}

interface Bird {
  x: number;
  y: number;
  speed: number;
  phase: number;
  scale: number;
  flock: number;
}

interface Droplet {
  x: number;
  y: number;
  vy: number;
  vx: number;
  len: number;
  alpha: number;
  w: number;
  t: number;
}

interface Puff {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  warm: number;
}

interface FarIsland {
  x: number;
  y: number;
  scale: number;
  drift: number;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Log-normalise a withdrawal rate to 0..1 across 100k .. 25M L/s. */
function intensityOf(lps: number): number {
  const n = Math.log10(Math.max(lps, 1) / 100_000) / Math.log10(250);
  return Math.min(1, Math.max(0, n));
}

/** Smooth closed curve through points — organic silhouettes, not polygons. */
function smoothClosed(ctx: CanvasRenderingContext2D, pts: Pt[]) {
  const n = pts.length;
  if (n < 3) return;
  ctx.beginPath();
  const start: Pt = [
    (pts[0][0] + pts[n - 1][0]) / 2,
    (pts[0][1] + pts[n - 1][1]) / 2,
  ];
  ctx.moveTo(start[0], start[1]);
  for (let i = 0; i < n; i++) {
    const cur = pts[i];
    const next = pts[(i + 1) % n];
    ctx.quadraticCurveTo(
      cur[0],
      cur[1],
      (cur[0] + next[0]) / 2,
      (cur[1] + next[1]) / 2,
    );
  }
  ctx.closePath();
}

/** Woodland greens for real landmasses. */
const LAND_SETS: string[][] = [
  ["#3E6B33", "#4F7C38", "#5E8C3E", "#35602E", "#6B9445"],
  ["#3A6638", "#4C7A3C", "#618F42", "#2F5A2E", "#729B48"],
  ["#42703A", "#54823F", "#669246", "#38642F", "#7AA14C"],
];

const FOLIAGE_SETS: string[][] = [
  ["#E8551E", "#D9531E", "#F57C20", "#F28C28", "#C2451A"],
  ["#E2621C", "#F08A24", "#CE4A1E", "#F7A235", "#D1551F"],
  ["#DD4F22", "#EE7A1F", "#F59E2C", "#C64019", "#E86A24"],
];

export default function IslandScene({
  seed,
  litersPerSec,
  pm25,
  windSpeedKmh,
  detail = "full",
  background = "sky",
  className,
  ariaLabel,
  rings,
}: IslandSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Live values, read by the loop without restarting it.
  const intensityRef = useRef(intensityOf(litersPerSec));
  const hazeRef = useRef(Math.min(1, pm25 / 80));
  const windRef = useRef(windSpeedKmh);
  const seedRef = useRef(seed);
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    intensityRef.current = intensityOf(litersPerSec);
  }, [litersPerSec]);
  useEffect(() => {
    hazeRef.current = Math.min(1, Math.max(0, pm25 / 80));
  }, [pm25]);
  useEffect(() => {
    windRef.current = windSpeedKmh;
  }, [windSpeedKmh]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    seedRef.current = seed;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const isFull = detail === "full";
    const paintSky = background === "sky";

    let width = 0;
    let height = 0;
    let dpr = 1;

    let tips: Tip[] = [];
    let clouds: Cloud[] = [];
    let birds: Bird[] = [];
    let farIslands: FarIsland[] = [];
    const droplets: Droplet[] = [];
    const mist: Puff[] = [];
    const spray: Puff[] = [];

    // Pre-rendered layers: the island is heavy to draw, so it is baked once.
    let islandLayer: HTMLCanvasElement | null = null;
    let grainPattern: CanvasPattern | null = null;

    let sunX = 0;
    let sunY = 0;
    let sunR = 0;

    /* ----------------------------- grain tile ----------------------------- */

    const buildGrain = () => {
      const tile = document.createElement("canvas");
      tile.width = 128;
      tile.height = 128;
      const tctx = tile.getContext("2d");
      if (!tctx) return;
      const img = tctx.createImageData(128, 128);
      const rand = mulberry32(99);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = 160 + Math.floor(rand() * 95);
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      tctx.putImageData(img, 0, 0);
      grainPattern = ctx.createPattern(tile, "repeat");
    };

    /* --------------------------- island geometry -------------------------- */

    /** Even-odd point-in-polygon across every ring. */
    const inside = (polys: Pt[][], x: number, y: number) => {
      let hit = false;
      for (const ring of polys) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [xi, yi] = ring[i];
          const [xj, yj] = ring[j];
          if (
            yi > y !== yj > y &&
            x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi
          ) {
            hit = !hit;
          }
        }
      }
      return hit;
    };

    /**
     * Landmass built from the country's real outline, viewed at a slight
     * angle and extruded downward into cliffs.
     */
    const buildFromShape = (shape: Array<Array<[number, number]>>) => {
      const rand = mulberry32(seedRef.current);
      // Sized to leave room below for the keel and the mist it hangs in.
      const boxW = Math.min(width * 0.58, height * 0.92);
      const tilt = 0.62; // vertical foreshortening
      const cx = width * 0.47;
      const topY = height * (isFull ? 0.11 : 0.1);

      const polys: Pt[][] = shape.map((ring) =>
        ring.map(
          ([u, v]) =>
            [cx + (u - 0.5) * boxW, topY + v * boxW * tilt] as Pt,
        ),
      );

      const depth = boxW * 0.26;
      const main = polys.reduce((a, b) => (a.length >= b.length ? a : b));

      // Waterfalls leave from the lowest points of the coastline.
      const candidates = main
        .map((p, i) => ({ p, i }))
        .filter(({ p, i }) => {
          const prev = main[(i - 1 + main.length) % main.length];
          const next = main[(i + 1) % main.length];
          return p[1] >= prev[1] && p[1] >= next[1];
        })
        .sort((a, b) => b.p[1] - a.p[1]);

      const localTips: Tip[] = [];
      const minGap = boxW * 0.1;
      for (const { p } of candidates) {
        if (localTips.length >= 7) break;
        if (localTips.some((t) => Math.abs(t.x - p[0]) < minGap)) continue;
        const isMain = localTips.length < 4;
        localTips.push({
          x: p[0],
          y: p[1] + depth * (0.08 + rand() * 0.16),
          w: boxW * (isMain ? 0.03 : 0.016) * (0.8 + rand() * 0.6),
          main: isMain,
        });
      }

      // Vegetation scattered across the land surface.
      const palette = LAND_SETS[seedRef.current % LAND_SETS.length];
      const foliage: Blob[] = [];
      let guard = 0;
      while (foliage.length < 34 && guard < 2600) {
        guard++;
        const x = cx + (rand() - 0.5) * boxW;
        const y = topY + rand() * boxW * tilt;
        if (!inside(polys, x, y)) continue;
        const wob: number[] = [];
        for (let k = 0; k < 8; k++) wob.push(0.84 + rand() * 0.32);
        foliage.push({
          x,
          y,
          r: boxW * (0.008 + rand() * 0.014),
          color: palette[Math.floor(rand() * palette.length)],
          wob,
        });
      }

      tips = localTips;
      return { polys, depth, foliage, cx, topY, w: boxW, h: boxW * tilt };
    };

    const buildProcedural = () => {
      const rand = mulberry32(seedRef.current);
      const h = Math.min(height * 0.6, width * 0.44);
      const w = h * (0.74 + rand() * 0.14);
      const cx = width * 0.44;
      const topY = height * (isFull ? 0.2 : 0.17);

      const px = (u: number) => cx + u * w;
      const py = (v: number) => topY + v * h;

      const outline: Pt[] = [];

      // Ridge with one dominant spire whose position varies per country.
      const spireU = -0.16 + rand() * 0.26;
      const ridgeSteps = 13;
      for (let i = 0; i <= ridgeSteps; i++) {
        const t = i / ridgeSteps;
        const u = -0.37 + t * 0.74;
        const toSpire = Math.abs(u - spireU);
        // Height profile: peaks at the spire, falls away to the flanks.
        const peak = Math.exp(-(toSpire * toSpire) / 0.012);
        const v =
          0.33 - peak * 0.33 + rand() * 0.07 - Math.pow(1 - Math.abs(u) / 0.4, 2) * 0.05;
        outline.push([px(u), py(Math.max(0, v))]);
      }

      // Right flank
      for (const [u, v] of [
        [0.42, 0.37],
        [0.47, 0.47],
        [0.5, 0.56],
        [0.47, 0.63],
      ] as Pt[]) {
        outline.push([px(u), py(v)]);
      }

      // Underside drips
      const localTips: Tip[] = [];
      const dripCount = 9 + Math.floor(rand() * 4);
      const widths: number[] = [];
      let widthSum = 0;
      for (let i = 0; i < dripCount; i++) {
        const rel = 0.55 + rand() * 1.2;
        widths.push(rel);
        widthSum += rel;
      }

      // Four longest drips carry the primary cascades.
      const mainSet = new Set(
        [2, 4, 6, 8].map((i) => Math.min(i, dripCount - 1)),
      );
      const span = 0.94;
      let edgeU = 0.47;

      widths.forEach((rel, i) => {
        const dw = (rel / widthSum) * span;
        const uc = edgeU - dw / 2;
        const isMain = mainSet.has(i);
        const centreBias = 1 - Math.abs(uc) / 0.47;
        const yBody = 0.57 + rand() * 0.05;
        const depth =
          yBody + 0.1 + centreBias * 0.24 + rand() * 0.18 + (isMain ? 0.17 : 0);

        const steps = 10;
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const hw = (dw / 2) * Math.pow(1 - t, 1.5);
          outline.push([px(uc + hw), py(yBody + (depth - yBody) * t)]);
        }
        for (let s = steps; s >= 0; s--) {
          const t = s / steps;
          const hw = (dw / 2) * Math.pow(1 - t, 1.5);
          outline.push([px(uc - hw), py(yBody + (depth - yBody) * t)]);
        }

        localTips.push({
          x: px(uc),
          y: py(depth),
          w: w * dw * (isMain ? 0.5 : 0.24),
          main: isMain,
        });
        edgeU -= dw;
      });

      // Left flank
      for (const [u, v] of [
        [-0.47, 0.6],
        [-0.5, 0.52],
        [-0.46, 0.42],
        [-0.41, 0.34],
      ] as Pt[]) {
        outline.push([px(u), py(v)]);
      }

      // Clustered canopy
      const palette = FOLIAGE_SETS[seedRef.current % FOLIAGE_SETS.length];
      const foliage: Blob[] = [];
      const clusterCount = 8 + Math.floor(rand() * 4);
      for (let c = 0; c < clusterCount; c++) {
        const cu = -0.36 + rand() * 0.72;
        const cv = 0.08 + Math.pow(rand(), 1.3) * 0.44;
        const scale = 0.55 + rand() * 0.6;
        const blobs = 7 + Math.floor(rand() * 5);
        for (let i = 0; i < blobs; i++) {
          const angle = rand() * Math.PI * 2;
          const radius = Math.sqrt(rand());
          const wob: number[] = [];
          for (let k = 0; k < 8; k++) wob.push(0.84 + rand() * 0.32);
          foliage.push({
            x: px(cu + Math.cos(angle) * radius * 0.1 * scale),
            y: py(cv + Math.sin(angle) * radius * 0.07 * scale),
            r: w * (0.03 + rand() * 0.042) * scale,
            color: palette[Math.floor(rand() * palette.length)],
            wob,
          });
        }
      }

      tips = localTips;
      return { polys: [outline], depth: 0, foliage, cx, topY, w, h };
    };

    const buildIsland = () =>
      rings && rings.length > 0 ? buildFromShape(rings) : buildProcedural();

    /* ------------------------------ island bake --------------------------- */

    const bakeIsland = () => {
      const { polys, depth, foliage, cx, topY, w, h } = buildIsland();

      const layer = document.createElement("canvas");
      layer.width = Math.round(width * dpr);
      layer.height = Math.round(height * dpr);
      const lc = layer.getContext("2d");
      if (!lc) return;
      lc.setTransform(dpr, 0, 0, dpr, 0, 0);

      const trace = () => {
        lc.beginPath();
        for (const ring of polys) {
          ring.forEach(([x, y], i) => {
            if (i === 0) lc.moveTo(x, y);
            else lc.lineTo(x, y);
          });
          lc.closePath();
        }
      };

      // --- The keel: a rocky mass tapering to a point under the land ---
      //
      // A straight extrusion reads as cardboard. Real floating islands in this
      // art tradition hang from a torn wedge of rock, so the underside is
      // built from the silhouette's own bottom profile and drawn down to an
      // apex with jagged flanks.
      if (depth > 0) {
        const rnd = mulberry32(seedRef.current ^ 0x1234);
        const all = polys.flat();

        let minX = Infinity;
        let maxX = -Infinity;
        for (const p of all) {
          if (p[0] < minX) minX = p[0];
          if (p[0] > maxX) maxX = p[0];
        }
        const span = Math.max(1, maxX - minX);

        // Lowest edge of the landmass, sampled across its width.
        //
        // This has to intersect the outline's *edges*, not just its vertices:
        // a column whose only vertex sits on the top edge would otherwise
        // report the top of the shape as its bottom, and the keel would spike
        // up through the land as a thin sliver.
        const COLS = 46;
        const colX = (i: number) => minX + ((i + 0.5) / COLS) * span;

        const bottomAt = (x: number): number => {
          let lowest = -Infinity;
          for (const ring of polys) {
            for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
              const [x1, y1] = ring[j];
              const [x2, y2] = ring[i];
              if (x1 === x2) continue;
              if (x1 <= x === x2 <= x) continue;
              const y = y1 + ((x - x1) / (x2 - x1)) * (y2 - y1);
              if (y > lowest) lowest = y;
            }
          }
          return lowest;
        };

        const bottom: number[] = new Array(COLS);
        for (let i = 0; i < COLS; i++) bottom[i] = bottomAt(colX(i));

        // Bridge any column that misses the outline entirely.
        let last = -1;
        for (let i = 0; i < COLS; i++) {
          if (bottom[i] === -Infinity) continue;
          if (last >= 0 && i - last > 1) {
            for (let k = last + 1; k < i; k++) {
              const t = (k - last) / (i - last);
              bottom[k] = bottom[last] + (bottom[i] - bottom[last]) * t;
            }
          }
          last = i;
        }
        if (last < 0) return;
        const firstValid = bottom.findIndex((v) => v !== -Infinity);
        for (let i = 0; i < firstValid; i++) bottom[i] = bottom[firstValid];
        for (let i = last + 1; i < COLS; i++) bottom[i] = bottom[last];

        // Hug the landmass without following every inlet: take the deepest of
        // each neighbourhood, then smooth. Rock does not have narrow notches.
        const envelope = bottom.map((_, i) =>
          Math.max(
            bottom[Math.max(0, i - 1)],
            bottom[i],
            bottom[Math.min(COLS - 1, i + 1)],
          ),
        );
        for (let i = 0; i < COLS; i++) {
          bottom[i] =
            (envelope[Math.max(0, i - 1)] +
              envelope[i] * 2 +
              envelope[Math.min(COLS - 1, i + 1)]) /
            4;
        }

        // The keel is a mass hanging under the island, not a tracing of its
        // coastline. Where a country tapers to a far-flung point — the western
        // tip of Scotland, say — carrying the rock out to that extremity
        // leaves a wedge hanging in open air beside the land. So the keel only
        // spans the width where the island has real body beneath it.
        const lowest = Math.max(...bottom);
        const deepBand = lowest - h * 0.24;
        const deepAt = (i: number) =>
          i >= 0 && i < COLS && bottom[i] >= deepBand;
        // A single narrow dip — the tip of Cornwall, say — is deep but has no
        // body to carry rock. Require a run of deep columns, then step inward.
        const run = (i: number, dir: number) =>
          deepAt(i) && deepAt(i + dir) && deepAt(i + dir * 2);

        let lo = 0;
        let hi = COLS - 1;
        while (lo < hi && !run(lo, 1)) lo++;
        while (hi > lo && !run(hi, -1)) hi--;
        lo = Math.min(hi, lo + 1);
        hi = Math.max(lo, hi - 1);
        if (hi - lo < 3) return;

        // Within that span the rock still hangs below the land, never above
        // it: a column shallower than this is pushed down, not followed up.
        const ceiling = lowest - h * 0.18;
        for (let i = lo; i <= hi; i++) {
          if (bottom[i] < ceiling) bottom[i] = ceiling;
        }
        const deepest = lowest;

        // Hang as deep as the rock wants to, but never past the canvas.
        const room = height * 0.9 - deepest;
        const keelDepth = Math.max(h * 0.3, Math.min(depth * 2.6, room));
        const keelMidX = (colX(lo) + colX(hi)) / 2;
        const apexX = keelMidX + (rnd() - 0.5) * span * 0.12;
        const apexY = deepest + keelDepth;

        /** A torn rock edge running from one point to another. */
        const flank = (
          fromX: number,
          fromY: number,
          toX: number,
          toY: number,
          steps: number,
        ) => {
          for (let s = 1; s <= steps; s++) {
            const t = s / steps;
            // Jaggedness fades out as the rock narrows to its point.
            const amp = span * 0.06 * (1 - t) * (0.35 + rnd());
            lc.lineTo(
              fromX + (toX - fromX) * t + (rnd() - 0.5) * amp * 1.7,
              fromY + (toY - fromY) * t + (rnd() - 0.5) * amp * 0.8,
            );
          }
        };

        const traceKeel = () => {
          lc.beginPath();
          lc.moveTo(colX(lo), bottom[lo]);
          for (let i = lo + 1; i <= hi; i++) lc.lineTo(colX(i), bottom[i]);
          flank(colX(hi), bottom[hi], apexX, apexY, 9);
          flank(apexX, apexY, colX(lo), bottom[lo], 9);
          lc.closePath();
        };

        traceKeel();
        const rock = lc.createLinearGradient(0, deepest - h * 0.3, 0, apexY);
        rock.addColorStop(0, "#6B5775");
        rock.addColorStop(0.26, "#453963");
        rock.addColorStop(0.62, "#2A2349");
        rock.addColorStop(1, "#14112A");
        lc.fillStyle = rock;
        lc.fill();

        lc.save();
        traceKeel();
        lc.clip();

        // Warm light raking across from the sun, upper right.
        const keelL = colX(lo);
        const keelR = colX(hi);
        const keelW = Math.max(1, keelR - keelL);
        const rake = lc.createLinearGradient(keelL, 0, keelR, 0);
        rake.addColorStop(0, "rgba(18,14,36,0.42)");
        rake.addColorStop(0.45, "rgba(18,14,36,0)");
        rake.addColorStop(1, "rgba(240,134,72,0.26)");
        lc.fillStyle = rake;
        lc.fillRect(keelL, deepest - h, keelW, keelDepth + h);

        // Crevices and ridges, all running down toward the apex.
        lc.lineCap = "round";
        for (let i = 0; i < 34; i++) {
          const t0 = rnd();
          const sx = keelL + t0 * keelW;
          const sy = bottom[Math.min(hi, lo + Math.floor(t0 * (hi - lo + 1)))];
          const len = 0.3 + rnd() * 0.66;
          const ex = sx + (apexX - sx) * len;
          const ey = sy + (apexY - sy) * len;
          const lightSide = sx > cx;
          lc.strokeStyle = lightSide
            ? `rgba(255,197,150,${0.04 + rnd() * 0.07})`
            : `rgba(8,6,20,${0.07 + rnd() * 0.12})`;
          lc.lineWidth = 0.7 + rnd() * 2.4;
          lc.beginPath();
          lc.moveTo(sx, sy);
          lc.quadraticCurveTo(
            (sx + ex) / 2 + (rnd() - 0.5) * span * 0.05,
            (sy + ey) / 2,
            ex,
            ey,
          );
          lc.stroke();
        }

        // Grit.
        for (let i = 0; i < 220; i++) {
          const t = rnd();
          const x = keelL + rnd() * keelW;
          const yTop =
            bottom[Math.min(hi, lo + Math.floor(((x - keelL) / keelW) * (hi - lo + 1)))];
          const y = yTop + t * keelDepth;
          lc.fillStyle =
            x > cx
              ? `rgba(255,214,170,${0.02 + rnd() * 0.06})`
              : `rgba(6,4,18,${0.03 + rnd() * 0.07})`;
          lc.fillRect(x, y, 1.2, 1.2);
        }

        // The rock darkens as it falls away from the daylight above.
        const fade = lc.createLinearGradient(0, deepest, 0, apexY);
        fade.addColorStop(0, "rgba(9,7,22,0)");
        fade.addColorStop(1, "rgba(9,7,22,0.62)");
        lc.fillStyle = fade;
        lc.fillRect(keelL, deepest, keelW, keelDepth);
        lc.restore();

        // Contact shadow where the land overhangs its own rock.
        const contact = lc.createLinearGradient(0, deepest - h * 0.12, 0, deepest + keelDepth * 0.22);
        contact.addColorStop(0, "rgba(12,9,28,0.5)");
        contact.addColorStop(1, "rgba(12,9,28,0)");
        lc.save();
        traceKeel();
        lc.clip();
        lc.fillStyle = contact;
        lc.fillRect(keelL, deepest - h * 0.12, keelW, keelDepth * 0.4);
        lc.restore();
      }

      // --- Top surface: land when it is a real country, rock otherwise ---
      trace();
      const surface = lc.createLinearGradient(
        cx - w * 0.4,
        topY,
        cx + w * 0.5,
        topY + h,
      );
      if (depth > 0) {
        // Terrain seen from above: shaded green through to sunlit ochre.
        surface.addColorStop(0, "#3F5A32");
        surface.addColorStop(0.42, "#5C7238");
        surface.addColorStop(0.76, "#8A8E43");
        surface.addColorStop(1, "#B59250");
      } else {
        surface.addColorStop(0, "#2B2550");
        surface.addColorStop(0.35, "#3A3167");
        surface.addColorStop(0.72, "#272146");
        surface.addColorStop(1, "#1A1733");
      }
      lc.fillStyle = surface;
      lc.fill();

      lc.save();
      trace();
      lc.clip();

      // Directional warm light from the sun
      const lit = lc.createLinearGradient(
        cx - w * 0.1,
        topY,
        cx + w * 0.6,
        topY + h * 0.75,
      );
      lit.addColorStop(0, "rgba(232,93,42,0)");
      lit.addColorStop(1, "rgba(240,120,60,0.3)");
      lc.fillStyle = lit;
      lc.fillRect(cx - w, topY - h, w * 2.4, h * 2.6);

      // Ambient occlusion toward the underside
      const ao = lc.createLinearGradient(cx, topY + h * 0.3, cx, topY + h * 1.05);
      ao.addColorStop(0, "rgba(10,8,24,0)");
      ao.addColorStop(1, "rgba(10,8,24,0.55)");
      lc.fillStyle = ao;
      lc.fillRect(cx - w, topY, w * 2, h * 1.2);

      const rand = mulberry32(seedRef.current ^ 0x9e37);

      // Rolling ground: a handful of soft highs and hollows, so the surface
      // reads as terrain rather than a flat fill.
      if (depth > 0) {
        for (let i = 0; i < 9; i++) {
          const hx = cx + (rand() - 0.5) * w * 0.86;
          const hy = topY + h * (0.1 + rand() * 0.8);
          const hr = Math.max(w, h) * (0.1 + rand() * 0.2);
          const high = rand() > 0.42;
          const g = lc.createRadialGradient(
            hx - hr * 0.22,
            hy - hr * 0.26,
            hr * 0.05,
            hx,
            hy,
            hr,
          );
          if (high) {
            g.addColorStop(0, `rgba(206,196,118,${0.16 + rand() * 0.14})`);
            g.addColorStop(0.55, "rgba(170,160,96,0.06)");
          } else {
            g.addColorStop(0, `rgba(22,38,20,${0.14 + rand() * 0.12})`);
            g.addColorStop(0.55, "rgba(22,38,20,0.05)");
          }
          g.addColorStop(1, "rgba(0,0,0,0)");
          lc.fillStyle = g;
          lc.beginPath();
          lc.ellipse(hx, hy, hr, hr * 0.74, 0, 0, Math.PI * 2);
          lc.fill();
        }
      }

      // Vertical striations
      lc.lineCap = "round";
      for (let i = 0; i < 26; i++) {
        const x = cx + (rand() - 0.5) * w * 0.92;
        const y0 = topY + h * (0.12 + rand() * 0.28);
        const len = h * (0.14 + rand() * 0.34);
        lc.strokeStyle =
          rand() > 0.5
            ? `rgba(247,239,229,${0.03 + rand() * 0.05})`
            : `rgba(8,6,20,${0.05 + rand() * 0.09})`;
        lc.lineWidth = 0.8 + rand() * 1.8;
        lc.beginPath();
        lc.moveTo(x, y0);
        lc.quadraticCurveTo(
          x + (rand() - 0.5) * w * 0.04,
          y0 + len * 0.5,
          x + (rand() - 0.5) * w * 0.07,
          y0 + len,
        );
        lc.stroke();
      }

      // Horizontal strata ledges
      for (let i = 0; i < 5; i++) {
        const y = topY + h * (0.2 + i * 0.09 + rand() * 0.03);
        lc.strokeStyle = `rgba(247,239,229,${0.045 + rand() * 0.03})`;
        lc.lineWidth = 1.1;
        lc.beginPath();
        lc.moveTo(cx - w * 0.45, y);
        lc.quadraticCurveTo(cx, y + h * 0.02, cx + w * 0.45, y - h * 0.01);
        lc.stroke();
      }

      // Mineral speckle
      for (let i = 0; i < 260; i++) {
        const x = cx + (rand() - 0.5) * w;
        const y = topY + rand() * h;
        lc.fillStyle = `rgba(247,239,229,${0.02 + rand() * 0.06})`;
        lc.fillRect(x, y, 1.1, 1.1);
      }
      lc.restore();

      // --- Foliage: canopy masses, not dots ---
      //
      // A single wobbly circle per blob reads as a polka dot from a distance.
      // Each blob is drawn as a small cluster of overlapping lobes instead,
      // which is what a stand of trees actually looks like from above.
      const leafRnd = mulberry32(seedRef.current ^ 0x5eed);
      const clusters = foliage.map((b) => {
        const lobes: Array<{ dx: number; dy: number; s: number }> = [
          { dx: 0, dy: 0, s: 1 },
        ];
        const n = 2 + Math.floor(leafRnd() * 3);
        for (let i = 0; i < n; i++) {
          const a = leafRnd() * Math.PI * 2;
          const d = b.r * (0.42 + leafRnd() * 0.5);
          lobes.push({
            dx: Math.cos(a) * d,
            dy: Math.sin(a) * d * 0.62,
            s: 0.46 + leafRnd() * 0.42,
          });
        }
        return { b, lobes };
      });

      const blobPath = (
        b: Blob,
        dx: number,
        dy: number,
        scale: number,
        twist = 0,
      ) => {
        const pts: Pt[] = [];
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + twist;
          const rr = b.r * b.wob[i] * scale;
          pts.push([b.x + dx + Math.cos(a) * rr, b.y + dy + Math.sin(a) * rr * 0.86]);
        }
        smoothClosed(lc, pts);
      };

      // Cast shadow on the ground, offset away from the sun.
      for (const { b, lobes } of clusters) {
        for (const l of lobes) {
          blobPath(b, l.dx - b.r * 0.2, l.dy + b.r * 0.3, l.s * 1.04, l.dx);
          lc.fillStyle = "rgba(24,15,38,0.26)";
          lc.fill();
        }
      }
      // Canopy body.
      for (const { b, lobes } of clusters) {
        for (const l of lobes) {
          blobPath(b, l.dx, l.dy, l.s, l.dx);
          lc.fillStyle = b.color;
          lc.fill();
        }
      }
      // Sunlit crowns on the lobes facing up and right.
      for (const { b, lobes } of clusters) {
        for (const l of lobes) {
          if (l.dx < -b.r * 0.1) continue;
          blobPath(b, l.dx + b.r * 0.14, l.dy - b.r * 0.17, l.s * 0.54, l.dx);
          lc.fillStyle = "rgba(255,206,140,0.3)";
          lc.fill();
        }
      }

      // --- Rim light along the sun-facing edge ---
      lc.save();
      trace();
      lc.clip();
      lc.strokeStyle = "rgba(255,176,110,0.5)";
      lc.lineWidth = 3;
      lc.beginPath();
      for (const ring of polys) {
        ring.forEach(([x, y], i) => {
          if (i === 0) lc.moveTo(x + 2.5, y - 1.5);
          else lc.lineTo(x + 2.5, y - 1.5);
        });
      }
      lc.stroke();
      lc.restore();

      islandLayer = layer;
    };

    /* ------------------------------- scenery ------------------------------ */

    const buildScenery = () => {
      const rand = mulberry32(seedRef.current ^ 0x5151);

      clouds = Array.from({ length: isFull ? 9 : 6 }, (_, i) => {
        const depth = rand();
        const puffs: Array<[number, number, number]> = [];
        const count = 5 + Math.floor(rand() * 4);
        for (let p = 0; p < count; p++) {
          puffs.push([
            (rand() - 0.5) * 2.3,
            (rand() - 0.5) * 0.66,
            0.42 + rand() * 0.62,
          ]);
        }
        return {
          x: (width / 4) * i + rand() * 150 - 100,
          y: height * (0.06 + rand() * 0.42),
          scale: 0.4 + depth * 1.25,
          speed: 0.03 + depth * 0.12,
          depth,
          puffs,
        };
      });

      birds = Array.from({ length: 18 }, (_, i) => ({
        x: rand() * width,
        y: height * (0.05 + rand() * 0.3),
        speed: 0.16 + rand() * 0.3,
        phase: rand() * Math.PI * 2,
        scale: 0.5 + rand() * 0.7,
        flock: Math.floor(i / 4),
      }));

      farIslands = Array.from({ length: isFull ? 2 : 1 }, (_, i) => ({
        // Pushed to the edges and low, so they never crowd the hero.
        x: width * (i === 0 ? 0.1 + rand() * 0.08 : 0.84 + rand() * 0.08),
        y: height * (0.42 + rand() * 0.14),
        scale: 0.07 + rand() * 0.05,
        drift: 0.012 + rand() * 0.02,
      }));
    };

    /* -------------------------------- resize ------------------------------ */

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(rect.width, 1);
      height = Math.max(rect.height, 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      sunX = width * 0.66;
      sunY = height * 0.17;
      sunR = Math.min(width, height) * 0.08;

      buildScenery();
      bakeIsland();
      if (!grainPattern) buildGrain();

      droplets.length = 0;
      mist.length = 0;
      spray.length = 0;
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const onPointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointerRef.current = {
        x: (e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5,
        y: (e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5,
      };
    };
    const onLeave = () => {
      pointerRef.current = { x: 0, y: 0 };
    };
    canvas.addEventListener("pointermove", onPointer);
    canvas.addEventListener("pointerleave", onLeave);

    /* -------------------------------- drawing ----------------------------- */

    const drawSky = (haze: number) => {
      if (!paintSky) {
        // Transparent mode: only the pollution veil, so the island reads
        // against the colour field behind the canvas.
        if (haze > 0.02) {
          const veil = ctx.createLinearGradient(0, 0, 0, height);
          veil.addColorStop(0, `rgba(245,158,11,${haze * 0.16})`);
          veil.addColorStop(1, `rgba(118,94,90,${haze * 0.22})`);
          ctx.fillStyle = veil;
          ctx.fillRect(0, 0, width, height);
        }
        return;
      }

      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, "#F7EFE5");
      sky.addColorStop(0.48, "#F3E6D6");
      sky.addColorStop(1, "#EAD7C1");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // Warm horizon glow — atmospheric depth
      const horizon = ctx.createLinearGradient(0, height * 0.55, 0, height);
      horizon.addColorStop(0, "rgba(242,196,150,0)");
      horizon.addColorStop(1, "rgba(238,176,128,0.4)");
      ctx.fillStyle = horizon;
      ctx.fillRect(0, height * 0.55, width, height * 0.45);

      if (haze > 0.02) {
        const veil = ctx.createLinearGradient(0, 0, 0, height);
        veil.addColorStop(0, `rgba(245,158,11,${haze * 0.2})`);
        veil.addColorStop(0.6, `rgba(249,115,22,${haze * 0.24})`);
        veil.addColorStop(1, `rgba(118,94,90,${haze * 0.32})`);
        ctx.fillStyle = veil;
        ctx.fillRect(0, 0, width, height);
      }
    };

    const drawSun = (t: number, haze: number) => {
      const breathe = reduceMotion ? 0 : Math.sin(t / 2600) * 0.025;

      const glow = ctx.createRadialGradient(
        sunX,
        sunY,
        sunR * 0.7,
        sunX,
        sunY,
        sunR * 4.4,
      );
      glow.addColorStop(0, `rgba(235,110,45,${0.34 - haze * 0.1})`);
      glow.addColorStop(0.4, `rgba(235,110,45,${0.11 - haze * 0.04})`);
      glow.addColorStop(1, "rgba(235,110,45,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 4.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#E8441E";
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * (1 + breathe), 0, Math.PI * 2);
      ctx.fill();

      const sheen = ctx.createRadialGradient(
        sunX - sunR * 0.25,
        sunY - sunR * 0.3,
        0,
        sunX - sunR * 0.25,
        sunY - sunR * 0.3,
        sunR * 0.8,
      );
      sheen.addColorStop(0, "rgba(255,170,90,0.75)");
      sheen.addColorStop(1, "rgba(255,170,90,0)");
      ctx.fillStyle = sheen;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawGodRays = (t: number, haze: number) => {
      if (!isFull) return;
      const rays = 7;
      const len = Math.max(width, height) * 0.62;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(sunX, sunY);
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2 + t / 42000;
        const spread = 0.022 + (i % 3) * 0.009;
        const g = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
        // Kept very faint: shafts should suggest light, not draw wedges.
        g.addColorStop(0, `rgba(255,186,120,${0.03 * (1 - haze * 0.55)})`);
        g.addColorStop(0.55, `rgba(255,186,120,${0.012 * (1 - haze * 0.55)})`);
        g.addColorStop(1, "rgba(255,186,120,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a - spread) * len, Math.sin(a - spread) * len);
        ctx.lineTo(Math.cos(a + spread) * len, Math.sin(a + spread) * len);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    };

    const drawFarIsland = (f: FarIsland, t: number, haze: number) => {
      const w = width * f.scale;
      const h = w * 0.72;
      const bob = reduceMotion ? 0 : Math.sin(t / 2100 + f.x) * 4;
      const x = f.x + (reduceMotion ? 0 : Math.sin(t * f.drift * 0.0004) * 14);
      const y = f.y + bob;
      // Atmospheric perspective: distant mass sits low and close in value to
      // the sky, so it reads as depth rather than a shard of grey.
      const alpha = 0.11 - haze * 0.04;
      const pts: Pt[] = [
        [x - w / 2, y],
        [x - w * 0.24, y - h * 0.34],
        [x + w * 0.04, y - h * 0.16],
        [x + w * 0.28, y - h * 0.36],
        [x + w / 2, y],
        [x + w * 0.18, y + h * 0.4],
        [x - w * 0.04, y + h * 0.18],
        [x - w * 0.24, y + h * 0.44],
      ];
      smoothClosed(ctx, pts);
      ctx.fillStyle = `rgba(96,86,128,${alpha})`;
      ctx.fill();
      ctx.fillStyle = `rgba(206,112,66,${alpha * 0.7})`;
      ctx.beginPath();
      ctx.ellipse(x, y - h * 0.22, w * 0.26, h * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawCloud = (c: Cloud, haze: number) => {
      const base = 40 * c.scale;
      // Near clouds are brighter and more opaque than distant ones.
      const a = (0.5 + c.depth * 0.48) * (1 - haze * 0.3);
      ctx.fillStyle = `rgba(255,252,246,${a})`;
      ctx.beginPath();
      for (const [ox, oy, pr] of c.puffs) {
        ctx.moveTo(c.x + ox * base + pr * base, c.y + oy * base);
        ctx.arc(c.x + ox * base, c.y + oy * base, pr * base, 0, Math.PI * 2);
      }
      ctx.fill();

      ctx.fillStyle = `rgba(228,202,180,${a * 0.42})`;
      ctx.beginPath();
      for (const [ox, oy, pr] of c.puffs) {
        const yy = c.y + oy * base + pr * base * 0.42;
        ctx.moveTo(c.x + ox * base + pr * base * 0.82, yy);
        ctx.arc(c.x + ox * base, yy, pr * base * 0.82, 0, Math.PI);
      }
      ctx.fill();

      // Sun-side top edge
      ctx.fillStyle = `rgba(255,214,160,${a * 0.35})`;
      ctx.beginPath();
      for (const [ox, oy, pr] of c.puffs) {
        const yy = c.y + oy * base - pr * base * 0.22;
        ctx.moveTo(c.x + ox * base + pr * base * 0.6, yy);
        ctx.arc(c.x + ox * base, yy, pr * base * 0.6, Math.PI, Math.PI * 2);
      }
      ctx.fill();
    };

    const drawBird = (b: Bird, t: number) => {
      const flap = reduceMotion ? 0.4 : Math.sin(t / 130 + b.phase) * 0.5 + 0.5;
      const s = 5.5 * b.scale;
      ctx.strokeStyle = `rgba(30,27,56,${0.3 + b.scale * 0.35})`;
      ctx.lineWidth = 1.4 * b.scale;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(b.x - s, b.y + flap * s * 0.6);
      ctx.quadraticCurveTo(b.x - s * 0.3, b.y - s * 0.42, b.x, b.y);
      ctx.quadraticCurveTo(b.x + s * 0.3, b.y - s * 0.42, b.x + s, b.y + flap * s * 0.6);
      ctx.stroke();
    };

    const drawStreams = (dy: number, speed: number, windLean: number) => {
      for (const tip of tips) {
        const y0 = tip.y + dy;
        const sw = tip.w * (1.05 + speed * 0.3);
        // Run the sheet past the bottom of the canvas: a fall that stops on a
        // straight line reads as a glass column, not water.
        const bottomY = height * 1.08;
        const fallH = bottomY - y0;
        if (fallH <= 0) continue;

        // Wind bends the fall as it descends.
        const bend = windLean * fallH * 0.5;

        /** One layer of the sheet, narrowing toward the bright core. */
        const veil = (widthScale: number, alpha: number) => {
          const w0 = (sw / 2) * widthScale;
          const w1 = sw * 1.02 * widthScale;
          const sheet = ctx.createLinearGradient(tip.x, y0, tip.x, bottomY);
          sheet.addColorStop(0, `rgba(245,252,255,${0.92 * alpha})`);
          sheet.addColorStop(0.14, `rgba(210,241,255,${0.74 * alpha})`);
          sheet.addColorStop(0.42, `rgba(116,206,250,${0.44 * alpha})`);
          sheet.addColorStop(0.72, `rgba(14,140,202,${0.2 * alpha})`);
          sheet.addColorStop(1, "rgba(2,132,199,0)");
          ctx.fillStyle = sheet;

          ctx.beginPath();
          ctx.moveTo(tip.x - w0, y0);
          ctx.lineTo(tip.x + w0, y0);
          ctx.quadraticCurveTo(
            tip.x + w1 * 0.6 + bend * 0.4,
            y0 + fallH * 0.55,
            tip.x + w1 + bend,
            bottomY,
          );
          ctx.lineTo(tip.x - w1 + bend, bottomY);
          ctx.quadraticCurveTo(
            tip.x - w1 * 0.6 + bend * 0.4,
            y0 + fallH * 0.55,
            tip.x - w0,
            y0,
          );
          ctx.closePath();
          ctx.fill();
        };

        // Nested veils give the sheet a soft edge without compositing tricks,
        // which would erase the island drawn underneath.
        veil(1.34, 0.3);
        veil(1, 0.5);
        veil(0.58, 0.62);

        // The lip: a bright, spreading tongue where water leaves the rock.
        const lip = ctx.createRadialGradient(
          tip.x,
          y0,
          0,
          tip.x,
          y0,
          sw * 1.1,
        );
        lip.addColorStop(0, "rgba(255,255,255,0.85)");
        lip.addColorStop(0.5, "rgba(228,248,255,0.45)");
        lip.addColorStop(1, "rgba(228,248,255,0)");
        ctx.fillStyle = lip;
        ctx.beginPath();
        ctx.ellipse(tip.x, y0, sw * 1.1, sw * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();

        // Bright core, thinning as it stretches.
        ctx.strokeStyle = "rgba(240,252,255,0.42)";
        ctx.lineWidth = Math.max(1, sw * 0.2);
        ctx.beginPath();
        ctx.moveTo(tip.x, y0);
        ctx.quadraticCurveTo(
          tip.x + bend * 0.4,
          y0 + fallH * 0.55,
          tip.x + bend,
          bottomY,
        );
        ctx.stroke();
      }
    };

    const spawnWater = (dy: number, speed: number, windLean: number) => {
      for (const tip of tips) {
        const n = tip.main
          ? Math.round(1 + speed * 2.1)
          : Math.random() < 0.4
            ? 1
            : 0;
        for (let i = 0; i < n; i++) {
          droplets.push({
            x: tip.x + (Math.random() - 0.5) * tip.w * 1.3,
            y: tip.y + dy,
            vy: (1.5 + Math.random() * 1.8) * speed,
            vx: windLean * 2.4,
            len: (tip.main ? 9 : 5) + Math.random() * 18,
            alpha: 0.3 + Math.random() * 0.5,
            w: tip.main ? 1.8 : 1.1,
            t: 0,
          });
        }
        // Spray bursting off the lip
        if (tip.main && Math.random() < 0.22) {
          spray.push({
            x: tip.x + (Math.random() - 0.5) * tip.w * 2,
            y: tip.y + dy + Math.random() * 12,
            r: 1.5 + Math.random() * 3.5,
            vx: (Math.random() - 0.5) * 1.1 + windLean * 2,
            vy: 0.3 + Math.random() * 0.8,
            life: 0,
            maxLife: 30 + Math.random() * 40,
            warm: 0,
          });
        }
      }
      if (droplets.length > 1000) droplets.splice(0, droplets.length - 1000);
    };

    const drawDroplets = (dt: number) => {
      ctx.lineCap = "round";
      for (let i = droplets.length - 1; i >= 0; i--) {
        const d = droplets[i];
        d.t += dt;
        d.vy += 0.018 * dt; // gravity
        d.y += d.vy * dt;
        d.x += d.vx * dt;

        // Motion blur: the streak lengthens with velocity.
        const streak = Math.min(d.len + d.vy * 3.2, 46);
        ctx.strokeStyle = `rgba(234,250,255,${d.alpha})`;
        ctx.lineWidth = d.w;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.vx * 2, d.y + streak);
        ctx.stroke();

        if (d.y > height * 0.86) {
          if (mist.length < 300) {
            mist.push({
              x: d.x + (Math.random() - 0.5) * 130,
              y: height * (0.85 + Math.random() * 0.11),
              r: 14 + Math.random() * 38,
              vx: (Math.random() - 0.5) * 0.7 + d.vx * 0.2,
              vy: -(0.05 + Math.random() * 0.2),
              life: 0,
              maxLife: 120 + Math.random() * 130,
              warm: Math.random(),
            });
          }
          droplets.splice(i, 1);
        }
      }
    };

    const drawSpray = (dt: number) => {
      for (let i = spray.length - 1; i >= 0; i--) {
        const s = spray[i];
        s.life += dt;
        if (s.life > s.maxLife) {
          spray.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 0.03 * dt;
        const k = 1 - s.life / s.maxLife;
        ctx.fillStyle = `rgba(240,252,255,${k * 0.45})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * k, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawMist = (dt: number) => {
      // The solid mist bed only belongs over a painted sky; on a colour field
      // it would read as a grey box.
      if (paintSky) {
        const base = ctx.createLinearGradient(0, height * 0.7, 0, height);
        base.addColorStop(0, "rgba(126,120,138,0)");
        base.addColorStop(0.5, "rgba(118,112,130,0.24)");
        base.addColorStop(1, "rgba(104,99,118,0.46)");
        ctx.fillStyle = base;
        ctx.fillRect(0, height * 0.7, width, height * 0.3);
      }

      for (let i = mist.length - 1; i >= 0; i--) {
        const m = mist[i];
        m.life += dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.r += 0.17 * dt;
        const k = 1 - m.life / m.maxLife;
        if (k <= 0) {
          mist.splice(i, 1);
          continue;
        }
        // Puffs on the sun side pick up warm light.
        const warmth = m.warm * (m.x > sunX - width * 0.3 ? 1 : 0.3);
        const r = 150 + warmth * 60;
        const g = 146 + warmth * 30;
        const b = 164 - warmth * 20;
        // A hard-edged disc reads as a grey circle; vapour needs a soft edge.
        const puff = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
        const rgb = `${r | 0},${g | 0},${b | 0}`;
        puff.addColorStop(0, `rgba(${rgb},${k * 0.17})`);
        puff.addColorStop(0.55, `rgba(${rgb},${k * 0.09})`);
        puff.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = puff;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawGrain = () => {
      if (!grainPattern) return;
      ctx.save();
      ctx.globalAlpha = 0.038;
      ctx.globalCompositeOperation = "overlay";
      ctx.fillStyle = grainPattern;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    };

    const drawVignette = () => {
      const v = ctx.createRadialGradient(
        width * 0.5,
        height * 0.48,
        Math.min(width, height) * 0.3,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.78,
      );
      v.addColorStop(0, "rgba(60,40,30,0)");
      v.addColorStop(1, "rgba(60,40,30,0.17)");
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, width, height);
    };

    /* --------------------------------- loop -------------------------------- */

    let raf = 0;
    let last = performance.now();
    let camX = 0;
    let camY = 0;

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 16.667, 3);
      last = now;

      const intensity = intensityRef.current;
      const haze = hazeRef.current;
      const wind = windRef.current;
      const speed = 0.75 + intensity * 2.4;
      const windLean = Math.max(-0.5, Math.min(0.5, (wind - 10) / 70));
      const windScale = 0.4 + wind / 22;

      // Cinematic camera: slow drift plus gentle pointer parallax.
      const targetX = pointerRef.current.x * 14;
      const targetY = pointerRef.current.y * 9;
      camX += (targetX - camX) * 0.045;
      camY += (targetY - camY) * 0.045;
      const driftX = reduceMotion ? 0 : Math.sin(now / 11000) * 6;
      const driftY = reduceMotion ? 0 : Math.cos(now / 14000) * 4;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      drawSky(haze);

      // Over a photographic backdrop the sky already has its own sun, clouds
      // and horizon, so drawing ours on top would read as pasted-on cartoon.
      if (paintSky) {
        drawGodRays(now, haze);
        drawSun(now, haze);

        ctx.save();
        ctx.translate((camX + driftX) * 0.25, (camY + driftY) * 0.25);
        for (const f of farIslands) drawFarIsland(f, now, haze);
        ctx.restore();

        ctx.save();
        ctx.translate((camX + driftX) * 0.5, (camY + driftY) * 0.5);
        for (const c of clouds) {
          if (c.depth >= 0.6) continue;
          if (!reduceMotion) {
            c.x += c.speed * windScale * dt;
            if (c.x - 200 > width) c.x = -200;
          }
          drawCloud(c, haze);
        }
        ctx.restore();
      }

      // --- Birds ---
      const visibleBirds = Math.max(2, Math.round(18 - haze * 15));
      ctx.save();
      ctx.translate((camX + driftX) * 0.6, (camY + driftY) * 0.6);
      birds.forEach((b, i) => {
        if (i >= visibleBirds) return;
        if (!reduceMotion) {
          b.x += b.speed * (0.6 + windScale * 0.5) * dt;
          b.y += Math.sin(now / 2400 + b.phase) * 0.12 * dt;
          if (b.x - 16 > width) b.x = -16;
        }
        drawBird(b, now);
      });
      ctx.restore();

      // --- Island layer ---
      ctx.save();
      ctx.translate(camX + driftX, camY + driftY);

      const dy = reduceMotion ? 0 : Math.sin(now / 1500) * (height * 0.012);

      drawStreams(dy, speed, windLean);
      if (!reduceMotion) spawnWater(dy, speed, windLean);
      drawDroplets(dt);

      if (islandLayer) {
        // Cast shadow grounding the island in the mist below.
        const sh = ctx.createRadialGradient(
          width * 0.44,
          height * 0.9 + dy * 0.2,
          0,
          width * 0.44,
          height * 0.9 + dy * 0.2,
          width * 0.3,
        );
        sh.addColorStop(0, "rgba(40,30,55,0.16)");
        sh.addColorStop(1, "rgba(40,30,55,0)");
        ctx.fillStyle = sh;
        ctx.fillRect(width * 0.1, height * 0.78, width * 0.7, height * 0.22);

        ctx.drawImage(islandLayer, 0, dy, width, height);
      }

      drawSpray(dt);
      drawMist(dt);
      ctx.restore();

      // --- Foreground clouds (nearest parallax, pass in front) ---
      if (paintSky) {
        ctx.save();
        ctx.translate((camX + driftX) * 1.5, (camY + driftY) * 1.5);
        for (const c of clouds) {
          if (c.depth < 0.6) continue;
          if (!reduceMotion) {
            c.x += c.speed * windScale * dt;
            if (c.x - 240 > width) c.x = -240;
          }
          drawCloud(c, haze);
        }
        ctx.restore();
      }

      if (paintSky) {
        drawVignette();
        drawGrain();
      }

      raf = window.requestAnimationFrame(frame);
    };

    raf = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(raf);
      observer.disconnect();
      canvas.removeEventListener("pointermove", onPointer);
      canvas.removeEventListener("pointerleave", onLeave);
    };
    // Rebuilding on `seed` re-bakes the island for a different country.
  }, [detail, seed, background, rings]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      role="img"
      aria-label={
        ariaLabel ??
        "Animated floating island. Waterfall volume shows how fast fresh water is being taken, sky haze shows air pollution, and the number of birds shows air quality."
      }
    />
  );
}
