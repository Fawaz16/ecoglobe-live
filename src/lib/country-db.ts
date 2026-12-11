/**
 * EcoGlobe Live — verified national baselines.
 *
 * Every figure here is a *baseline*: a published national statistic used to
 * drive the simulation when a live sensor read is unavailable or times out.
 * Live readings (Open-Meteo, UK Environment Agency) always take precedence.
 *
 * Sources:
 *  - Freshwater withdrawals & sector shares: FAO AQUASTAT (rounded; shares are
 *    approximate national averages normalised to 100%).
 *  - PM2.5 / NO2 / wind baselines: multi-year national urban averages, used
 *    only as a fallback for the live Open-Meteo current-conditions read.
 *
 * Figures are indicative national averages for education and demonstration,
 * not regulatory or operational values.
 */

import worldData from "@/data/countries.json";

export const SECONDS_PER_YEAR = 31_556_952;

/** Global freshwater withdrawal rate used by the landing-page counter. */
export const GLOBAL_LITERS_PER_SEC = 126_839_168;

export type SectorKey = "agriculture" | "industry" | "municipal";

export type ContinentKey =
  | "Europe"
  | "Africa"
  | "South America"
  | "Asia"
  | "North America"
  | "Oceania";

export interface SectorSplit {
  agriculture: number;
  industry: number;
  municipal: number;
}

export interface AirDriverRef {
  /** Key into AIR_DRIVERS. */
  id: AirDriverId;
  /** Share of this country's local emission load, in percent. */
  weight: number;
}

export interface CountryRecord {
  iso3: string;
  name: string;
  flag: string;
  continent: ContinentKey;
  /** Representative monitoring point (largest urban area or key catchment). */
  lat: number;
  lon: number;
  /** Representative station or city the live read is anchored to. */
  station: string;
  /** Total freshwater withdrawal, km³/year. 0 when no figure is published. */
  withdrawalKm3PerYear: number;
  sectors: SectorSplit;
  baseline: {
    pm25: number;
    no2: number;
    windSpeedKmh: number;
  };
  headlineCause: string;
  /** One sentence per withdrawal sector. */
  notes: Record<SectorKey, string>;
  airDrivers: AirDriverRef[];
  /** ISO 3166-1 numeric code, used to look up this country's outline. */
  numeric: string | null;
  /** Reporting year behind each published figure. */
  withdrawalYear: number | null;
  pm25Year: number | null;
  population: number | null;
  /** Where each figure came from, so the interface can say so plainly. */
  provenance: {
    water: "published" | "unpublished";
    sectors: "published" | "worldAverage";
    pm25: "published" | "worldMedian";
    editorial: "curated" | "generic";
  };
}

/**
 * The hand-written records below carry editorial research — a headline cause,
 * per-sector notes and a weighted emissions breakdown — that no open dataset
 * provides. Measurements come from the generated world table instead.
 */
export type CuratedRecord = Omit<
  CountryRecord,
  "numeric" | "withdrawalYear" | "pm25Year" | "population" | "provenance"
>;

export type AirDriverId =
  | "traffic"
  | "dieselFleet"
  | "coalPower"
  | "gasPower"
  | "industry"
  | "residentialSolidFuel"
  | "woodstoves"
  | "cropBurning"
  | "wasteBurning"
  | "brickKilns"
  | "mining"
  | "wildfire"
  | "shipping"
  | "desertDust";

export interface CauseCard {
  id: string;
  title: string;
  /** Share of the relevant load, in percent. */
  share: number;
  why: string[];
  fix: string[];
}

/** Litres per second withdrawn nationally, derived from the FAO annual figure. */
export function litersPerSec(country: CountryRecord): number {
  return (country.withdrawalKm3PerYear * 1e12) / SECONDS_PER_YEAR;
}

/* -------------------------------------------------------------------------- */
/* Country baselines                                                          */
/* -------------------------------------------------------------------------- */

