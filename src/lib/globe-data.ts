/**
 * Coastlines for the interactive globe, as plain [lon, lat] pairs.
 *
 * Source: Natural Earth 1:110m land, bundled offline via `world-atlas`
 * (public domain). Runs on the server and hands the browser a few thousand
 * numbers, so no topology file or projection library ships to the client.
 */

import { feature } from "topojson-client";
import type { FeatureCollection, Geometry, Position } from "geojson";
import landTopology from "world-atlas/land-110m.json";

import { simplify } from "./country-shape";

/** A coastline ring in degrees: [longitude, latitude]. */
export type LonLat = [number, number];

/** Rings smaller than this (square degrees) are dropped as visual noise. */
const MIN_RING_AREA = 1.2;
/** Simplification tolerance in degrees — about 80km at the equator. */
const TOLERANCE = 0.7;

function ringArea(ring: Position[]): number {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    sum += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return Math.abs(sum) / 2;
}

let cache: LonLat[][] | null = null;

/**
 * Every land outline on Earth, coarse enough to spin at 60fps.
 * Holes are discarded: at this scale an inland sea reads as a lake tint,
 * not a hole in the globe.
 */
export function getLandRings(): LonLat[][] {
  if (cache) return cache;

  const collection = feature(
    landTopology as never,
    (landTopology as never as { objects: { land: never } }).objects.land,
  ) as unknown as FeatureCollection<Geometry>;

  const rings: LonLat[][] = [];

  for (const f of collection.features) {
    const geom = f.geometry;
    const polygons: Position[][][] =
      geom.type === "Polygon"
        ? [geom.coordinates]
        : geom.type === "MultiPolygon"
          ? geom.coordinates
          : [];

    for (const poly of polygons) {
      const outer = poly[0];
      if (!outer || outer.length < 4) continue;
      if (ringArea(outer) < MIN_RING_AREA) continue;

      const thinned = simplify(outer, TOLERANCE);
      if (thinned.length < 3) continue;

      rings.push(
        thinned.map(
          (p) =>
            [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100] as LonLat,
        ),
      );
    }
  }

  // Biggest landmasses first, so the painter draws continents under islands.
  rings.sort((a, b) => ringArea(b as Position[]) - ringArea(a as Position[]));
  cache = rings;
  return rings;
}
