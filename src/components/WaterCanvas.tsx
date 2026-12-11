"use client";

import { useCallback, useEffect, useRef } from "react";

import type { SectorKey, SectorSplit } from "@/lib/country-db";
import { SECTOR_ORDER } from "@/lib/root-causes";

interface Props {
  sectors: SectorSplit;
  /** Drives how fast the reservoir visibly falls. */
  litersPerSec: number;
  mitigated: boolean;
  selected: SectorKey | null;
  onSelect: (sector: SectorKey) => void;
  className?: string;
}

interface HitRegion {
  key: SectorKey;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface FlowParticle {
  sector: SectorKey;
  x: number;
  y: number;
  vy: number;
  r: number;
  alpha: number;
}

const SECTOR_SHORT: Record<SectorKey, string> = {
  agriculture: "Agriculture",
  industry: "Industry",
  municipal: "Municipal",
};

/** Mitigation modelled as an aggregate efficiency saving. */
export const WATER_MITIGATION_FACTOR = 0.62;

export default function WaterCanvas({
  sectors,
  litersPerSec,
  mitigated,
  selected,
  onSelect,
  className,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const regionsRef = useRef<HitRegion[]>([]);

  const sectorsRef = useRef(sectors);
  const rateRef = useRef(litersPerSec);
  const mitigatedRef = useRef(mitigated);
  const selectedRef = useRef(selected);

  useEffect(() => {
    sectorsRef.current = sectors;
  }, [sectors]);
  useEffect(() => {
    rateRef.current = litersPerSec;
  }, [litersPerSec]);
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
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.key;
    }
    return null;
  }, []);

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const key = hitTest(e.clientX, e.clientY);
      if (key) onSelect(key);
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
    let level = 1; // 1 = full, 0 = empty
    const particles: FlowParticle[] = [];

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

      const split = sectorsRef.current;
      const sel = selectedRef.current;
      const isMit = mitigatedRef.current;
      const drainScale = isMit ? WATER_MITIGATION_FACTOR : 1;

      ctx.clearRect(0, 0, width, height);

      /* ------------------------------ layout ----------------------------- */
      const tankX = width * 0.07;
      const tankW = width * 0.86;
      const tankY = height * 0.07;
      const tankH = height * 0.5;
      const pipeTop = tankY + tankH;
      const pipeBottom = height * 0.86;

      /* ------------------------------- tank ------------------------------ */
      // Reservoir shell
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.strokeStyle = "rgba(30,27,56,0.2)";
      ctx.lineWidth = 1.5;
      roundRect(ctx, tankX, tankY, tankW, tankH, 10);
      ctx.fill();
      ctx.stroke();

      // Drain the reservoir at a visible rate, then refill so the loop
      // continues — the point is the rate, not the absolute volume.
      if (!reduceMotion) {
        level -= 0.00075 * drainScale * dt;
        if (level <= 0.1) level = 1;
      }

      const surfaceY = tankY + tankH * (1 - level);

      ctx.save();
      roundRect(ctx, tankX, tankY, tankW, tankH, 10);
      ctx.clip();

      const waterGrad = ctx.createLinearGradient(0, surfaceY, 0, tankY + tankH);
      waterGrad.addColorStop(0, "rgba(56,189,248,0.85)");
      waterGrad.addColorStop(1, "rgba(2,132,199,0.95)");
      ctx.fillStyle = waterGrad;

      // Wavy surface
      ctx.beginPath();
      ctx.moveTo(tankX, tankY + tankH);
      ctx.lineTo(tankX, surfaceY);
      const waveAmp = reduceMotion ? 0 : Math.min(7, tankH * 0.03);
      for (let x = tankX; x <= tankX + tankW; x += 6) {
        const k = (x - tankX) / tankW;
        const y =
          surfaceY +
          Math.sin(k * 7 + now / 520) * waveAmp +
          Math.sin(k * 13 - now / 870) * waveAmp * 0.45;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(tankX + tankW, tankY + tankH);
      ctx.closePath();
      ctx.fill();

      // Surface sheen
      ctx.strokeStyle = "rgba(226,245,255,0.75)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = tankX; x <= tankX + tankW; x += 6) {
        const k = (x - tankX) / tankW;
        const y =
          surfaceY +
          Math.sin(k * 7 + now / 520) * waveAmp +
          Math.sin(k * 13 - now / 870) * waveAmp * 0.45;
        if (x === tankX) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // Depletion scale ticks
      ctx.strokeStyle = "rgba(30,27,56,0.16)";
      ctx.fillStyle = "rgba(30,27,56,0.4)";
      ctx.lineWidth = 1;
      ctx.font = "9px ui-monospace, monospace";
      ctx.textAlign = "left";
      for (let i = 1; i < 4; i++) {
        const y = tankY + (tankH / 4) * i;
        ctx.beginPath();
        ctx.setLineDash([3, 4]);
        ctx.moveTo(tankX + 4, y);
        ctx.lineTo(tankX + tankW - 4, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillText(`${100 - i * 25}%`, tankX + 7, y - 3);
      }

      /* ------------------------------ pipes ------------------------------ */
      const gap = width * 0.035;
      // Two gaps sit *between* three pipes, so the row spans exactly the tank.
      const usableW = tankW - gap * 2;
      const regions: HitRegion[] = [];
      let cursorX = tankX;

      ctx.textAlign = "center";

      SECTOR_ORDER.forEach((key, idx) => {
        const share = split[key];
        const pw = Math.max((usableW * share) / 100, 16);
        const px = cursorX + pw / 2;
        const isSel = sel === key;

        const base = isMit ? "16,185,129" : "2,132,199";
        const bright = isMit ? "52,211,153" : "56,189,248";

        // Pipe body
        const pipeGrad = ctx.createLinearGradient(px - pw / 2, 0, px + pw / 2, 0);
        pipeGrad.addColorStop(0, `rgba(${base},${isSel ? 0.95 : 0.7})`);
        pipeGrad.addColorStop(0.5, `rgba(${bright},${isSel ? 1 : 0.8})`);
        pipeGrad.addColorStop(1, `rgba(${base},${isSel ? 0.95 : 0.7})`);
        ctx.fillStyle = pipeGrad;
        roundRect(ctx, px - pw / 2, pipeTop, pw, pipeBottom - pipeTop, 5);
        ctx.fill();

        if (isSel) {
          ctx.strokeStyle = "#1E1B38";
          ctx.lineWidth = 2;
          roundRect(ctx, px - pw / 2, pipeTop, pw, pipeBottom - pipeTop, 5);
          ctx.stroke();
        }

        // Flow particles
        if (!reduceMotion && Math.random() < 0.3 + (share / 100) * 0.7) {
          particles.push({
            sector: key,
            x: px + (Math.random() - 0.5) * pw * 0.7,
            y: pipeTop,
            vy: (1.2 + Math.random() * 1.8) * drainScale,
            r: 1.2 + Math.random() * 2,
            alpha: 0.4 + Math.random() * 0.5,
          });
        }

        // Labels
        ctx.fillStyle = "rgba(30,27,56,0.9)";
        ctx.font = "600 11px ui-sans-serif, system-ui, sans-serif";
        ctx.fillText(`${share}%`, px, pipeBottom + 15);
        ctx.fillStyle = "rgba(30,27,56,0.55)";
        ctx.font = "9px ui-sans-serif, system-ui, sans-serif";
        ctx.fillText(SECTOR_SHORT[key], px, pipeBottom + 27);

        regions.push({
          key,
          x: px - pw / 2 - gap / 2,
          y: pipeTop,
          w: pw + gap,
          h: height - pipeTop,
        });

        cursorX += pw + (idx < SECTOR_ORDER.length - 1 ? gap : 0);
      });

      regionsRef.current = regions;

      // Draw particles above pipes
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.y += p.vy * dt;
        if (p.y > pipeBottom) {
          particles.splice(i, 1);
          continue;
        }
        const dim = sel && sel !== p.sector ? 0.25 : 1;
        ctx.fillStyle = `rgba(236,254,255,${p.alpha * dim})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (particles.length > 400) particles.splice(0, particles.length - 400);

      // Mitigation badge
      if (isMit) {
        ctx.fillStyle = "rgba(16,185,129,0.92)";
        roundRect(ctx, tankX + 6, tankY + 6, 116, 20, 10);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "600 10px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("CLEAN TECH ACTIVE", tankX + 64, tankY + 19.5);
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
      aria-label={`Animated reservoir draining through three sector pipes sized to national withdrawal shares: agriculture ${sectors.agriculture} percent, industry ${sectors.industry} percent, municipal ${sectors.municipal} percent.`}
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