const CURATED_DB: Record<string, CuratedRecord> = {
  /* ---------------------------------- Europe -------------------------------- */
  GBR: {
    iso3: "GBR",
    name: "United Kingdom",
    flag: "🇬🇧",
    continent: "Europe",
    lat: 51.8116,
    lon: -0.0292,
    station: "Ware, River Lea (Hertfordshire)",
    withdrawalKm3PerYear: 8.5,
    sectors: { agriculture: 9, industry: 33, municipal: 58 },
    baseline: {
      pm25: 9,
      no2: 24,
      windSpeedKmh: 15.0,
    },
    headlineCause:
      "Public water supply dominates abstraction, and chalk-aquifer rivers like the Lea run low in dry summers.",
    notes: {
      agriculture:
        "Abstraction is concentrated in East Anglia and the South East — the driest, most water-stressed parts of the country — for salads, potatoes and soft fruit.",
      industry:
        "Thermal power and refining still take large volumes for cooling, though the coal phase-out has cut this sharply since 2012.",
      municipal:
        "Roughly a fifth of supply is lost to leakage from Victorian-era cast-iron mains before it reaches a tap.",
    },
    airDrivers: [
      { id: "traffic", weight: 46 },
      { id: "woodstoves", weight: 31 },
      { id: "gasPower", weight: 23 },
    ],
  },
  DEU: {
    iso3: "DEU",
    name: "Germany",
    flag: "🇩🇪",
    continent: "Europe",
    lat: 52.52,
    lon: 13.405,
    station: "Berlin urban reference",
    withdrawalKm3PerYear: 24.1,
    sectors: { agriculture: 1, industry: 81, municipal: 18 },
    baseline: {
      pm25: 11,
      no2: 22,
      windSpeedKmh: 14.0,
    },
    headlineCause:
      "Once-through cooling for power and heavy industry accounts for the overwhelming majority of withdrawals.",
    notes: {
      agriculture:
        "Irrigation is a small share nationally, but rising: consecutive dry summers since 2018 have pushed growers in Brandenburg and Lower Saxony onto groundwater.",
      industry:
        "Power stations and the chemical corridor along the Rhine take enormous cooling volumes; most is returned warmer, which itself stresses river ecology.",
      municipal:
        "Per-capita household use is among the lowest in Western Europe, at roughly 125 L/person/day.",
    },
    airDrivers: [
      { id: "traffic", weight: 42 },
      { id: "industry", weight: 33 },
      { id: "coalPower", weight: 25 },
    ],
  },
  FRA: {
    iso3: "FRA",
    name: "France",
    flag: "🇫🇷",
    continent: "Europe",
    lat: 48.8566,
    lon: 2.3522,
    station: "Paris urban reference",
    withdrawalKm3PerYear: 26.9,
    sectors: { agriculture: 10, industry: 69, municipal: 21 },
    baseline: {
      pm25: 11,
      no2: 23,
      windSpeedKmh: 14.0,
    },
    headlineCause:
      "Nuclear cooling drives withdrawals, and low summer river flows now force periodic generation cuts.",
    notes: {
      agriculture:
        "Maize irrigation in the south-west concentrates demand in exactly the weeks when river flows are lowest.",
      industry:
        "The nuclear fleet withdraws heavily from the Rhône, Loire and Garonne; heatwaves that raise intake temperatures have repeatedly curtailed output.",
      municipal:
        "Drought orders restricting household and garden use have become routine summer policy across most départements.",
    },
    airDrivers: [
      { id: "traffic", weight: 44 },
      { id: "woodstoves", weight: 34 },
      { id: "industry", weight: 22 },
    ],
  },
  ESP: {
    iso3: "ESP",
    name: "Spain",
    flag: "🇪🇸",
    continent: "Europe",
    lat: 40.4168,
    lon: -3.7038,
    station: "Madrid urban reference",
    withdrawalKm3PerYear: 32.5,
    sectors: { agriculture: 68, industry: 18, municipal: 14 },
    baseline: {
      pm25: 10,
      no2: 20,
      windSpeedKmh: 12.0,
    },
    headlineCause:
      "Export irrigation in a drying climate is drawing aquifers down faster than they recharge.",
    notes: {
      agriculture:
        "Greenhouse and orchard irrigation in Almería, Murcia and the Guadalquivir basin runs on aquifers that are being mined, with thousands of unlicensed wells.",
      industry:
        "Food processing and tourism-linked services concentrate demand on the Mediterranean coast in peak season.",
      municipal:
        "Summer tourist populations can multiply local municipal demand several times over on the islands and coast.",
    },
    airDrivers: [
      { id: "traffic", weight: 48 },
      { id: "desertDust", weight: 29 },
      { id: "industry", weight: 23 },
    ],
  },

  /* ---------------------------------- Africa -------------------------------- */
  NGA: {
    iso3: "NGA",
    name: "Nigeria",
    flag: "🇳🇬",
    continent: "Africa",
    lat: 6.5244,
    lon: 3.3792,
    station: "Lagos urban reference",
    withdrawalKm3PerYear: 12.6,
    sectors: { agriculture: 44, industry: 15, municipal: 41 },
    baseline: {
      pm25: 35,
      no2: 18,
      windSpeedKmh: 11.0,
    },
    headlineCause:
      "Piped supply reaches a minority of households, so demand is met by unregulated private boreholes.",
    notes: {
      agriculture:
        "Dry-season irrigation around the Hadejia-Jama'are floodplain and Lake Chad basin competes with wetlands that are already shrinking.",
      industry:
        "Oil processing, cement and brewing draw directly from groundwater where municipal supply is unreliable.",
      municipal:
        "Lagos households and businesses sink private boreholes to compensate for intermittent mains supply, causing localised drawdown and saline intrusion near the coast.",
    },
    airDrivers: [
      { id: "dieselFleet", weight: 41 },
      { id: "wasteBurning", weight: 32 },
      { id: "residentialSolidFuel", weight: 27 },
    ],
  },
  EGY: {
    iso3: "EGY",
    name: "Egypt",
    flag: "🇪🇬",
    continent: "Africa",
    lat: 30.0444,
    lon: 31.2357,
    station: "Cairo urban reference",
    withdrawalKm3PerYear: 77.5,
    sectors: { agriculture: 79, industry: 7, municipal: 14 },
    baseline: {
      pm25: 40,
      no2: 30,
      windSpeedKmh: 13.0,
    },
    headlineCause:
      "Almost all freshwater comes from a single river shared upstream, and per-capita availability is already below the scarcity threshold.",
    notes: {
      agriculture:
        "Flood irrigation of rice, sugarcane and cotton in the Nile Delta consumes the bulk of the country's fixed Nile allocation.",
      industry:
        "Industrial demand is modest in volume but concentrated along the Delta and canal corridor, where return flows carry heavy loads.",
      municipal:
        "A fast-growing population is dividing an essentially fixed river allocation into ever-smaller per-person shares.",
    },
    airDrivers: [
      { id: "desertDust", weight: 36 },
      { id: "traffic", weight: 34 },
      { id: "cropBurning", weight: 30 },
    ],
  },
  ZAF: {
    iso3: "ZAF",
    name: "South Africa",
    flag: "🇿🇦",
    continent: "Africa",
    lat: -26.2041,
    lon: 28.0473,
    station: "Johannesburg urban reference",
    withdrawalKm3PerYear: 12.5,
    sectors: { agriculture: 63, industry: 11, municipal: 26 },
    baseline: {
      pm25: 22,
      no2: 20,
      windSpeedKmh: 14.0,
    },
    headlineCause:
      "A semi-arid country runs inter-basin transfers at full stretch while distribution losses stay high.",
    notes: {
      agriculture:
        "Irrigated fruit, wine and sugar in the Western Cape and Mpumalanga draw on catchments that failed outright in the 2015–2018 drought.",
      industry:
        "Coal power and deep-level mining need continuous water, and acid mine drainage degrades what returns.",
      municipal:
        "Non-revenue water — leaks plus unbilled use — exceeds 35% in many municipalities, a loss larger than the entire industrial share.",
    },
    airDrivers: [
      { id: "coalPower", weight: 43 },
      { id: "mining", weight: 30 },
      { id: "residentialSolidFuel", weight: 27 },
    ],
  },
  KEN: {
    iso3: "KEN",
    name: "Kenya",
    flag: "🇰🇪",
    continent: "Africa",
    lat: -1.2921,
    lon: 36.8219,
    station: "Nairobi urban reference",
    withdrawalKm3PerYear: 3.2,
    sectors: { agriculture: 59, industry: 4, municipal: 37 },
    baseline: {
      pm25: 20,
      no2: 12,
      windSpeedKmh: 11.0,
    },
    headlineCause:
      "Rain-fed catchments feeding Nairobi are being deforested while demand grows and rainfall gets less reliable.",
    notes: {
      agriculture:
        "Horticulture and cut-flower farms around Lake Naivasha abstract heavily for export crops, lowering lake levels.",
      industry:
        "Industrial withdrawal is small in absolute terms, concentrated in Nairobi's manufacturing belt.",
      municipal:
        "Degradation of the Mau Forest and Aberdare catchments cuts dry-season yield into the Ndakaini reservoir that supplies the capital.",
    },
    airDrivers: [
      { id: "residentialSolidFuel", weight: 40 },
      { id: "dieselFleet", weight: 34 },
      { id: "wasteBurning", weight: 26 },
    ],
  },

  /* ------------------------------ South America ----------------------------- */
  BRA: {
    iso3: "BRA",
    name: "Brazil",
    flag: "🇧🇷",
    continent: "South America",
    lat: -23.5505,
    lon: -46.6333,
    station: "São Paulo urban reference",
    withdrawalKm3PerYear: 74.8,
    sectors: { agriculture: 60, industry: 17, municipal: 23 },
    baseline: {
      pm25: 12,
      no2: 16,
      windSpeedKmh: 11.0,
    },
    headlineCause:
      "Water is abundant nationally but badly matched to where people live — and Amazon deforestation is weakening the rainfall that feeds the south.",
    notes: {
      agriculture:
        "Irrigated soy, sugarcane and cattle feed in the Cerrado draw on the same aquifers that sustain dry-season river flow.",
      industry:
        "Hydropower, pulp and steel concentrate demand in the industrialised south-east.",
      municipal:
        "São Paulo's 20 million people depend on the Cantareira system, which came within weeks of failing in 2014–2015.",
    },
    airDrivers: [
      { id: "wildfire", weight: 38 },
      { id: "traffic", weight: 35 },
      { id: "industry", weight: 27 },
    ],
  },
  ARG: {
    iso3: "ARG",
    name: "Argentina",
    flag: "🇦🇷",
    continent: "South America",
    lat: -34.6037,
    lon: -58.3816,
    station: "Buenos Aires urban reference",
    withdrawalKm3PerYear: 37.8,
    sectors: { agriculture: 74, industry: 11, municipal: 15 },
    baseline: {
      pm25: 13,
      no2: 18,
      windSpeedKmh: 15.0,
    },
    headlineCause:
      "Irrigated export agriculture in arid western provinces depends on shrinking Andean snowmelt.",
    notes: {
      agriculture:
        "Vineyards and orchards in Mendoza and San Juan run almost entirely on Andean snowmelt, which is declining as glaciers retreat.",
      industry:
        "Food processing and petrochemicals cluster along the Paraná river corridor.",
      municipal:
        "Greater Buenos Aires combines high per-capita use with ageing distribution networks and large unmetered zones.",
    },
    airDrivers: [
      { id: "traffic", weight: 45 },
      { id: "cropBurning", weight: 29 },
      { id: "industry", weight: 26 },
    ],
  },
  COL: {
    iso3: "COL",
    name: "Colombia",
    flag: "🇨🇴",
    continent: "South America",
    lat: 4.711,
    lon: -74.0721,
    station: "Bogotá urban reference",
    withdrawalKm3PerYear: 12.9,
    sectors: { agriculture: 54, industry: 25, municipal: 21 },
    baseline: {
      pm25: 15,
      no2: 20,
      windSpeedKmh: 9.0,
    },
    headlineCause:
      "High-altitude páramo wetlands that regulate the dry-season supply are being converted to farmland and mining.",
    notes: {
      agriculture:
        "Rice, oil palm and banana irrigation in the Magdalena valley peaks exactly when El Niño cuts rainfall.",
      industry:
        "Coffee processing, cement and oil extraction draw from Andean tributaries with limited low-flow capacity.",
      municipal:
        "Bogotá's supply depends on páramo moorland acting as a sponge; drained or grazed páramo loses that storage permanently.",
    },
    airDrivers: [
      { id: "dieselFleet", weight: 42 },
      { id: "industry", weight: 31 },
      { id: "wildfire", weight: 27 },
    ],
  },

  /* ----------------------------------- Asia --------------------------------- */
  IND: {
    iso3: "IND",
    name: "India",
    flag: "🇮🇳",
    continent: "Asia",
    lat: 28.6139,
    lon: 77.209,
    station: "Delhi urban reference",
    withdrawalKm3PerYear: 761,
    sectors: { agriculture: 90, industry: 2, municipal: 8 },
    baseline: {
      pm25: 55,
      no2: 32,
      windSpeedKmh: 8.0,
    },
    headlineCause:
      "The world's largest groundwater extraction, driven by subsidised electricity for irrigation pumps.",
    notes: {
      agriculture:
        "Free or near-free power for tube wells makes pumping effectively costless, so water-hungry paddy and sugarcane are grown in semi-arid Punjab, Haryana and Maharashtra while the water table falls by up to a metre a year.",
      industry:
        "Industry's share is small nationally but locally decisive — thermal power and textile dyeing can dominate a single river's abstraction and pollution load.",
      municipal:
        "Many cities supply water only a few hours a day, which pushes households onto private borewells and tankers.",
    },
    airDrivers: [
      { id: "cropBurning", weight: 34 },
      { id: "coalPower", weight: 25 },
      { id: "brickKilns", weight: 22 },
      { id: "dieselFleet", weight: 19 },
    ],
  },
  CHN: {
    iso3: "CHN",
    name: "China",
    flag: "🇨🇳",
    continent: "Asia",
    lat: 39.9042,
    lon: 116.4074,
    station: "Beijing urban reference",
    withdrawalKm3PerYear: 598,
    sectors: { agriculture: 64, industry: 23, municipal: 13 },
    baseline: {
      pm25: 32,
      no2: 30,
      windSpeedKmh: 11.0,
    },
    headlineCause:
      "Most of the population and farmland sit in the water-scarce north, sustained by long-distance transfers and aquifer overdraft.",
    notes: {
      agriculture:
        "The North China Plain grows a large share of the national wheat crop on groundwater that has been in deficit for decades, creating measurable land subsidence.",
      industry:
        "Coal mining, power and steel — all concentrated in the dry north — are among the most water-intensive sectors.",
      municipal:
        "Beijing and Tianjin depend on the South-North Water Transfer Project, which moves water more than 1,000 km to meet urban demand.",
    },
    airDrivers: [
      { id: "coalPower", weight: 36 },
      { id: "industry", weight: 32 },
      { id: "traffic", weight: 20 },
      { id: "desertDust", weight: 12 },
    ],
  },
  JPN: {
    iso3: "JPN",
    name: "Japan",
    flag: "🇯🇵",
    continent: "Asia",
    lat: 35.6762,
    lon: 139.6503,
    station: "Tokyo urban reference",
    withdrawalKm3PerYear: 81.5,
    sectors: { agriculture: 67, industry: 13, municipal: 20 },
    baseline: {
      pm25: 11,
      no2: 20,
      windSpeedKmh: 13.0,
    },
    headlineCause:
      "Rainfall is high but storage is limited by short, steep rivers, and a declining rural population is leaving irrigation systems underused.",
    notes: {
      agriculture:
        "Paddy rice cultivation accounts for most withdrawal, though much of it returns to the same catchment through the terrace system.",
      industry:
        "Precision manufacturing and semiconductors need large volumes of ultra-pure water, with high treatment energy.",
      municipal:
        "Infrastructure is efficient — leakage in Tokyo is around 3%, among the lowest anywhere — but ageing pipes are a growing renewal liability.",
    },
    airDrivers: [
      { id: "traffic", weight: 40 },
      { id: "industry", weight: 34 },
      { id: "shipping", weight: 26 },
    ],
  },
  IDN: {
    iso3: "IDN",
    name: "Indonesia",
    flag: "🇮🇩",
    continent: "Asia",
    lat: -6.2088,
    lon: 106.8456,
    station: "Jakarta urban reference",
    withdrawalKm3PerYear: 112,
    sectors: { agriculture: 82, industry: 7, municipal: 11 },
    baseline: {
      pm25: 30,
      no2: 24,
      windSpeedKmh: 10.0,
    },
    headlineCause:
      "Unregulated groundwater pumping is making Jakarta one of the fastest-sinking cities on Earth.",
    notes: {
      agriculture:
        "Paddy irrigation across Java dominates withdrawal on the island holding more than half the national population.",
      industry:
        "Palm oil, pulp and textile processing draw from catchments already degraded by land conversion.",
      municipal:
        "Piped coverage in Jakarta is low, so households and towers pump their own groundwater — and parts of North Jakarta have subsided several metres, below sea level.",
    },
    airDrivers: [
      { id: "wildfire", weight: 35 },
      { id: "dieselFleet", weight: 33 },
      { id: "coalPower", weight: 32 },
    ],
  },

  /* ------------------------------ North America ----------------------------- */
  USA: {
    iso3: "USA",
    name: "United States",
    flag: "🇺🇸",
    continent: "North America",
    lat: 34.0522,
    lon: -118.2437,
    station: "Los Angeles urban reference",
    withdrawalKm3PerYear: 444,
    sectors: { agriculture: 40, industry: 46, municipal: 14 },
    baseline: {
      pm25: 8,
      no2: 15,
      windSpeedKmh: 12.0,
    },
    headlineCause:
      "Two decades of drought in the Colorado basin and steady Ogallala aquifer depletion are shrinking the supply the West was built on.",
    notes: {
      agriculture:
        "Irrigation in California's Central Valley and the High Plains relies on aquifers — notably the Ogallala — that are being drawn down far faster than they recharge.",
      industry:
        "Thermoelectric cooling is the single largest withdrawal category, though most is returned to the source after one pass.",
      municipal:
        "Per-capita residential use is among the highest in the world, with outdoor landscape irrigation the largest discretionary slice.",
    },
    airDrivers: [
      { id: "traffic", weight: 41 },
      { id: "wildfire", weight: 32 },
      { id: "industry", weight: 27 },
    ],
  },
  CAN: {
    iso3: "CAN",
    name: "Canada",
    flag: "🇨🇦",
    continent: "North America",
    lat: 43.6532,
    lon: -79.3832,
    station: "Toronto urban reference",
    withdrawalKm3PerYear: 38.8,
    sectors: { agriculture: 10, industry: 80, municipal: 10 },
    baseline: {
      pm25: 7,
      no2: 13,
      windSpeedKmh: 14.0,
    },
    headlineCause:
      "Abundant supply paired with very high per-capita use, and intense local pressure in the dry Prairie provinces.",
    notes: {
      agriculture:
        "Irrigation is concentrated in southern Alberta and Saskatchewan, which depend on Rocky Mountain snowpack that is declining.",
      industry:
        "Hydropower, pulp and paper, and oil sands extraction account for the overwhelming majority of withdrawals.",
      municipal:
        "Residential use per person is roughly double the OECD average, partly because flat-rate unmetered billing is still common.",
    },
    airDrivers: [
      { id: "wildfire", weight: 44 },
      { id: "traffic", weight: 30 },
      { id: "industry", weight: 26 },
    ],
  },
  MEX: {
    iso3: "MEX",
    name: "Mexico",
    flag: "🇲🇽",
    continent: "North America",
    lat: 19.4326,
    lon: -99.1332,
    station: "Mexico City urban reference",
    withdrawalKm3PerYear: 86.6,
    sectors: { agriculture: 76, industry: 9, municipal: 15 },
    baseline: {
      pm25: 20,
      no2: 28,
      windSpeedKmh: 10.0,
    },
    headlineCause:
      "Mexico City is sinking as it drains the aquifer beneath it, while importing water uphill at enormous energy cost.",
    notes: {
      agriculture:
        "Irrigation districts in the arid north draw on aquifers that are formally classified as over-exploited.",
      industry:
        "Mining, brewing and maquiladora manufacturing compete directly with farms in the driest northern states.",
      municipal:
        "Around 40% of Mexico City's supply is lost to leaks in a network fractured by the very subsidence that groundwater pumping causes — a self-reinforcing loop.",
    },
    airDrivers: [
      { id: "traffic", weight: 43 },
      { id: "industry", weight: 30 },
      { id: "wasteBurning", weight: 27 },
    ],
  },

  /* --------------------------------- Oceania -------------------------------- */
  AUS: {
    iso3: "AUS",
    name: "Australia",
    flag: "🇦🇺",
    continent: "Oceania",
    lat: -33.8688,
    lon: 151.2093,
    station: "Sydney urban reference",
    withdrawalKm3PerYear: 16.1,
    sectors: { agriculture: 66, industry: 13, municipal: 21 },
    baseline: {
      pm25: 7,
      no2: 12,
      windSpeedKmh: 16.0,
    },
    headlineCause:
      "The Murray-Darling Basin is over-allocated: more water is licensed than the river reliably carries.",
    notes: {
      agriculture:
        "Cotton, rice and dairy irrigation in the Murray-Darling holds entitlements that exceed sustainable yield, so extraction cuts flow to downstream wetlands.",
      industry:
        "Mining — especially iron ore and coal — consumes large volumes in regions with almost no surface water.",
      municipal:
        "Post-Millennium-Drought cities built desalination plants as insurance; they are energy-intensive and often idle.",
    },
    airDrivers: [
      { id: "wildfire", weight: 42 },
      { id: "traffic", weight: 31 },
      { id: "mining", weight: 27 },
    ],
  },
  NZL: {
    iso3: "NZL",
    name: "New Zealand",
    flag: "🇳🇿",
    continent: "Oceania",
    lat: -36.8485,
    lon: 174.7633,
    station: "Auckland urban reference",
    withdrawalKm3PerYear: 4.8,
    sectors: { agriculture: 65, industry: 20, municipal: 15 },
    baseline: {
      pm25: 5,
      no2: 9,
      windSpeedKmh: 17.0,
    },
    headlineCause:
      "Dairy intensification has raised both irrigation demand and nitrate loading in lowland rivers and aquifers.",
    notes: {
      agriculture:
        "Pasture irrigation on the Canterbury Plains is the dominant use, drawing on aquifers where nitrate is now a drinking-water concern.",
      industry:
        "Dairy processing and meat works need large volumes for cleaning and cooling in rural catchments.",
      municipal:
        "Auckland's 2019–2020 drought exposed how narrow the margin is between reservoir supply and peak urban demand.",
    },
    airDrivers: [
      { id: "woodstoves", weight: 45 },
      { id: "traffic", weight: 33 },
      { id: "industry", weight: 22 },
    ],
  },
};

