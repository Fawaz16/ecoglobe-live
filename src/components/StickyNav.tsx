"use client";

import { useEffect, useState } from "react";
import { ArrowUp, Droplets, Mail } from "lucide-react";

import LiveCounter from "./LiveCounter";

interface Props {
  globalLitersPerSec: number;
  /** The country currently on the stage, shown as a you-are-here marker. */
  activeFlag: string;
  activeName: string;
}

const LINKS = [
  { href: "#island", label: "The island" },
  { href: "#explore", label: "Explore" },
  { href: "#subscribe", label: "Newsletter" },
];

/**
 * A slim bar that slides in once the page header has scrolled away, so the
 * live counter and the way back are always within reach.
 */
export default function StickyNav({
  globalLitersPerSec,
  activeFlag,
  activeName,
}: Props) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const onScroll = () => setShown(window.scrollY > 220);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const jump = (href: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    const el = document.querySelector(href);
    if (!el) return;
    const reduce = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    el.scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      block: "start",
    });
  };

  return (
    <div
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        shown
          ? "translate-y-0 opacity-100"
          : "pointer-events-none -translate-y-full opacity-0"
      }`}
    >
      <nav
        aria-label="Page sections"
        className="mx-auto mt-2 flex w-full max-w-[1400px] items-center gap-2 rounded-full border border-ink/12 bg-white/85 px-2.5 py-1.5 shadow-glass backdrop-blur-md sm:mt-3 sm:gap-3 sm:px-4 sm:py-2"
        style={{ marginLeft: "auto", marginRight: "auto", width: "calc(100% - 1.5rem)" }}
      >
        <a
          href="#top"
          onClick={jump("#top")}
          className="flex shrink-0 items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-sun-deep sm:text-[11px]"
        >
          <span className="hidden sm:inline">OpenGuard AI •</span> EcoGlobe
        </a>

        <span
          className="hidden shrink-0 items-center gap-1.5 rounded-full bg-ink/[0.06] px-2.5 py-1 font-mono text-[11px] text-ink/75 md:flex"
          title={`${activeName} is on the stage`}
        >
          <span aria-hidden="true">{activeFlag}</span>
          <span className="max-w-[9rem] truncate">{activeName}</span>
        </span>

        <ul className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                onClick={jump(l.href)}
                className="rounded-full px-3 py-1.5 text-xs font-semibold text-ink/65 transition-colors hover:bg-ink/[0.06] hover:text-ink"
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>

        <p className="ml-auto hidden min-w-0 shrink items-baseline gap-1.5 font-mono text-[11px] text-ink/70 sm:flex">
          <Droplets size={11} className="text-hydro-deep" aria-hidden="true" />
          <LiveCounter ratePerSec={globalLitersPerSec} />
          <span className="text-ink/45">L taken</span>
        </p>

        <a
          href="#subscribe"
          onClick={jump("#subscribe")}
          className="ml-auto flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-parchment-100 transition-colors hover:bg-sun-deep sm:ml-3"
        >
          <Mail size={12} aria-hidden="true" />
          <span>Subscribe</span>
        </a>

        <button
          type="button"
          onClick={() =>
            window.scrollTo({
              top: 0,
              behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)")
                .matches
                ? "auto"
                : "smooth",
            })
          }
          aria-label="Back to the top"
          className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-ink/12 text-ink/60 transition-colors hover:bg-ink/[0.06] hover:text-ink"
        >
          <ArrowUp size={13} />
        </button>
      </nav>
    </div>
  );
}
