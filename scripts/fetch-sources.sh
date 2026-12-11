#!/usr/bin/env bash
# Download the open datasets the generated tables are built from.
#
# Everything here is public domain or openly licensed and needs no API key.
# Usage:  ./scripts/fetch-sources.sh /tmp/ecoglobe-sources
set -euo pipefail

DEST="${1:-./.sources}"
mkdir -p "$DEST"

NE="https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson"
WB="https://api.worldbank.org/v2/country/all/indicator"

echo "Natural Earth (public domain)…"
curl -fsSL -o "$DEST/ne50_admin0.geojson"  "$NE/ne_50m_admin_0_countries.geojson"
curl -fsSL -o "$DEST/ne10_admin1.geojson"  "$NE/ne_10m_admin_1_states_provinces.geojson"
curl -fsSL -o "$DEST/ne110_places.geojson" "$NE/ne_110m_populated_places.geojson"

echo "World Bank indicators (CC BY 4.0)…"
for ind in ER.H2O.FWTL.K3 ER.H2O.FWAG.ZS ER.H2O.FWIN.ZS ER.H2O.FWDM.ZS EN.ATM.PM25.MC.M3; do
  curl -fsSL -o "$DEST/wb_${ind}.json" \
    "${WB}/${ind}?format=json&per_page=20000&mrnev=1"
done

echo
echo "Done. Now regenerate the committed tables:"
echo "  node scripts/build-countries.mjs $DEST src/data/countries.json ./node_modules/world-atlas/countries-50m.json"
echo "  node scripts/extract-regions-all.mjs $DEST/ne10_admin1.geojson src/data/countries.json src/data/regions.json"