/* -------------------------------------------------------------------------- */
/* Global fallback for any other valid ISO-3 code                             */
/* -------------------------------------------------------------------------- */

/**
 * Used when a syntactically valid ISO-3 code is not in COUNTRY_DB. Figures are
 * world averages, so the simulation stays meaningful rather than empty.
 */
export const GLOBAL_DEFAULT: CountryRecord = {
  iso3: "---",
  name: "Global Average",
  flag: "🌍",
  continent: "Europe",
  lat: 0,
  lon: 0,
  station: "World average reference",
  withdrawalKm3PerYear: 20,
  sectors: { agriculture: 70, industry: 19, municipal: 11 },
  baseline: {
    pm25: 25,
    no2: 20,
    windSpeedKmh: 12.0,
  },
  headlineCause:
    "Globally, irrigation is the dominant draw on freshwater, and withdrawal is rising faster than renewable supply in most dry regions.",
  notes: {
    agriculture:
      "Irrigated agriculture accounts for roughly 70% of world freshwater withdrawals, most of it applied by flood or furrow methods.",
    industry:
      "Thermal power cooling is the largest industrial category worldwide.",
    municipal:
      "Urban distribution networks lose a global average near 30% of treated water to leakage before delivery.",
  },
  airDrivers: [
    { id: "traffic", weight: 38 },
    { id: "residentialSolidFuel", weight: 32 },
    { id: "coalPower", weight: 30 },
  ],
  numeric: null,
  withdrawalYear: null,
  pm25Year: null,
  population: null,
  provenance: {
    water: "unpublished",
    sectors: "worldAverage",
    pm25: "worldMedian",
    editorial: "generic",
  },
};

