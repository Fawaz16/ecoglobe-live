"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Square, Volume2, Wrench } from "lucide-react";

import type { CauseCard as Card } from "@/lib/country-db";

interface Props {
  card: Card;
  /** Accent colour for the heading rule. */
  accent: string;
  /** Prefix read aloud before the card body. */
  spokenPrefix?: string;
}

export default function CauseCard({ card, accent, spokenPrefix }: Props) {
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setSupported("speechSynthesis" in window);
  }, []);

  // Stop narration if the card changes or the component unmounts.
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [card.id]);

  const speak = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    const text = [
      spokenPrefix,
      card.title,
      "Why this happens.",
      ...card.why,
      "What fixes it.",
      ...card.fix,
    ]
      .filter(Boolean)
      .join(" ");

    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1;
    u.pitch = 1;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    utteranceRef.current = u;

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    setSpeaking(true);
  }, [card, speaking, spokenPrefix]);

  return (
    <article className="glass-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-bold leading-tight text-ink">
            {card.title}
          </h3>
          <p className="mt-0.5 font-mono text-xs text-ink/60">
            <span className="tnum">{card.share}</span>% share
          </p>
        </div>

        {supported && (
          <button
            type="button"
            onClick={speak}
            aria-pressed={speaking}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-ink/15 bg-white/70 px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-sun hover:text-sun-deep"
          >
            {speaking ? (
              <>
                <Square size={12} aria-hidden="true" /> Stop
              </>
            ) : (
              <>
                <Volume2 size={13} aria-hidden="true" /> Listen
              </>
            )}
          </button>
        )}
      </div>

      <div className="mt-2 h-0.5 w-10 rounded" style={{ background: accent }} />

      <h4 className="eyebrow mt-3">Why this happens</h4>
      <ul className="mt-1.5 space-y-1.5">
        {card.why.map((line, i) => (
          <li
            key={i}
            className="flex gap-2 text-sm leading-relaxed text-ink/80"
          >
            <span
              aria-hidden="true"
              className="mt-[7px] h-1 w-1 shrink-0 rounded-full"
              style={{ background: accent }}
            />
            {line}
          </li>
        ))}
      </ul>

      <h4 className="eyebrow mt-4 flex items-center gap-1.5">
        <Wrench size={12} className="text-clean" aria-hidden="true" />
        What fixes it
      </h4>
      <ul className="mt-1.5 space-y-1.5">
        {card.fix.map((line, i) => (
          <li
            key={i}
            className="flex gap-2 text-sm leading-relaxed text-ink/80"
          >
            <span
              aria-hidden="true"
              className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-clean"
            />
            {line}
          </li>
        ))}
      </ul>
    </article>
  );
}
