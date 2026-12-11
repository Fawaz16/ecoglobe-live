import fs from "node:fs";

const src = process.argv[2];
const countriesPath = process.argv[3];
const out = process.argv[4];
if (!src || !countriesPath || !out) {
  console.error("usage: node extract-regions-all.mjs <admin1.geojson> <countries.json> <out.json>");
  process.exit(1);
}

const countries = JSON.parse(fs.readFileSync(countriesPath, "utf8"));
const WANT = new Set(Object.keys(countries));

const R_KM = 6371.0088;
const rad = (d) => (d * Math.PI) / 180;

function ringAreaKm2(ring) {
  let total = 0;
  for (let i = 0; i < ring.length; i++) {
    const [lon1, lat1] = ring[i];
    const [lon2, lat2] = ring[(i + 1) % ring.length];
    let dLon = rad(lon2 - lon1);
    while (dLon > Math.PI) dLon -= 2 * Math.PI;
    while (dLon < -Math.PI) dLon += 2 * Math.PI;
    total += dLon * (2 + Math.sin(rad(lat1)) + Math.sin(rad(lat2)));
  }
  return Math.abs((total * R_KM * R_KM) / 2);
}
const polygonAreaKm2 = (poly) => {
  if (!poly.length) return 0;
  let a = ringAreaKm2(poly[0]);
  for (let i = 1; i < poly.length; i++) a -= ringAreaKm2(poly[i]);
  return Math.max(0, a);
};
const geometryAreaKm2 = (g) =>
  !g ? 0
  : g.type === "Polygon" ? polygonAreaKm2(g.coordinates)
  : g.type === "MultiPolygon" ? g.coordinates.reduce((s, p) => s + polygonAreaKm2(p), 0)
  : 0;

/** English pluralisation good enough for subdivision nouns. */
function plural(word) {
  if (!word) return "Regions";
  if (/[^aeiou]y$/i.test(word)) return word.slice(0, -1) + "ies";
  if (/(s|x|z|ch|sh)$/i.test(word)) return word + "es";
  return word + "s";
}
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);

const g = JSON.parse(fs.readFileSync(src, "utf8"));
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : null);
const r4 = (v) => Math.round(v * 1e4) / 1e4;

const raw = {};
for (const f of g.features) {
  const p = f.properties || {};
  const iso3 = WANT.has(p.adm0_a3) ? p.adm0_a3 : null;
  if (!iso3) continue;
  if (p.FCLASS_ISO && p.FCLASS_ISO !== "Admin-1 scale rank") continue;
  const lat = num(p.latitude), lon = num(p.longitude);
  const nameEn = String(p.name_en || p.name || "").trim();
  const nameLocal = String(p.name || p.name_en || "").trim();
  if (!nameEn || lat === null || lon === null) continue;
  (raw[iso3] ||= []).push({
    nameEn,
    nameLocal,
    code: p.iso_3166_2 ? String(p.iso_3166_2) : null,
    kind: p.type_en ? String(p.type_en).trim() : null,
    lat, lon,
    area: geometryAreaKm2(f.geometry),
  });
}

const ordered = {};
for (const iso3 of [...WANT].sort()) {
  const units = raw[iso3] ?? [];
  if (!units.length) continue;

  // Merge the pieces of any unit Natural Earth splits across features.
  //
  // Keyed on name *and* ISO 3166-2 code, because neither alone is enough.
  // Name alone merges distinct places that share a label: name_en for US-DC
  // is "Washington", which folded the District of Columbia into Washington
  // state. Code alone merges distinct places that share a code: Madagascar's
  // 22 regions carry only 6 province codes between them, and averaging their
  // positions would give one meaningless air reading for four provinces.
  const groups = new Map();
  for (const u of units) {
    const key = u.code ? `${u.code}|${u.nameEn}` : `name:${u.nameEn}`;
    const prev = groups.get(key);
    if (!prev) { groups.set(key, { ...u }); continue; }
    const w = prev.area + u.area;
    if (w > 0) {
      prev.lat = (prev.lat * prev.area + u.lat * u.area) / w;
      prev.lon = (prev.lon * prev.area + u.lon * u.area) / w;
    }
    prev.area = w;
  }
  const list = [...groups.values()];

  // Where two subdivisions share one English label, show the local name so
  // the list does not read as a duplicate.
  const labelCount = new Map();
  for (const u of list) labelCount.set(u.nameEn, (labelCount.get(u.nameEn) ?? 0) + 1);
  for (const u of list) {
    u.name =
      labelCount.get(u.nameEn) > 1 && u.nameLocal && u.nameLocal !== u.nameEn
        ? u.nameLocal
        : u.nameEn;
  }

  // Name the tier from what the subdivisions actually are.
  const tally = new Map();
  for (const u of list) if (u.kind) tally.set(u.kind, (tally.get(u.kind) ?? 0) + 1);
  const ranked = [...tally.entries()].sort((a, b) => b[1] - a[1]);
  let tier = "Regions";
  let tierSingular = "region";
  if (ranked.length) {
    const [first, firstN] = ranked[0];
    tier = plural(first);
    tierSingular = first.toLowerCase();
    const second = ranked[1];
    // A sizeable second type earns a mention: "States and union territories".
    if (second && second[1] / list.length > 0.12) {
      tier = `${plural(first)} and ${plural(second[0]).toLowerCase()}`;
      tierSingular = `${first.toLowerCase()} or ${second[0].toLowerCase()}`;
    } else if (firstN / list.length < 0.6) {
      tier = "Regions";
      tierSingular = "region";
    }
  }

  ordered[iso3] = {
    tier,
    tierSingular,
    items: list
      .map((u) => ({
        name: u.name,
        code: u.code,
        kind: u.kind,
        lat: r4(u.lat),
        lon: r4(u.lon),
        areaKm2: Math.round(u.area),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "en")),
  };
}

fs.writeFileSync(out, JSON.stringify(ordered) + "\n");

const counts = Object.entries(ordered).map(([k, v]) => [k, v.items.length]);
counts.sort((a, b) => b[1] - a[1]);
console.log("countries with regions:", counts.length, "of", WANT.size);
console.log("total regions:", counts.reduce((n, [, c]) => n + c, 0));
console.log("largest:", counts.slice(0, 8).map(([k, c]) => `${k}:${c}`).join(" "));
console.log("--- tier labels ---");
for (const k of ["USA", "IND", "JPN", "GBR", "FRA", "NGA", "CHN", "DEU", "BRA", "EGY", "ZAF", "RUS", "ITA"]) {
  if (ordered[k]) console.log(" ", k.padEnd(4), String(ordered[k].items.length).padStart(3), "|", ordered[k].tier, "/", ordered[k].tierSingular);
}
console.log("no regions:", [...WANT].filter((k) => !ordered[k]).join(" "));