/* -------------------------------------------------------------------------- */
/* The whole world                                                            */
/* -------------------------------------------------------------------------- */

/**
 * Measurements for every country come from a generated table built at
 * development time from open sources, committed so the app needs no network
 * call to know the basics:
 *
 *  - Names, flags, capitals, coordinates and continents: Natural Earth
 *    (public domain).
 *  - Freshwater withdrawal and its sector split: World Bank, sourced from
 *    FAO AQUASTAT (indicators ER.H2O.FWTL.K3, FWAG/FWIN/FWDM.ZS).
 *  - PM2.5 annual mean exposure: World Bank (EN.ATM.PM25.MC.M3).
 *
 * Not every country publishes every figure. Rather than invent one, each
 * record carries `provenance` saying which numbers are published and which
 * fall back to a world value, and the interface says so where it matters.
 */
interface WorldRow {
  iso3: string;
  numeric: string;
  name: string;
  flag: string;
  continent: string;
  lat: number;
  lon: number;
  station: string;
  withdrawalKm3PerYear: number | null;
  withdrawalYear: number | null;
  sectors: SectorSplit | null;
  pm25: number | null;
  pm25Year: number | null;
  population: number | null;
}

/** FAO's global split of freshwater withdrawal by sector. */
export const WORLD_SECTORS: SectorSplit = {
  agriculture: 70,
  industry: 19,
  municipal: 11,
};

