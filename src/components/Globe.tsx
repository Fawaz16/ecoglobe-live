"use client";

import { useCallback, useEffect, useRef } from "react";

import type { LonLat } from "@/lib/globe-data";
import { pm25Band } from "@/lib/root-causes";

/* -------------------------------------------------------------------------- */
/* Public API                                                                 */
/* -------------------------------------------------------------------------- */

export interface GlobeMarker {
  iso3: string;
  name: string;
  flag: string;
  lat: number;
  lon: number;
  litersPerSec: number;
  pm25: number;
}

interface Props {
  /** Coastlines in [lon, lat] degrees, simplified on the server. */
  land: LonLat[][];
  markers: GlobeMarker[];
  /** The country the globe turns to face. */
  activeIso3: string | null;
  onSelect: (iso3: string) => void;
  onHover?: (iso3: string | null) => void;
  className?: string;
}

/* -------------------------------------------------------------------------- */
/* Internals                                                                  */
/* -------------------------------------------------------------------------- */

const RAD = Math.PI / 180;

/** Idle spin, radians per frame — a full turn in about 50 seconds. */
const SPIN = 0.0021;
/** How hard the view eases toward a chosen country. */
const EASE = 0.085;
/** Don't tip far enough to look down on the poles. */
const PITCH_LIMIT = 1.0;
/** Click radius around a marker, in CSS pixels. */
const HIT_RADIUS = 18;

/** Marker size from withdrawal rate, on a log scale. */
function rateNorm(litersPerSec: number): number {
  const lo = Math.log(100_000);
  const hi = Math.log(25_000_000);
  const v = Math.log(Math.max(litersPerSec, 1));
  return Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
}

interface Screen {
  x: number;
  y: number;
  visible: boolean;
}

