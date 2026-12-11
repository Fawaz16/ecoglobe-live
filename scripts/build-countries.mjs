import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const DATA = process.argv[2];           // directory holding the downloaded sources
const OUT = process.argv[3];            // where to write countries.json
const ATLAS = process.argv[4];          // path to world-atlas/countries-50m.json
if (!DATA || !OUT || !ATLAS) {
  console.error("usage: node build-countries.mjs <dataDir> <out.json> <countries-50m.json>");
  process.exit(1);
}

const read = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));

const ne = read("ne50_admin0.geojson");
const places = read("ne110_places.geojson");
const topo = JSON.parse(fs.readFileSync(ATLAS, "utf8"));

/** World Bank: most recent non-empty value per country. */
function wb(file) {
  const rows = read(file)[1] || [];
  const map = new Map();
  for (const r of rows) {
    if (r.value == null) continue;
    const iso = r.countryiso3code;
    if (!/^[A-Z]{3}$/.test(iso || "")) continue;
    map.set(iso, { value: Number(r.value), year: Number(r.date) });
  }
  return map;
}

const withdrawal = wb("wb_ER.H2O.FWTL.K3.json");
const agShare = wb("wb_ER.H2O.FWAG.ZS.json");
const inShare = wb("wb_ER.H2O.FWIN.ZS.json");
const doShare = wb("wb_ER.H2O.FWDM.ZS.json");
const pm25 = wb("wb_EN.ATM.PM25.MC.M3.json");

/** Capital cities, so a country's live read is anchored somewhere people live. */
const capitals = new Map();
for (const f of places.features) {
  const p = f.properties;
  if (!/^Admin-0 capital$/i.test(p.FEATURECLA || "")) continue;
  const iso = p.ADM0_A3;
  const lat = Number(p.LATITUDE);
  const lon = Number(p.LONGITUDE);
  if (!iso || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
  if (!capitals.has(iso)) capitals.set(iso, { name: String(p.NAME), lat, lon });
}

/**
 * How much of a country a Natural Earth feature is. Used to break ties when
 * several features claim one numeric code.
 */
const TYPE_RANK = {
  "Sovereign country": 3,
  Country: 3,
  Disputed: 2,
  Indeterminate: 2,
  Sovereignty: 1,
  Dependency: 0,
};
const rankOf = (p) => TYPE_RANK[p.TYPE] ?? 0;
/** A state in its own right, however small or thinly populated. */
const isSovereign = (p) => rankOf(p) >= 3;

/**
 * Natural Earth admin-0 keyed by ISO 3166 numeric, to match the topology ids.
 *
 * Several features can share one code, because the `_EH` columns file a
 * dependency under its sovereign's numeric: 036 is claimed by Australia, by
 * Ashmore and Cartier Islands and by the Australian Indian Ocean Territories.
 * Last-write-wins handed 036 to an uninhabited reef, which the population
 * filter below then dropped — silently deleting Australia from the world.
 * So rank the claimants and keep the sovereign state.
 */
const neByNum = new Map();
for (const f of ne.features) {
  const p = f.properties;
  const n = p.ISO_N3_EH && p.ISO_N3_EH !== "-99" ? p.ISO_N3_EH : p.ISO_N3;
  if (!n || n === "-99") continue;
  const key = String(n).padStart(3, "0");
  const prev = neByNum.get(key);
  if (prev) {
    const rank = rankOf(p);
    const prevRank = rankOf(prev);
    const better =
      rank > prevRank ||
      (rank === prevRank &&
        Number(p.POP_EST || 0) > Number(prev.POP_EST || 0));
    if (!better) continue;
  }
  neByNum.set(key, p);
}

/** A few NE names are the long official form; these read better in a UI. */
const SHORT_NAME = {
  USA: "United States",
  GBR: "United Kingdom",
  COD: "DR Congo",
  COG: "Republic of the Congo",
  CZE: "Czechia",
  KOR: "South Korea",
  PRK: "North Korea",
  LAO: "Laos",
  SYR: "Syria",
  TZA: "Tanzania",
  VEN: "Venezuela",
  BOL: "Bolivia",
  IRN: "Iran",
  VAT: "Vatican City",
  FSM: "Micronesia",
  BRN: "Brunei",
  MDA: "Moldova",
  MKD: "North Macedonia",
};

const CONTINENTS = new Set([
  "Europe", "Africa", "South America", "Asia", "North America", "Oceania",
]);

const flagOf = (a2) =>
  a2 && /^[A-Z]{2}$/.test(a2)
    ? String.fromCodePoint(...[...a2].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))
    : "\u{1F3F3}\u{FE0F}";

const r3 = (v) => Math.round(v * 1000) / 1000;
const r4 = (v) => Math.round(v * 1e4) / 1e4;

const out = {};
const skipped = [];

/** Numeric codes the 1:50m topology can actually draw. */
const topoIds = new Set(
  topo.objects.countries.geometries.map((g) => String(g.id).padStart(3, "0")),
);

/**
 * Builds one country row, or returns null and logs why it was left out.
 * `numeric` is its ISO 3166 numeric code — the key the topology uses, so a
 * country whose code the 1:50m topology does not carry still gets a row and
 * simply renders without an outline.
 */
