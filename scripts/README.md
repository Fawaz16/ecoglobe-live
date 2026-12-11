# Data generators

`src/data/countries.json` and `src/data/regions.json` are **generated and
committed**. The app reads them directly, so it needs no network call to know
what the countries and regions are — only their live readings are fetched.

Regenerate them when the upstream sources publish new figures:

```bash
./scripts/fetch-sources.sh /tmp/ecoglobe-sources
node scripts/build-countries.mjs /tmp/ecoglobe-sources src/data/countries.json ./node_modules/world-atlas/countries-50m.json
node scripts/extract-regions-all.mjs /tmp/ecoglobe-sources/ne10_admin1.geojson src/data/countries.json src/data/regions.json
```

Both scripts print sanity checks — country counts per continent, how many
countries publish each figure, and spot checks against published areas. Read
them before committing the result.

## Sources

| Field | Source | Licence |
| --- | --- | --- |
| Names, flags, capitals, coordinates, continents | Natural Earth 1:50m admin-0 + 1:110m populated places | Public domain |
| Region names, codes, coordinates, boundaries | Natural Earth 1:10m admin-1 (ISO 3166-2 subdivisions) | Public domain |
| Freshwater withdrawal, sector split | World Bank `ER.H2O.FWTL.K3`, `ER.H2O.FW{AG,IN,DM}.ZS`, from FAO AQUASTAT | CC BY 4.0 |
| PM2.5 annual mean exposure | World Bank `EN.ATM.PM25.MC.M3` | CC BY 4.0 |

Natural Earth leaves `area_sqkm` empty, so region areas are measured from the
boundary polygons with a spherical-excess formula. They land within a few per
cent of published figures; the difference is coastline detail and disputed
territory.

Not every country publishes every figure. The generator records this per
country in `provenance`, and the interface says so rather than substituting a
number silently.