const median = (values: number[]): number => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
};

const curatedList = Object.values(CURATED_DB);
/**
 * Open data gives no national NO2 or wind baseline, so where a live read
 * fails these fall back to the median of the verified baselines above —
 * a stated stand-in rather than an invented national figure.
 */
const FALLBACK_NO2 = median(curatedList.map((c) => c.baseline.no2));
const FALLBACK_WIND = median(curatedList.map((c) => c.baseline.windSpeedKmh));

function genericHeadline(row: WorldRow, sectors: SectorSplit): string {
  if (row.withdrawalKm3PerYear == null) {
    return `${row.name} does not publish a national freshwater withdrawal figure. The air readings on this page are measured live.`;
  }
  const { agriculture: a, industry: i, municipal: m } = sectors;
  if (a >= 55) {
    return `Farming takes ${a}% of the fresh water ${row.name} withdraws — nearly all of it irrigation.`;
  }
  if (i >= 40) {
    return `Industry and power generation take ${i}% of ${row.name}'s freshwater withdrawals, mostly as cooling water.`;
  }
  if (m >= 45) {
    return `Homes, offices and public supply take ${m}% of ${row.name}'s freshwater withdrawals.`;
  }
  return `${row.name} splits its withdrawals ${a}% farming, ${i}% industry and ${m}% homes and cities.`;
}

