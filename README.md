# EcoGlobe Live

**Real-time freshwater depletion & air pollution systems lab.**
Built under [OpenGuard AI](https://github.com/openguard-ai) · Free, open source, non-commercial.

EcoGlobe Live turns public hydrological and atmospheric data into a 60fps visual
simulation. You can watch freshwater drain per second, see pollution accumulate
under real wind conditions, inspect *why* it is happening, and toggle a
clean-tech scenario to see what changes.

It runs on keyless public APIs and costs **£0.00/month** to operate.

---

## The five pillars

### 1. Zero-database, stateless
No PostgreSQL, no Prisma, no ORM, no session store. Every reading is fetched on
demand through a stateless App Router route and cached at the CDN edge with
`revalidate = 300`. The app holds no state between requests, so it scales
horizontally for free and has no backup, migration or data-retention burden.

### 2. Zero API keys, zero paid LLM calls
All upstreams are keyless and public:

| Source | Used for | Licence |
| --- | --- | --- |
| [Open-Meteo Air Quality](https://open-meteo.com/) | PM2.5, NO₂ | CC BY 4.0 |
| [Open-Meteo Forecast](https://open-meteo.com/) | 10m wind speed | CC BY 4.0 |
| [UK Environment Agency Hydrology](https://environment.data.gov.uk/hydrology/landing) | Live river flow (m³/s) | OGL v3.0 |
| [FAO AQUASTAT](https://www.fao.org/aquastat/) | Withdrawals & sector shares | Attribution |

Root-cause explanations come from **deterministic rules** in
[`src/lib/root-causes.ts`](src/lib/root-causes.ts) — the same inputs always
produce the same explanation. Narration uses the browser's built-in
`window.speechSynthesis`. No inference API is ever called.

### 3. Zero-PII, GDPR-clean
No accounts, no cookies, no analytics, no tracking pixels, no IP logging, no
background geolocation. There is nothing to consent to because nothing is
collected. All data sources are attributed in the UI footer.

### 4. Resilience first
Every outbound `fetch` runs under a **2500 ms `AbortController` timeout**. A
timeout, DNS failure, non-200 response or malformed payload degrades silently to
a verified national baseline rather than failing the request. The UI always
states which it is showing — `Live`, `Verified baseline`, or
`Unavailable → baseline` — so a demo on bad conference Wi-Fi degrades visibly but
never crashes.

### 5. Warm editorial telemetry
A deliberately non-generic visual language: parchment-cream sky
(`#F7EFE5 → #F3E6D6 → #EAD7C1`), vermilion sun (`#E85D2A`), indigo-slate ink
(`#1E1B38`). Semantic colour is reserved for meaning — cyan/cobalt for
hydrology, amber→crimson for emissions, emerald for mitigation. All live
counters use `JetBrains Mono` with `tabular-nums` so digits never jitter
horizontally at 60fps.

---

## Pages

### `/` — Living floating island
A 60fps canvas rendering a craggy floating island: indigo cliffs, clustered
autumn foliage, a vermilion sun, drifting clouds, bird silhouettes and cascading
waterfalls falling into rising mist. Hovering any country pill immediately
rescales waterfall droplet velocity (`waterLitersPerSec`), shifts sky haze
(`pm25`) and changes the visible bird count. Six continent cards surround it —
three left, three right on desktop, stacked on mobile.

### `/country/[iso3]` — Deep-dive animation lab
Split-screen interactive canvases:

- **Left — freshwater withdrawal & outflow.** A wave reservoir visibly lowers as
  seconds pass, draining through three pipes sized to that country's real FAO
  split (agriculture / industry & energy / municipal). Click a pipe to open its
  root-cause and fix card.
- **Right — airborne emissions & wind dispersion.** A city skyline emits PM2.5
  and NO₂ particles driven by live readings and `windSpeedKmh`. Below
  **13 km/h**, a dashed yellow **low-wind inversion lid** appears and traps
  particles near street level. Click any emission driver to isolate its
  particles and open its card.

`Simulate Clean Tech` cuts withdrawal and emission rates live on both canvases.
Every root-cause card has a `Listen` button.

### `/api/country/[iso3]` — Telemetry aggregator
Zod-validated (`/^[A-Z]{3}$/`, `400` otherwise), parallel-fetched, timeout
-guarded, baseline-merged. 20 countries are curated; any other valid ISO-3 code
resolves to sensible global defaults.

```bash
curl http://localhost:3000/api/country/GBR
curl http://localhost:3000/api/country/XX   # 400
```

---

## Running it

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # must compile with zero TypeScript or ESLint errors
```

Verify `/`, `/country/GBR`, `/country/NGA`, `/country/IND`, `/country/USA`.

## Structure

```text
src/
├── app/
│   ├── globals.css                  # Design tokens & glass-card primitives
│   ├── layout.tsx                   # Inter + JetBrains Mono, metadata
│   ├── page.tsx                     # Floating island + 6 continent boxes
│   ├── api/country/[iso3]/route.ts  # Zod-validated telemetry route
│   └── country/[iso3]/page.tsx      # Per-country water & air lab
├── components/
│   ├── FloatingIslandCanvas.tsx     # Landing centrepiece (60fps)
│   ├── WaterCanvas.tsx              # Reservoir + FAO sector pipes
│   ├── AirCanvas.tsx                # Skyline, dispersion, inversion lid
│   ├── CauseCard.tsx                # Root cause + fix, speechSynthesis
│   ├── CountryLab.tsx               # Lab orchestration
│   ├── LandingExperience.tsx        # Hover state & layout
│   └── LiveCounter.tsx              # Ref-driven 60fps counter
└── lib/
    ├── country-db.ts                # COUNTRY_DB national baselines
    ├── root-causes.ts               # Deterministic cause/fix rules
    └── telemetry.ts                 # Timeout-guarded aggregation
```

## A note on the numbers

Figures are indicative national averages intended for education and
demonstration — not regulatory, operational or forecasting values. Sector shares
are approximate and normalised to 100%. The clean-tech toggle is an illustrative
scenario, not a projection. Live readings are point measurements at a single
representative station per country, not national means.

## Licence

Open source and non-commercial. Upstream data remains under its own licences:
FAO AQUASTAT, Open-Meteo (CC BY 4.0), and UK Environment Agency hydrology data
(Open Government Licence v3.0).
