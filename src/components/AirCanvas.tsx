"use client";

import { useCallback, useEffect, useRef } from "react";

import { INVERSION_WIND_THRESHOLD_KMH } from "@/lib/root-causes";

export interface AirDriverView {
  id: string;
  label: string;
  weight: number;
  signature: "pm25" | "no2" | "mixed";
}

interface Props {
  pm25: number;
  no2: number;
  windSpeedKmh: number;
  drivers: AirDriverView[];
  mitigated: boolean;
  selected: string | null;
  onSelect: (id: string) => void;
  className?: string;
}

interface HitRegion {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Particle {
  driver: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  kind: "pm25" | "no2";
}

interface Source {
  id: string;
  label: string;
  weight: number;
  signature: "pm25" | "no2" | "mixed";
  /** Stack opening, in canvas coordinates. */
  x: number;
  y: number;
  w: number;
  bodyY: number;
}

/** Mitigation modelled as an aggregate emissions cut. */
export const AIR_MITIGATION_FACTOR = 0.55;

export default function AirCanvas({
  pm25,
  no2,
  windSpeedKmh,
  drivers,
  mitigated,
  selected,
  onSelect,
  className,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const regionsRef = useRef<HitRegion[]>([]);

  const pm25Ref = useRef(pm25);
  const no2Ref = useRef(no2);
  const windRef = useRef(windSpeedKmh);
  const driversRef = useRef(drivers);
  const mitigatedRef = useRef(mitigated);
  const selectedRef = useRef(selected);

  useEffect(() => {
    pm25Ref.current = pm25;
  }, [pm25]);
  useEffect(() => {
    no2Ref.current = no2;
  }, [no2]);
  useEffect(() => {
    windRef.current = windSpeedKmh;
  }, [windSpeedKmh]);
  useEffect(() => {
    driversRef.current = drivers;
  }, [drivers]);
  useEffect(() => {
    mitigatedRef.current = mitigated;
  }, [mitigated]);
  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  const hitTest = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    for (const r of regionsRef.current) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.id;
    }
    return null;
  }, []);

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const id = hitTest(e.clientX, e.clientY);
      if (id) onSelect(id);
    },
    [hitTest, onSelect],
  );

  const handleMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.style.cursor = hitTest(e.clientX, e.clientY) ? "pointer" : "default";
    },
    [hitTest],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let width = 0;
    let height = 0;
    const particles: Particle[] = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(rect.width, 1);
      height = Math.max(rect.height, 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    let raf = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 16.667, 3);
      last = now;

      const activeDrivers = driversRef.current;
      const sel = selectedRef.current;
      const isMit = mitigatedRef.current;
      const emitScale = isMit ? AIR_MITIGATION_FACTOR : 1;
      const wind = windRef.current;
      const pm = pm25Ref.current * emitScale;
      const nox = no2Ref.current * emitScale;
      const inversion = wind < INVERSION_WIND_THRESHOLD_KMH;

      const groundY = height * 0.85;
      const lidY = height * 0.3;

      ctx.clearRect(0, 0, width, height);

      /* ------------------------------- sky ------------------------------- */
      const load = Math.min(1, pm / 70);
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, "#F7EFE5");
      sky.addColorStop(1, "#F3E6D6");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      if (load > 0.02) {
        const smog = ctx.createLinearGradient(0, lidY * 0.5, 0, groundY);
        smog.addColorStop(0, `rgba(245,158,11,${load * 0.14})`);
        smog.addColorStop(0.6, `rgba(249,115,22,${load * 0.22})`);
        smog.addColorStop(1, `rgba(239,68,68,${load * 0.26})`);
        ctx.fillStyle = smog;
        ctx.fillRect(0, 0, width, groundY);
      }

      /* ---------------------------- build sources ------------------------ */
      const sources: Source[] = [];
      const n = activeDrivers.length;
      const slot = width / Math.max(n, 1);

      activeDrivers.forEach((d, i) => {
        const sx = slot * (i + 0.5);
        const hNorm = 0.3 + (d.weight / 100) * 1.4;
        const bh = Math.min(height * 0.34, height * 0.14 * (1 + hNorm));
        const bw = Math.min(slot * 0.44, width * 0.14);
        sources.push({
          id: d.id,
          label: d.label,
          weight: d.weight,
          signature: d.signature,
          x: sx,
          y: groundY - bh,
          w: bw,
          bodyY: groundY,
        });
      });

      /* --------------------------- city skyline -------------------------- */
      // Background filler buildings
      ctx.fillStyle = "rgba(30,27,56,0.17)";
      for (let i = 0; i < 16; i++) {
        const bx = (width / 16) * i;
        const bh = height * (0.08 + ((i * 37) % 11) / 55);
        ctx.fillRect(bx, groundY - bh, width / 16 - 3, bh);
      }

      // Ground
      ctx.fillStyle = "rgba(30,27,56,0.9)";
      ctx.fillRect(0, groundY, width, height - groundY);

      const regions: HitRegion[] = [];

      for (const s of sources) {
        const isSel = sel === s.id;
        const dim = sel && !isSel ? 0.42 : 1;

        // Building body
        ctx.fillStyle = `rgba(30,27,56,${0.92 * dim})`;
        ctx.fillRect(s.x - s.w / 2, s.y, s.w, s.bodyY - s.y);

        // Lit windows
        ctx.fillStyle = `rgba(242,140,40,${(isSel ? 0.95 : 0.55) * dim})`;
        const cols = Math.max(2, Math.floor(s.w / 11));
        const rows = Math.max(2, Math.floor((s.bodyY - s.y) / 16));
        for (let c = 0; c < cols; c++) {
          for (let r = 0; r < rows; r++) {
            if ((c * 7 + r * 13 + s.label.length) % 3 === 0) continue;
            ctx.fillRect(
              s.x - s.w / 2 + 5 + c * ((s.w - 8) / cols),
              s.y + 7 + r * ((s.bodyY - s.y - 8) / rows),
              3.5,
              5,
            );
          }
        }

        // Stack
        const stackW = Math.max(6, s.w * 0.2);
        ctx.fillStyle = `rgba(30,27,56,${0.95 * dim})`;
        ctx.fillRect(s.x - stackW / 2, s.y - height * 0.05, stackW, height * 0.05);
        ctx.fillStyle = `rgba(239,68,68,${0.8 * dim})`;
        ctx.fillRect(s.x - stackW / 2, s.y - height * 0.05, stackW, 3);

        if (isSel) {
          ctx.strokeStyle = "#1E1B38";
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(
            s.x - s.w / 2 - 4,
            s.y - height * 0.05 - 4,
            s.w + 8,
            s.bodyY - s.y + height * 0.05 + 8,
          );
          ctx.setLineDash([]);
        }

        // Emit particles proportional to load and this driver's share
        const stackY = s.y - height * 0.05;
        if (!reduceMotion) {
          const rate = (load * 0.9 + 0.12) * (s.weight / 100) * 3.4;
          if (Math.random() < rate) {
            const kind: "pm25" | "no2" =
              s.signature === "mixed"
                ? Math.random() < 0.5
                  ? "pm25"
                  : "no2"
                : s.signature;
            particles.push({
              driver: s.id,
              x: s.x + (Math.random() - 0.5) * stackW,
              y: stackY,
              vx: (Math.random() - 0.3) * 0.3,
              vy: -(0.25 + Math.random() * 0.5),
              r: 2 + Math.random() * (kind === "pm25" ? 4 : 2.6),
              life: 0,
              maxLife: 150 + Math.random() * 190,
              kind,
            });
          }
        }

        // Label — drawn on the dark ground bar, so it must be light.
        ctx.fillStyle = `rgba(247,239,229,${0.95 * dim})`;
        ctx.font = "600 10px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        const maxChars = Math.max(8, Math.floor(slot / 6.2));
        const label =
          s.label.length > maxChars
            ? `${s.label.slice(0, maxChars - 1)}…`
            : s.label;
        ctx.fillText(label, s.x, groundY + 17);
        ctx.fillStyle = `rgba(247,239,229,${0.6 * dim})`;
        ctx.font = "9px ui-monospace, monospace";
        ctx.fillText(`${s.weight}%`, s.x, groundY + 30);

        regions.push({
          id: s.id,
          x: s.x - slot / 2,
          y: s.y - height * 0.06,
          w: slot,
          h: height - (s.y - height * 0.06),
        });
      }

      regionsRef.current = regions;

      /* ---------------------------- particles ---------------------------- */
      const windPush = (wind / 30) * 0.95;

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life > p.maxLife || p.x > width + 40 || p.y > height) {
          particles.splice(i, 1);
          continue;
        }

        p.x += (p.vx + windPush) * dt;
        p.y += p.vy * dt;
        p.vy += 0.0016 * dt; // buoyancy decays

        // Inversion lid traps particles near street level.
        if (inversion && p.y < lidY) {
          p.y = lidY;
          p.vy = Math.abs(p.vy) * 0.42;
        }

        const k = 1 - p.life / p.maxLife;
        const dim = sel && sel !== p.driver ? 0.18 : 1;
        const alpha = k * 0.68 * dim;

        ctx.fillStyle =
          p.kind === "pm25"
            ? `rgba(120,113,108,${alpha})`
            : `rgba(234,88,12,${alpha * 0.9})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (particles.length > 700) particles.splice(0, particles.length - 700);

      /* --------------------------- inversion lid ------------------------- */
      if (inversion) {
        ctx.strokeStyle = "#EAB308";
        ctx.lineWidth = 2;
        ctx.setLineDash([9, 6]);
        ctx.beginPath();
        ctx.moveTo(0, lidY);
        ctx.lineTo(width, lidY);
        ctx.stroke();
        ctx.setLineDash([]);

        const trap = ctx.createLinearGradient(0, lidY, 0, lidY + height * 0.1);
        trap.addColorStop(0, "rgba(234,179,8,0.16)");
        trap.addColorStop(1, "rgba(234,179,8,0)");
        ctx.fillStyle = trap;
        ctx.fillRect(0, lidY, width, height * 0.1);

        ctx.fillStyle = "#854D0E";
        ctx.font = "600 10px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(
          `LOW-WIND INVERSION LID · ${wind.toFixed(1)} km/h`,
          10,
          lidY - 7,
        );
      }

      /* ------------------------------ wind ------------------------------- */
      ctx.strokeStyle = "rgba(30,27,56,0.2)";
      ctx.lineWidth = 1.4;
      ctx.lineCap = "round";
      for (let i = 0; i < 4; i++) {
        const y = height * (0.1 + i * 0.045);
        const phase = reduceMotion ? 0 : (now / (28 - wind * 0.5) + i * 90) % (width + 160);
        const len = 26 + wind * 1.1;
        ctx.beginPath();
        ctx.moveTo(phase - 160, y);
        ctx.lineTo(phase - 160 + len, y);
        ctx.stroke();
      }

      // Readout
      ctx.fillStyle = "rgba(30,27,56,0.6)";
      ctx.font = "9px ui-monospace, monospace";
      ctx.textAlign = "right";
      ctx.fillText(
        `PM2.5 ${pm.toFixed(1)} · NO₂ ${nox.toFixed(1)} · wind ${wind.toFixed(1)} km/h`,
        width - 10,
        16,
      );

      if (isMit) {
        ctx.fillStyle = "rgba(16,185,129,0.92)";
        roundRect(ctx, 8, 8, 116, 20, 10);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "600 10px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("CLEAN TECH ACTIVE", 66, 21.5);
      }

      raf = window.requestAnimationFrame(frame);
    };

    raf = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      onClick={handleClick}
      onMouseMove={handleMove}
      role="img"
      aria-label={`Animated city skyline emitting particles driven by live readings: PM2.5 ${pm25} micrograms per cubic metre, NO2 ${no2}, wind ${windSpeedKmh} kilometres per hour.${
        windSpeedKmh < INVERSION_WIND_THRESHOLD_KMH
          ? " A low-wind inversion lid is trapping particles near street level."
          : ""
      }`}
    />
  );
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
