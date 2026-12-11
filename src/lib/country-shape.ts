/**
 * Real country outlines, used to build each country's landmass.
 *
 * Source: Natural Earth 1:50m admin-0 boundaries, bundled offline via the
 * `world-atlas` package (public domain). No API key, no network call.
 *
 * This module runs on the server. Pages pass the simplified rings to the
 * canvas as plain numbers, so the browser never loads the topology file.
 */

import { feature } from "topojson-client";
import type {
  Feature,
  FeatureCollection,
  Geometry,
  MultiPolygon,
  Polygon,
  Position,
} from "geojson";
import topology from "world-atlas/countries-50m.json";

import countries from "@/data/countries.json";

/** A closed ring in normalised 0..1 space, y already flipped for canvas. */
export type Ring = Array<[number, number]>;

/**
 * ISO-3 → ISO 3166 numeric, for every country in the generated world table.
 * The topology keys its features by the numeric code.
 */
const ISO3_TO_NUMERIC: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  const rows = countries as unknown as Record<
    string,
    { iso3: string; numeric: string }
  >;
  for (const row of Object.values(rows)) {
    if (row.numeric) map[row.iso3] = row.numeric;
  }
  return map;
})();

let cache: Map<string, Feature<Geometry>> | null = null;

/** Total coordinates in a geometry — a cheap stand-in for how much land it is. */
function pointCount(geom: Geometry): number {
  if (geom.type === "Polygon")
    return (geom as Polygon).coordinates.reduce((n, r) => n + r.length, 0);
  if (geom.type === "MultiPolygon")
    return (geom as MultiPolygon).coordinates.reduce(
      (n, poly) => n + poly.reduce((m, r) => m + r.length, 0),
      0,
    );
  return 0;
}

function index(): Map<string, Feature<Geometry>> {
  if (cache) return cache;
  const collection = feature(
    // The bundled JSON is a valid Topology; the import type is widened.
    topology as never,
    (topology as never as { objects: { countries: never } }).objects.countries,
  ) as unknown as FeatureCollection<Geometry>;

  const map = new Map<string, Feature<Geometry>>();
  for (const f of collection.features) {
    if (f.id == null) continue;
    const key = String(f.id);
    const prev = map.get(key);
    // Two features can share one numeric code: 036 is both Australia and the
    // Ashmore and Cartier reef. Last-write-wins drew Australia as a five-point
    // speck, so keep whichever feature is the larger landmass.
    if (prev && pointCount(prev.geometry) >= pointCount(f.geometry)) continue;
    map.set(key, f);
  }
  cache = map;
  return map;
}

/* -------------------------------------------------------------------------- */
/* Geometry helpers                                                           */
/* -------------------------------------------------------------------------- */

function ringArea(ring: Position[]): number {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  }
  return Math.abs(a / 2);
}

/** Perpendicular distance from p to the segment a–b. */
function segDist(p: Position, a: Position, b: Position): number {
  let x = a[0];
  let y = a[1];
  let dx = b[0] - x;
  let dy = b[1] - y;
  if (dx !== 0 || dy !== 0) {
    const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) {
      x = b[0];
      y = b[1];
    } else if (t > 0) {
      x += dx * t;
      y += dy * t;
    }
  }
  dx = p[0] - x;
  dy = p[1] - y;
  return dx * dx + dy * dy;
}

/** Ramer–Douglas–Peucker simplification. */
export function simplify(points: Position[], tolerance: number): Position[] {
  if (points.length <= 3) return points;
  const sqTol = tolerance * tolerance;
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;

  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop()!;
    let maxDist = 0;
    let idx = -1;
    for (let i = first + 1; i < last; i++) {
      const d = segDist(points[i], points[first], points[last]);
      if (d > maxDist) {
        maxDist = d;
        idx = i;
      }
    }
    if (maxDist > sqTol && idx > 0) {
      keep[idx] = 1;
      stack.push([first, idx], [idx, last]);
    }
  }

  const out: Position[] = [];
  for (let i = 0; i < points.length; i++) if (keep[i]) out.push(points[i]);
  return out;
}

/* -------------------------------------------------------------------------- */
/* Public API                                                                 */
/* -------------------------------------------------------------------------- */

export interface CountryShape {
  /** Outer rings in normalised 0..1 space (y down, ready for canvas). */
  rings: Ring[];
  /** Width ÷ height of the shape's bounding box, before normalising. */
  aspect: number;
}

const shapeCache = new Map<string, CountryShape | null>();

/**
 * Returns the country's real outline, simplified and normalised.
 * Small outlying islands are dropped so the silhouette stays readable.
 */
export function getCountryShape(iso3: string): CountryShape | null {
  const key = iso3.toUpperCase();
  const cached = shapeCache.get(key);
  if (cached !== undefined) return cached;
  const built = buildCountryShape(key);
  shapeCache.set(key, built);
  return built;
}

function buildCountryShape(iso3: string): CountryShape | null {
  const numeric = ISO3_TO_NUMERIC[iso3.toUpperCase()];
  if (!numeric) return null;

  const f = index().get(numeric);
  if (!f) return null;

  const geom = f.geometry;
  let polys: Position[][][];
  if (geom.type === "Polygon") polys = [(geom as Polygon).coordinates];
  else if (geom.type === "MultiPolygon")
    polys = (geom as MultiPolygon).coordinates;
  else return null;

  // Outer ring of each polygon, largest first.
  const outers = polys
    .map((p) => p[0])
    .filter((r) => r && r.length > 3)
    .map((r) => ({ ring: r, area: ringArea(r) }))
    .sort((a, b) => b.area - a.area);

  if (outers.length === 0) return null;

  // Keep the mainland plus any sizeable companion landmasses.
  const biggest = outers[0].area;
  const kept = outers
    .filter((o) => o.area >= biggest * 0.12)
    .slice(0, 8)
    .map((o) => o.ring);

  // Equirectangular projection, corrected for latitude convergence so the
  // shape is not stretched east–west near the poles.
  let latSum = 0;
  let latCount = 0;
  for (const r of kept)
    for (const p of r) {
      latSum += p[1];
      latCount++;
    }
  const lat0 = (latSum / Math.max(latCount, 1)) * (Math.PI / 180);
  const kx = Math.cos(lat0);

  const projected = kept.map((r) =>
    r.map((p) => [p[0] * kx, -p[1]] as Position),
  );

  // Bounding box across all kept rings.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of projected)
    for (const [x, y] of r) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }

  const w = Math.max(maxX - minX, 1e-6);
  const h = Math.max(maxY - minY, 1e-6);
  const scale = 1 / Math.max(w, h);

  // Centre the shape inside the unit box.
  const offX = (1 - w * scale) / 2;
  const offY = (1 - h * scale) / 2;

  const tolerance = Math.max(w, h) * 0.004;

  const rings: Ring[] = projected
    .map((r) => simplify(r, tolerance))
    .filter((r) => r.length >= 4)
    .map(
      (r) =>
        r.map(([x, y]) => [
          Number(((x - minX) * scale + offX).toFixed(4)),
          Number(((y - minY) * scale + offY).toFixed(4)),
        ]) as Ring,
    );

  return { rings, aspect: w / h };
}
