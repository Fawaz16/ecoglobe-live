import type { Config } from "tailwindcss";

/**
 * EcoGlobe Live — "Warm Editorial Telemetry" design system.
 * Parchment-cream sky, vermilion sun, indigo-slate ink.
 */
export default {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        // Sky backdrop
        parchment: {
          100: "#F7EFE5",
          200: "#F3E6D6",
          300: "#EAD7C1",
        },
        // Focal sun & warm accents
        sun: {
          DEFAULT: "#E85D2A",
          deep: "#EA580C",
          foliage: "#D9531E",
          leaf: "#F28C28",
        },
        // Editorial ink
        ink: {
          DEFAULT: "#1E1B38",
        },
        // Semantic telemetry
        hydro: {
          light: "#38BDF8",
          deep: "#0284C7",
        },
        smog: {
          low: "#F59E0B",
          mid: "#F97316",
          high: "#EF4444",
          // Darkened only for text on parchment, where mid fails contrast.
          deep: "#C2410C",
        },
        clean: {
          DEFAULT: "#10B981",
          // Same reason: emerald is too light to read as small text.
          deep: "#047857",
        },
      },
      // The blueprint specifies bg-white/78, which is not a default step.
      opacity: {
        8: "0.08",
        78: "0.78",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
        display: ["var(--font-instrument-serif)", "ui-serif", "Georgia", "serif"],
      },
      boxShadow: {
        glass: "0 8px 32px -12px rgba(30, 27, 56, 0.22)",
        sun: "0 0 48px -6px rgba(232, 93, 42, 0.45)",
      },
      backgroundImage: {
        sky: "linear-gradient(170deg, #F7EFE5 0%, #F3E6D6 52%, #EAD7C1 100%)",
      },
      animation: {
        "pulse-slow": "pulse 3.2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;
