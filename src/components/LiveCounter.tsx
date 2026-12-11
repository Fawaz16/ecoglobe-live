"use client";

import { useEffect, useRef } from "react";

interface Props {
  /** Accumulation rate, units per second. */
  ratePerSec: number;
  /** Fractional digits to render. */
  decimals?: number;
  className?: string;
  /** Start from this value rather than zero. */
  initial?: number;
}

/**
 * A 60fps accumulating counter.
 *
 * The value is written straight to the DOM node through a ref, so ticking
 * never re-renders the React tree. Digits use tabular-nums so the number
 * cannot jitter horizontally as it grows.
 */
export default function LiveCounter({
  ratePerSec,
  decimals = 0,
  className,
  initial = 0,
}: Props) {
  const nodeRef = useRef<HTMLSpanElement | null>(null);
  const rateRef = useRef(ratePerSec);

  useEffect(() => {
    rateRef.current = ratePerSec;
  }, [ratePerSec]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const formatter = new Intl.NumberFormat("en-GB", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });

    const start = performance.now();
    let accumulated = initial;
    let last = start;
    let raf = 0;

    const tick = (now: number) => {
      const dtSec = (now - last) / 1000;
      last = now;
      accumulated += rateRef.current * dtSec;

      const node = nodeRef.current;
      if (node) node.textContent = formatter.format(accumulated);

      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
    // `initial` and `decimals` are configuration, fixed for a mounted counter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <span ref={nodeRef} className={`tnum ${className ?? ""}`}>
      {initial.toFixed(decimals)}
    </span>
  );
}