function addCountry(p, numeric) {
  // Natural Earth files real island nations (Maldives, Mauritius, Seychelles)
  // under "Seven seas (open ocean)", so fall back to their UN region.
  let continent = p.CONTINENT;
  if (!CONTINENTS.has(continent)) {
    const un = p.REGION_UN;
    const sub = p.SUBREGION || "";
    if (un === "Americas") continent = /South America/i.test(sub) ? "South America" : "North America";
    else if (CONTINENTS.has(un)) continent = un;
  }
  if (!CONTINENTS.has(continent)) { skipped.push(`${p.NAME} (${p.CONTINENT}/${p.REGION_UN})`); return; }
  // Uninhabited dependencies have no one to read air or water for. A sovereign
  // state stays in however few people live there — Vatican City has 825.
  const pop = Number(p.POP_EST);
  if (!isSovereign(p) && Number.isFinite(pop) && pop < 1000) {
    skipped.push(`${p.NAME} (pop ${pop})`);
    return;
  }

  const iso3 =
    p.ISO_A3_EH && p.ISO_A3_EH !== "-99" ? p.ISO_A3_EH : p.ADM0_A3;
  const iso2 = p.ISO_A2_EH && p.ISO_A2_EH !== "-99" ? p.ISO_A2_EH : p.ISO_A2;
  if (!/^[A-Z]{3}$/.test(iso3 || "")) { skipped.push(`${p.NAME} (bad ISO3)`); return; }
  if (out[iso3]) return;

  const cap = capitals.get(p.ADM0_A3) ?? capitals.get(iso3);
  const lat = cap ? cap.lat : Number(p.LABEL_Y);
  const lon = cap ? cap.lon : Number(p.LABEL_X);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) { skipped.push(`${p.NAME} (no point)`); return; }

  // Sector split, normalised to integers summing to 100.
  const a = agShare.get(iso3), i = inShare.get(iso3), d = doShare.get(iso3);
  let sectors = null;
  if (a && i && d) {
    const sum = a.value + i.value + d.value;
    if (sum > 0) {
      let ag = Math.round((a.value / sum) * 100);
      let ind = Math.round((i.value / sum) * 100);
      let mun = 100 - ag - ind;
      if (mun < 0) { ind += mun; mun = 0; }
      sectors = { agriculture: ag, industry: ind, municipal: mun };
    }
  }

  const w = withdrawal.get(iso3);
  const air = pm25.get(iso3);

  out[iso3] = {
    iso3,
    numeric,
    name: SHORT_NAME[iso3] ?? String(p.NAME || p.NAME_EN),
    flag: flagOf(iso2),
    continent,
    lat: r4(lat),
    lon: r4(lon),
    station: cap ? cap.name.replace(/\s+/g, ' ').trim() : `${p.NAME || p.NAME_EN} (national)`,
    withdrawalKm3PerYear: w ? r3(w.value) : null,
    withdrawalYear: w ? w.year : null,
    sectors,
    pm25: air ? Math.round(air.value * 10) / 10 : null,
    pm25Year: air ? air.year : null,
    population: Number.isFinite(Number(p.POP_EST)) ? Math.round(Number(p.POP_EST)) : null,
  };
}

// Pass 1: every landmass the 1:50m topology draws, so each row has an outline.
for (const g of topo.objects.countries.geometries) {
  const numeric = String(g.id).padStart(3, "0");
  const p = neByNum.get(numeric);
  if (!p) { skipped.push(`${g.properties?.name} (no ISO)`); continue; }
  addCountry(p, numeric);
}

// Pass 2: sovereign states too small to appear in a 1:50m world topology.
// Tuvalu is a UN member state of 11,000 people; leaving it out because the
// atlas cannot draw it at this scale would be the wrong kind of silence.
for (const f of ne.features) {
  const p = f.properties;
  if (!isSovereign(p)) continue;
  // Only states ISO 3166 has actually coded. Natural Earth's own placeholders
  // for territories with no ISO entry (Somaliland "SOL", Northern Cyprus
  // "CYN") are not country codes, and the live APIs key on real ones.
  const a3 = p.ISO_A3_EH && p.ISO_A3_EH !== "-99" ? p.ISO_A3_EH : p.ISO_A3;
  if (!/^[A-Z]{3}$/.test(a3 || "")) { skipped.push(`${p.NAME} (no ISO code)`); continue; }
  const n = p.ISO_N3_EH && p.ISO_N3_EH !== "-99" ? p.ISO_N3_EH : p.ISO_N3;
  const numeric = n && n !== "-99" ? String(n).padStart(3, "0") : null;
  if (numeric && topoIds.has(numeric)) continue;
  addCountry(p, numeric);
}

const list = Object.values(out);
const ordered = {};
for (const c of list.sort((x, y) => x.name.localeCompare(y.name, "en"))) ordered[c.iso3] = c;
fs.writeFileSync(OUT, JSON.stringify(ordered) + "\n");

const byCont = {};
for (const c of list) byCont[c.continent] = (byCont[c.continent] || 0) + 1;
console.log("countries written:", list.length);
console.log("by continent:", JSON.stringify(byCont));
console.log("with withdrawal:", list.filter((c) => c.withdrawalKm3PerYear != null).length);
console.log("with sectors   :", list.filter((c) => c.sectors).length);
console.log("with pm2.5     :", list.filter((c) => c.pm25 != null).length);
console.log("with capital   :", list.filter((c) => !/\(national\)$/.test(c.station)).length);
console.log("skipped:", skipped.length, skipped.slice(0, 10).join(", "));
console.log("--- spot checks ---");
for (const k of ["GBR", "IND", "USA", "NGA", "CHN", "BRA"]) {
  const c = ordered[k];
  console.log(k, c ? `${c.flag} ${c.name} | ${c.station} ${c.lat},${c.lon} | ${c.withdrawalKm3PerYear} km³ (${c.withdrawalYear}) | ${JSON.stringify(c.sectors)} | pm2.5 ${c.pm25}` : "MISSING");
}