export default function Globe({
  land,
  markers,
  activeIso3,
  onSelect,
  onHover,
  className,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Mutable view state, read inside the animation loop so changing the
  // focused country never tears down and rebuilds the loop.
  const yawRef = useRef(0);
  const pitchRef = useRef(0.18);
  const targetRef = useRef<{ yaw: number; pitch: number } | null>(null);
  const draggingRef = useRef(false);
  const hoverRef = useRef<string | null>(null);
  const activeRef = useRef<string | null>(activeIso3);
  const onSelectRef = useRef(onSelect);
  const onHoverRef = useRef(onHover);
  const markersRef = useRef(markers);
  /** Where each marker landed on screen last frame, for hit testing. */
  const hitsRef = useRef<Array<{ iso3: string; x: number; y: number }>>([]);

  onSelectRef.current = onSelect;
  onHoverRef.current = onHover;
  markersRef.current = markers;

  /* --------------------------- Focus a country --------------------------- */
  useEffect(() => {
    activeRef.current = activeIso3;
    if (!activeIso3) return;
    const m = markers.find((c) => c.iso3 === activeIso3);
    if (!m) return;

    // Shortest way round: unwrap the target onto the current turn.
    let yaw = m.lon * RAD;
    const cur = yawRef.current;
    while (yaw - cur > Math.PI) yaw -= Math.PI * 2;
    while (yaw - cur < -Math.PI) yaw += Math.PI * 2;

    targetRef.current = {
      yaw,
      // Lean toward the country without tipping over its pole.
      pitch: Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, m.lat * RAD * 0.62)),
    };
  }, [activeIso3, markers]);

  /* ------------------------------ Pointer -------------------------------- */
  const pointer = useRef({ down: false, x: 0, y: 0, moved: 0 });

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    pointer.current = { down: true, x: e.clientX, y: e.clientY, moved: 0 };
    draggingRef.current = true;
    targetRef.current = null;
    e.currentTarget.setPointerCapture(e.pointerId);
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();

    if (pointer.current.down) {
      const dx = e.clientX - pointer.current.x;
      const dy = e.clientY - pointer.current.y;
      pointer.current.x = e.clientX;
      pointer.current.y = e.clientY;
      pointer.current.moved += Math.abs(dx) + Math.abs(dy);

      yawRef.current -= dx * 0.006;
      pitchRef.current = Math.max(
        -PITCH_LIMIT,
        Math.min(PITCH_LIMIT, pitchRef.current + dy * 0.005),
      );
      return;
    }

    // Idle hover: find the nearest marker under the cursor.
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let best: string | null = null;
    let bestD = HIT_RADIUS;
    for (const h of hitsRef.current) {
      const d = Math.hypot(h.x - mx, h.y - my);
      if (d < bestD) {
        bestD = d;
        best = h.iso3;
      }
    }
    if (best !== hoverRef.current) {
      hoverRef.current = best;
      canvas.style.cursor = best ? "pointer" : "grab";
      onHoverRef.current?.(best);
    }
  }, []);

  const endDrag = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasDown = pointer.current.down;
    pointer.current.down = false;
    draggingRef.current = false;
    if (!wasDown) return;

    // A press that barely moved is a click, not a spin.
    if (pointer.current.moved < 6) {
      const rect = e.currentTarget.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      let best: string | null = null;
      let bestD = HIT_RADIUS;
      for (const h of hitsRef.current) {
        const d = Math.hypot(h.x - mx, h.y - my);
        if (d < bestD) {
          bestD = d;
          best = h.iso3;
        }
      }
      if (best) onSelectRef.current(best);
    }
  }, []);

  const onPointerLeave = useCallback(() => {
    pointer.current.down = false;
    draggingRef.current = false;
    if (hoverRef.current !== null) {
      hoverRef.current = null;
      onHoverRef.current?.(null);
    }
  }, []);

  /* ------------------------------- Render -------------------------------- */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    let cx = 0;
    let cy = 0;
    let R = 0;
    let dpr = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx = width / 2;
      cy = height / 2;
      R = Math.min(width, height) * 0.405;
    };
    resize();

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const pt: Screen = { x: 0, y: 0, visible: false };

    const project = (lon: number, lat: number, out: Screen) => {
      const yaw = yawRef.current;
      const pitch = pitchRef.current;
      const lam = lon * RAD - yaw;
      const phi = lat * RAD;
      const cosPhi = Math.cos(phi);
      const sinPhi = Math.sin(phi);
      const cosLam = Math.cos(lam);
      const sinLam = Math.sin(lam);
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);

      out.visible = sinP * sinPhi + cosP * cosPhi * cosLam >= 0;
      out.x = cx + R * cosPhi * sinLam;
      out.y = cy - R * (cosP * sinPhi - sinP * cosPhi * cosLam);
    };

    /** Push a hidden point out to the rim, so fills close along the edge. */
    const limb = (x: number, y: number): [number, number] => {
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.hypot(dx, dy) || 1;
      return [cx + (dx / d) * R, cy + (dy / d) * R];
    };

    /** Trace a lon/lat ring, keeping only the hemisphere facing us. */
    const traceRing = (ring: LonLat[]) => {
      let run: Array<[number, number]> = [];
      const flush = () => {
        if (run.length > 1) {
          ctx.moveTo(run[0][0], run[0][1]);
          for (let i = 1; i < run.length; i++) ctx.lineTo(run[i][0], run[i][1]);
          ctx.closePath();
        }
        run = [];
      };

      for (let i = 0; i <= ring.length; i++) {
        const p = ring[i % ring.length];
        project(p[0], p[1], pt);
        if (pt.visible) {
          run.push([pt.x, pt.y]);
        } else if (run.length) {
          run.push(limb(pt.x, pt.y));
          flush();
        }
      }
      flush();
    };

    const drawGraticule = () => {
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(247,239,229,0.17)";
      ctx.beginPath();
      for (let lon = -180; lon < 180; lon += 30) {
        let started = false;
        for (let lat = -90; lat <= 90; lat += 4) {
          project(lon, lat, pt);
          if (!pt.visible) {
            started = false;
            continue;
          }
          if (!started) {
            ctx.moveTo(pt.x, pt.y);
            started = true;
          } else ctx.lineTo(pt.x, pt.y);
        }
      }
      for (let lat = -60; lat <= 60; lat += 30) {
        let started = false;
        for (let lon = -180; lon <= 180; lon += 4) {
          project(lon, lat, pt);
          if (!pt.visible) {
            started = false;
            continue;
          }
          if (!started) {
            ctx.moveTo(pt.x, pt.y);
            started = true;
          } else ctx.lineTo(pt.x, pt.y);
        }
      }
      ctx.stroke();
    };

    let raf = 0;
    let t = 0;

    const frame = () => {
      t += 1;

      // Ease toward a chosen country, otherwise drift.
      const target = targetRef.current;
      if (target) {
        yawRef.current += (target.yaw - yawRef.current) * EASE;
        pitchRef.current += (target.pitch - pitchRef.current) * EASE;
        if (
          Math.abs(target.yaw - yawRef.current) < 0.0015 &&
          Math.abs(target.pitch - pitchRef.current) < 0.0015
        ) {
          yawRef.current = target.yaw;
          pitchRef.current = target.pitch;
          targetRef.current = null;
        }
      } else if (!draggingRef.current && !hoverRef.current && !reduceMotion) {
        yawRef.current += SPIN;
      }

      ctx.clearRect(0, 0, width, height);

      /* ---------------------------- Atmosphere --------------------------- */
      const halo = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.3);
      halo.addColorStop(0, "rgba(56,189,248,0.3)");
      halo.addColorStop(0.45, "rgba(56,189,248,0.1)");
      halo.addColorStop(1, "rgba(56,189,248,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.3, 0, Math.PI * 2);
      ctx.fill();

      /* ------------------------------ Ocean ------------------------------ */
      const sea = ctx.createRadialGradient(
        cx - R * 0.35,
        cy - R * 0.4,
        R * 0.08,
        cx,
        cy,
        R * 1.05,
      );
      sea.addColorStop(0, "#3C9FD6");
      sea.addColorStop(0.42, "#1E7BB8");
      sea.addColorStop(0.78, "#0B5E96");
      sea.addColorStop(1, "#073E66");
      ctx.fillStyle = sea;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.clip();

      drawGraticule();

      /* ------------------------------- Land ------------------------------ */
      ctx.beginPath();
      for (const ring of land) traceRing(ring);
      const terra = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
      terra.addColorStop(0, "#F3E6D6");
      terra.addColorStop(0.5, "#DFC8A8");
      terra.addColorStop(1, "#B99A74");
      ctx.fillStyle = terra;
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = "rgba(30,27,56,0.3)";
      ctx.stroke();

      /* ---------------------------- Sphere shade ------------------------- */
      const shade = ctx.createRadialGradient(
        cx - R * 0.42,
        cy - R * 0.46,
        R * 0.1,
        cx + R * 0.16,
        cy + R * 0.2,
        R * 1.18,
      );
      shade.addColorStop(0, "rgba(255,247,235,0.26)");
      shade.addColorStop(0.42, "rgba(255,255,255,0)");
      shade.addColorStop(0.82, "rgba(7,30,54,0.4)");
      shade.addColorStop(1, "rgba(5,20,38,0.66)");
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, width, height);

      ctx.restore();

      /* ------------------------------ Rim -------------------------------- */
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = "rgba(247,239,229,0.4)";
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      /* ----------------------------- Markers ----------------------------- */
      const hits: Array<{ iso3: string; x: number; y: number }> = [];
      const active = activeRef.current;
      const hovered = hoverRef.current;
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.05);

      // Far side first, so near-side pins sit on top.
      const list = markersRef.current;
      for (const m of list) {
        project(m.lon, m.lat, pt);
        if (!pt.visible) continue;

        const isActive = m.iso3 === active;
        const isHover = m.iso3 === hovered;
        const r = 2.8 + rateNorm(m.litersPerSec) * 4.6;
        const color = pm25Band(m.pm25).color;

        hits.push({ iso3: m.iso3, x: pt.x, y: pt.y });

        if (isActive) {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r + 4 + pulse * 7, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(232,93,42,${0.5 - pulse * 0.34})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r + (isHover || isActive ? 2.4 : 1.4), 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,252,246,0.9)";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fillStyle = isActive ? "#E85D2A" : color;
        ctx.fill();
      }
      hitsRef.current = hits;

      /* ------------------------------ Label ------------------------------ */
      const labelFor = hovered ?? active;
      if (labelFor) {
        const m = list.find((c) => c.iso3 === labelFor);
        if (m) {
          project(m.lon, m.lat, pt);
          if (pt.visible) {
            const text = m.name;
            ctx.font =
              "600 12px ui-sans-serif, system-ui, -apple-system, sans-serif";
            const w = ctx.measureText(text).width + 16;
            const h = 22;
            let lx = pt.x - w / 2;
            const ly = pt.y - 16 - h;
            lx = Math.max(4, Math.min(width - w - 4, lx));

            ctx.beginPath();
            ctx.roundRect(lx, Math.max(4, ly), w, h, 11);
            ctx.fillStyle = "rgba(30,27,56,0.88)";
            ctx.fill();

            ctx.fillStyle = "#F7EFE5";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(text, lx + w / 2, Math.max(4, ly) + h / 2 + 0.5);
            ctx.textAlign = "start";
            ctx.textBaseline = "alphabetic";
          }
        }
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [land]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ cursor: "grab", touchAction: "none" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={onPointerLeave}
      onPointerLeave={onPointerLeave}
      role="img"
      aria-label={
        "A spinning globe. Each dot is a country this site tracks, sized by how " +
        "much fresh water it takes and coloured by how clean its air is. " +
        "Drag to spin it, or click a dot to travel there."
      }
    />
  );
}
