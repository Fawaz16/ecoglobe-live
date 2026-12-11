"use client";

import { useState } from "react";
import { Check, Loader2, Mail, ShieldCheck } from "lucide-react";

/**
 * Newsletter signup.
 *
 * This project is deliberately zero-database and zero-PII, so the site itself
 * stores nothing. Where the address goes is configuration:
 *
 *   NEXT_PUBLIC_NEWSLETTER_ENDPOINT  a URL that accepts POST {"email": "..."}
 *                                    (Buttondown, Listmonk, a Vercel function,
 *                                    anything that takes JSON)
 *   NEXT_PUBLIC_NEWSLETTER_EMAIL     fallback: opens the reader's own mail
 *                                    client with a prefilled subscribe message
 *
 * With neither set the form says so plainly rather than pretending to work.
 */
const ENDPOINT = process.env.NEXT_PUBLIC_NEWSLETTER_ENDPOINT ?? "";
const MAILTO = process.env.NEXT_PUBLIC_NEWSLETTER_EMAIL ?? "";

type State = "idle" | "sending" | "done" | "error" | "unconfigured";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Newsletter({ id }: { id?: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<State>("idle");
  const [message, setMessage] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = email.trim();

    if (!EMAIL_RE.test(value)) {
      setState("error");
      setMessage("That does not look like an email address.");
      return;
    }

    if (ENDPOINT) {
      setState("sending");
      setMessage("");
      try {
        const res = await fetch(ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: value }),
        });
        if (!res.ok) throw new Error(String(res.status));
        setState("done");
        setMessage("You're on the list. No spam, unsubscribe any time.");
        setEmail("");
      } catch {
        setState("error");
        setMessage("That didn't go through. Try again in a moment.");
      }
      return;
    }

    if (MAILTO) {
      // No server involved: this opens the reader's own mail client.
      const subject = encodeURIComponent("Subscribe to EcoGlobe Live");
      const body = encodeURIComponent(
        `Please add ${value} to the EcoGlobe Live mailing list.`,
      );
      if (typeof window !== "undefined") {
        window.location.href = `mailto:${MAILTO}?subject=${subject}&body=${body}`;
      }
      setState("done");
      setMessage(
        "Your email app should have opened with the message ready — send it and you're on the list.",
      );
      return;
    }

    setState("unconfigured");
    setMessage(
      "The mailing list isn't connected yet, so nothing was sent. Set NEXT_PUBLIC_NEWSLETTER_ENDPOINT or NEXT_PUBLIC_NEWSLETTER_EMAIL to switch it on.",
    );
  };

  const busy = state === "sending";

  return (
    <section
      id={id}
      className="glass-card relative mt-5 overflow-hidden p-5 sm:mt-7 sm:p-7"
      aria-label="Subscribe to the newsletter"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(110% 160% at 88% 0%, rgba(232,93,42,0.14) 0%, transparent 58%)",
        }}
      />

      <div className="relative grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-10">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink">
            <Mail size={11} aria-hidden="true" />
            Newsletter
          </span>
          <h2 className="display mt-3 text-[clamp(1.4rem,3.4vw,2.2rem)] leading-tight text-ink">
            One letter a month, when the numbers move
          </h2>
          <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-ink/75">
            What changed in the world&rsquo;s water and air, which countries
            moved, and what the new research actually says — written plainly,
            with the sources attached. No tracking pixels, no sponsored posts.
          </p>
        </div>

        <form onSubmit={submit} className="min-w-0">
          <label
            htmlFor="newsletter-email"
            className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/55"
          >
            Your email
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id="newsletter-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (state !== "idle") setState("idle");
              }}
              placeholder="you@example.com"
              disabled={busy}
              className="min-w-0 flex-1 rounded-full border border-ink/15 bg-white/80 px-4 py-2.5 text-sm text-ink placeholder:text-ink/40 focus:border-sun-deep focus:outline-none focus:ring-2 focus:ring-sun-deep/25 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={busy}
              className="flex shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-parchment-100 transition-all duration-150 hover:-translate-y-0.5 hover:bg-sun-deep disabled:translate-y-0 disabled:opacity-60"
            >
              {busy ? (
                <>
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                  Sending
                </>
              ) : state === "done" ? (
                <>
                  <Check size={14} aria-hidden="true" />
                  Done
                </>
              ) : (
                "Subscribe"
              )}
            </button>
          </div>

          <p
            className={`mt-2.5 min-h-[1.25rem] text-xs leading-relaxed ${
              state === "error" || state === "unconfigured"
                ? "text-smog-deep"
                : state === "done"
                  ? "text-clean-deep"
                  : "text-ink/55"
            }`}
            role="status"
            aria-live="polite"
          >
            {message || "We'll only email you about this project."}
          </p>

          <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink/50">
            <ShieldCheck size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
            This site stores nothing itself — no accounts, no cookies, no
            tracking. Your address goes straight to the mailing list and
            nowhere else.
          </p>
        </form>
      </div>
    </section>
  );
}
