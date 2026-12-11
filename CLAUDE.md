# CLAUDE.md — Master Engineering & Design Blueprint for EcoGlobe Live

> **Organization:** OpenGuard AI (`github.com/openguard-ai`)  
> **Lead Architect:** Fawaz Rufai Kunle  
> **Project:** EcoGlobe Live — Real-Time Water Depletion & Air Pollution Systems Lab  
> **Stack:** Next.js 15 (App Router), TypeScript, Tailwind CSS, HTML5 Canvas (60fps), Zod, Lucide Icons

---

## 1. Project Mission & Context
**EcoGlobe Live** is a free, open-source, non-commercial environmental telemetry web application built under **OpenGuard AI**. It turns live hydrological and atmospheric sensor streams into an interactive, 60fps visual simulation so anyone—students, local residents, meetup audiences, and policymakers—can watch **freshwater depletion per second** and **airborne pollution accumulation** in real time, inspect *why* it happens, and test clean-tech interventions.

### Core Engineering Principles (Strict Guardrails)
1. **Zero-Database Stateless v1:** Do not add PostgreSQL, Prisma, or external databases in v1. All live telemetry runs through stateless Next.js App Router API routes with CDN edge caching (`revalidate = 300`) and verified national baseline fallbacks.
2. **Zero API Keys & Zero Paid LLM Calls:** Use keyless, free public endpoints (**UK Environment Agency Hydrology API** and **Open-Meteo Air Quality & Weather APIs**) plus deterministic root-cause rules and browser-native `window.speechSynthesis` audio narration. Operating cost must remain **£0.00/month**.
3. **Zero-PII GDPR & Open-Data Compliance:** Never collect user accounts, cookies, IP addresses, or background GPS permissions. Attribute data cleanly to UK Environment Agency (OGL v3.0), Open-Meteo (CC BY 4.0), and FAO AQUASTAT.
4. **Resilience First:** Every external `fetch` must use a `2500ms` `AbortController` timeout and degrade gracefully to verified national baseline figures so live demos never crash on slow conference Wi-Fi.

---

## 2. Visual Design System ("Warm Editorial Telemetry")
Do not use generic dark-mode SaaS templates on the landing page. Follow this exact aesthetic:
- **Sky Backdrop:** Warm parchment-cream gradient (`#F7EFE5` -> `#F3E6D6` -> `#EAD7C1`).
- **Focal Sun & Accents:** Glowing vermilion-orange sun (`#E85D2A` / `#EA580C`) paired with dark indigo-slate ink (`#1E1B38`).
- **Semantic Telemetry Colors:**
  - **Freshwater / Hydrology:** Sky Cyan (`#38BDF8`) -> Cobalt (`#0284C7`).
  - **Air Pollution / Emissions:** Amber (`#F59E0B`) -> Burnt Orange (`#F97316`) -> Crimson (`#EF4444`).
  - **Mitigated / Clean Tech:** Emerald (`#10B981`).
- **Typography Rules:**
  - Use `Inter` for editorial headings/UI and `JetBrains Mono` with **`tabular-nums`** (`font-variant-numeric: tabular-nums`) on all live per-second counters so digits never jitter horizontally at 60fps.

---

## 3. Spatial Architecture & Pages

### A. Landing Page (`src/app/page.tsx`) — Living Floating Island + 6 Continent Boxes
- **Top Floating Telemetry Header:**
  - Left: Live 60fps per-second counter showing **Global Freshwater Drained Since Page Open** (`126,839,168 L/sec`), dynamically switching to preview any hovered country's exact `L/sec` rate.
  - Center: `OPENGUARD AI • ECOGLOBE LIVE` editorial badge and subtitle.
  - Right: Quick-action button (`Explore UK Live (Ware & London)`) linking internally to `/country/GBR`.
- **Centerpiece (`60fps` HTML5 Canvas):**
  - Renders a sunlit, painterly floating craggy island (`#1E1B38` cliffs, autumn/amber `#D9531E` / `#F28C28` foliage) that bobs gently (`Math.sin` levitation).
  - Features a glowing vermilion sun, drifting clouds, flying bird silhouettes, and 4 cascading blue-white waterfalls pouring off the bottom rock tips into rising mist.
  - **Live Hover Reactivity:** Hovering over any country pill immediately scales waterfall droplet velocity (`waterLitersPerSec`), shifts sky haze (`pm25`), and adjusts visible bird count.