function genericNotes(sectors: SectorSplit): Record<SectorKey, string> {
  return {
    agriculture: `Irrigation accounts for ${sectors.agriculture}% of withdrawals here. Worldwide, a large share of irrigation water never reaches a plant: it evaporates from open channels or drains below the roots.`,
    industry: `Factories, mines and power-station cooling account for ${sectors.industry}%. Cooling water for thermal power is the single largest industrial draw in most countries.`,
    municipal: `Homes, offices and public supply take ${sectors.municipal}%. Distribution networks commonly lose a substantial share of treated water to leaks before it reaches a tap.`,
  };
}

const CONTINENT_SET = new Set<string>([
  "Europe",
  "Africa",
  "South America",
  "Asia",
  "North America",
  "Oceania",
]);

function buildWorld(): Record<string, CountryRecord> {
  const out: Record<string, CountryRecord> = {};
  const rows = worldData as unknown as Record<string, WorldRow>;
  const pm25Values = Object.values(rows)
    .map((r) => r.pm25)
    .filter((v): v is number => v != null);
  const worldPm25 = median(pm25Values);

  for (const row of Object.values(rows)) {
    if (!CONTINENT_SET.has(row.continent)) continue;
    const curated = CURATED_DB[row.iso3];

    const sectors = row.sectors ?? curated?.sectors ?? WORLD_SECTORS;
    const pm25 = row.pm25 ?? curated?.baseline.pm25 ?? worldPm25;

    out[row.iso3] = {
      iso3: row.iso3,
      name: row.name,
      flag: row.flag,
      continent: row.continent as ContinentKey,
      // A curated record points at a specific station; keep that anchor.
      lat: curated?.lat ?? row.lat,
      lon: curated?.lon ?? row.lon,
      station: curated?.station ?? row.station,
      withdrawalKm3PerYear: row.withdrawalKm3PerYear ?? 0,
      sectors,
      baseline: {
        pm25,
        no2: curated?.baseline.no2 ?? FALLBACK_NO2,
        windSpeedKmh: curated?.baseline.windSpeedKmh ?? FALLBACK_WIND,
      },
      headlineCause: curated?.headlineCause ?? genericHeadline(row, sectors),
      notes: curated?.notes ?? genericNotes(sectors),
      // No open dataset gives a per-country emissions breakdown, so countries
      // without hand-researched drivers simply show their live readings.
      airDrivers: curated?.airDrivers ?? [],
      numeric: row.numeric,
      withdrawalYear: row.withdrawalYear,
      pm25Year: row.pm25Year,
      population: row.population,
      provenance: {
        water: row.withdrawalKm3PerYear == null ? "unpublished" : "published",
        sectors: row.sectors ? "published" : "worldAverage",
        pm25: row.pm25 != null ? "published" : "worldMedian",
        editorial: curated ? "curated" : "generic",
      },
    };
  }

  // A hand-researched country must never fall off the map. The generated
  // table is rebuilt from Natural Earth, and a boundary file that renames or
  // re-codes a feature would otherwise delete a curated country in silence —
  // which is how Australia once resolved to "Global Average".
  for (const [iso3, curated] of Object.entries(CURATED_DB)) {
    if (out[iso3]) continue;
    out[iso3] = {
      ...curated,
      // No generated row means no boundary id, so the page draws its island
      // procedurally instead of from a real outline.
      numeric: null,
      withdrawalYear: null,
      pm25Year: null,
      population: null,
      provenance: {
        water: curated.withdrawalKm3PerYear > 0 ? "published" : "unpublished",
        sectors: "published",
        pm25: "published",
        editorial: "curated",
      },
    };
  }
  return out;
}