- **Surrounding 6 Continent Selector Boxes (3 Left, 3 Right on Desktop; Stacked Grid on Mobile):**
  - Translucent warm-glass cards (`bg-white/78 backdrop-blur-md border border-[#1E1B38]/15 rounded-2xl`):
    - **Left Column:**
      1. **Europe** (`GBR` United Kingdom, `DEU` Germany, `FRA` France, `ESP` Spain)
      2. **Africa** (`NGA` Nigeria, `EGY` Egypt, `ZAF` South Africa, `KEN` Kenya)
      3. **South America** (`BRA` Brazil, `ARG` Argentina, `COL` Colombia)
    - **Right Column:**
      4. **Asia** (`IND` India, `CHN` China, `JPN` Japan, `IDN` Indonesia)
      5. **North America** (`USA` United States, `CAN` Canada, `MEX` Mexico)
      6. **Oceania** (`AUS` Australia, `NZL` New Zealand)
  - Clicking any country pill navigates internally via `next/navigation` to `/country/[iso3]`.

### B. Country Deep-Dive Animation Lab (`src/app/country/[iso3]/page.tsx`)
- **Header Controls:** `<- Back to Floating Island` (`/`) button, Country Flag + Name + headline cause, **`Simulate Clean Tech`** mitigation toggle (cuts water drain & PM2.5 rates live on canvas), and **`Share`** clipboard button.
- **Live Metric Cards:**
  1. **Water Consumed Since Open (Liters)** ticking at 60fps (`tabular-nums`) + national `L/sec` rate.
  2. **Live Air Quality:** `PM2.5 (µg/m³)`, `NO₂ (µg/m³)`, and `Wind Speed (km/h)`.
  3. **Telemetry Sync Status:** Displays `Live Satellite & Station Sync` (or `Live River Lea Flow (Ware)` in `m³/s` for `GBR`) vs. `Verified National Baseline`.
- **Split-Screen Interactive Canvases:**
  - **Left Canvas (Freshwater Withdrawal & Outflow):** Animated wave reservoir visibly lowering as seconds tick, draining through 3 sector pipes sized to that country's real FAO split (**Agriculture %**, **Industry & Energy %**, **Municipal %**). Clicking any pipe selects its root-cause & fix card.
  - **Right Canvas (Airborne Emissions & Wind Dispersion):** Animated city skyline emitting PM2.5/NO₂ particles driven by live pollutant readings and `windSpeedKmh`. When `windSpeedKmh < 13`, renders a dashed yellow **Low-Wind Inversion Lid** that traps particles near street level. Clicking any emission driver highlights its particles and opens its root-cause & fix card.
- **Audio Narration:** Every root-cause card includes a `Listen` button using `window.speechSynthesis`.

### C. Stateless Backend Telemetry Route (`src/app/api/country/[iso3]/route.ts`)
- Validate `iso3` with `z.string().regex(/^[A-Z]{3}$/)`. Return `400` on invalid input.
- Export `export const revalidate = 300;`.
- Fetch in parallel with `2500ms` timeout:
  - `https://air-quality-api.open-meteo.com/v1/air-quality?latitude={lat}&longitude={lon}&current=pm2_5,nitrogen_dioxide`
  - `https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current=wind_speed_10m`
  - When `iso3 === "GBR"`, also fetch live river flow near Ware & River Lea: `https://environment.data.gov.uk/hydrology/id/measures?lat=51.8116&long=-0.0292&dist=15&observedProperty=waterFlow&_limit=1`
- Merge live readings with verified country baselines (`COUNTRY_DB`) and sensible global defaults for any valid 3-letter ISO code.

---

## 4. Target Directory Structure

```text
ecoglobe-live/
├── CLAUDE.md                                 # This master specification
├── README.md                                 # Public documentation & 5-pillar architecture
├── package.json
└── src/
    └── app/
        ├── globals.css
        ├── layout.tsx                        # Inter + JetBrains Mono fonts & metadata
        ├── page.tsx                          # Living Floating Island + 6 Continent Boxes
        ├── api/
        │   └── country/
        │       └── [iso3]/
        │           └── route.ts              # Stateless Zod-validated telemetry aggregator
        └── country/
            └── [iso3]/
                └── page.tsx                  # Per-Country 60fps Water & Air Lab
```

---

## 5. Development & Verification Commands
- **Install dependencies:** `npm install zod lucide-react`
- **Run dev server:** `npm run dev` (verify `/` and `/country/GBR`, `/country/NGA`, `/country/IND`, `/country/USA`)
- **Production build check:** `npm run build` (must compile with zero TypeScript or ESLint errors before pushing to `github.com/openguard-ai/ecoglobe-live`)

## 6. Code Quality Rules for Claude Code
- Keep all animations self-contained in clean HTML5 `<canvas>` hooks with proper `cancelAnimationFrame` cleanup on unmount.
- Guard all browser APIs (`window`, `navigator.clipboard`, `window.speechSynthesis`) behind `typeof window !== "undefined"` checks so SSR never fails.
- Never introduce paid third-party SDKs, tracking pixels, or external video dependencies.