/** The hand-researched countries, pre-rendered and shown as "researched". */
export const CURATED_ISO3: string[] = Object.keys(CURATED_DB);

/** Every country on Earth with a boundary, a continent and people in it. */
export const COUNTRY_DB: Record<string, CountryRecord> = buildWorld();

export const ALL_COUNTRIES: CountryRecord[] = Object.values(COUNTRY_DB).sort(
  (a, b) => a.name.localeCompare(b.name, "en"),
);

/** True when this country publishes a withdrawal figure. */
export function hasWaterData(country: CountryRecord): boolean {
  return country.provenance.water === "published";
}

export function resolveCountry(iso3: string): CountryRecord {
  const key = iso3.toUpperCase();
  return COUNTRY_DB[key] ?? { ...GLOBAL_DEFAULT, iso3: key };
}

export const CONTINENT_ORDER: ContinentKey[] = [
  "Europe",
  "Africa",
  "South America",
  "Asia",
  "North America",
  "Oceania",
];

export function countriesByContinent(): Record<ContinentKey, CountryRecord[]> {
  const out = {} as Record<ContinentKey, CountryRecord[]>;
  for (const continent of CONTINENT_ORDER) out[continent] = [];
  for (const record of ALL_COUNTRIES) out[record.continent].push(record);
  return out;
}
