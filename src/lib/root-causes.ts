/**
 * EcoGlobe Live — deterministic root-cause rules.
 *
 * No LLM calls. Every card is composed from the country's published baseline
 * figures plus a country-specific note, so the same input always produces the
 * same explanation.
 */

import {
  type AirDriverId,
  type CauseCard,
  type CountryRecord,
  type SectorKey,
  litersPerSec,
} from "./country-db";

const nf0 = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });

export const SECTOR_LABELS: Record<SectorKey, string> = {
  agriculture: "Agriculture & Irrigation",
  industry: "Industry & Energy",
  municipal: "Municipal & Households",
};

export const SECTOR_ORDER: SectorKey[] = [
  "agriculture",
  "industry",
  "municipal",
];

/* -------------------------------------------------------------------------- */
/* Water: one card per withdrawal sector                                      */
/* -------------------------------------------------------------------------- */

const SECTOR_WHY: Record<SectorKey, string[]> = {
  agriculture: [
    "Flood and furrow irrigation lose much of what is applied to evaporation and deep percolation before roots take it up.",
    "Where abstraction is unmetered or energy for pumping is subsidised, there is no price signal to conserve, so drawdown outpaces recharge.",
  ],
  industry: [
    "Once-through cooling for thermal generation withdraws very large volumes and returns the water warmer, which lowers dissolved oxygen downstream.",
    "Processing, washing and mineral extraction consume water outright and often degrade the quality of what returns.",
  ],
  municipal: [
    "Distribution leakage means a substantial share of treated water never reaches a customer — it is abstracted, treated and pumped, then lost.",
    "Peak summer demand for gardens, pools and cooling arrives precisely when river and reservoir levels are at their lowest.",
  ],
};

const SECTOR_FIX: Record<SectorKey, string[]> = {
  agriculture: [
    "Convert high-value crops to drip or subsurface irrigation — typically 30–60% less withdrawal for equal or better yield.",
    "Meter and license abstraction, then publish basin-level water budgets so limits are measurable and enforceable.",
    "Shift crop mix and planting calendars away from water-hungry varieties in the driest sub-basins.",
    "Line or pipe open conveyance canals to stop seepage losses in transit.",
  ],
  industry: [
    "Retrofit once-through cooling to closed-loop, hybrid or dry (air-cooled) systems, cutting withdrawal by an order of magnitude.",
    "Add on-site treatment and recirculation so process water is reused several times before discharge.",
    "Displace thermal generation with solar PV and wind, which need effectively no cooling water.",
    "Set and publish discharge temperature and quality limits tied to the receiving river's low-flow condition.",
  ],
  municipal: [
    "Run active leak detection with district metering and pressure management — the fastest available saving in most networks.",
    "Replace the worst-performing mains on a rolling renewal programme rather than repair-on-failure.",
    "Meter and tariff supply with a protected low-cost essential-use block, so conservation pays without harming low-income households.",
    "Recycle greywater and harvested rainwater for non-potable uses such as irrigation, toilets and cooling.",
  ],
};

export function waterCause(
  country: CountryRecord,
  sector: SectorKey,
): CauseCard {
  const share = country.sectors[sector];
  const total = litersPerSec(country);
  const sectorLps = (total * share) / 100;

  return {
    id: `water-${sector}`,
    title: SECTOR_LABELS[sector],
    share,
    why: [
      `${SECTOR_LABELS[sector]} accounts for ${share}% of ${country.name}'s ${nf1.format(
        country.withdrawalKm3PerYear,
      )} km³/year of freshwater withdrawals — about ${nf0.format(sectorLps)} litres every second.`,
      country.notes[sector],
      ...SECTOR_WHY[sector],
    ],
    fix: SECTOR_FIX[sector],
  };
}

export function waterCauses(country: CountryRecord): CauseCard[] {
  return SECTOR_ORDER.map((sector) => waterCause(country, sector));
}

/* -------------------------------------------------------------------------- */
/* Air: one card per emission driver                                          */
/* -------------------------------------------------------------------------- */

interface AirDriverSpec {
  label: string;
  /** Dominant pollutant signature, used to tint particles on the canvas. */
  signature: "pm25" | "no2" | "mixed";
  why: string[];
  fix: string[];
}

export const AIR_DRIVERS: Record<AirDriverId, AirDriverSpec> = {
  traffic: {
    label: "Road Traffic",
    signature: "no2",
    why: [
      "Petrol and diesel combustion emits NO₂ directly at street level, inside the air people actually breathe.",
      "Brake, tyre and road-surface wear emit PM2.5 regardless of how the vehicle is powered.",
      "Stop-start congestion raises emissions per kilometre well above the figures measured in official test cycles.",
    ],
    fix: [
      "Introduce low-emission zones that charge or exclude the oldest, highest-emitting vehicles.",
      "Reallocate road space to buses, protected cycle lanes and walking so trips shift mode rather than just slow down.",
      "Electrify buses, taxis and delivery fleets first — they cover the most urban kilometres per vehicle.",
      "Smooth traffic flow and cut speeds on congested corridors to reduce acceleration spikes.",
    ],
  },
  dieselFleet: {
    label: "Ageing Diesel Fleet & Generators",
    signature: "mixed",
    why: [
      "Imported second-hand vehicles often arrive with particulate filters removed or already failed.",
      "High-sulphur fuel both raises direct PM2.5 and poisons the catalysts that would otherwise control it.",
      "Unreliable grid power pushes homes and businesses onto diesel generators sited in dense neighbourhoods, at ground level.",
    ],
    fix: [
      "Tighten imported-vehicle age and emissions standards at the border.",
      "Mandate low-sulphur fuel, the precondition for any modern after-treatment to work at all.",
      "Fund periodic roadworthiness and emissions testing with real enforcement.",
      "Replace generator dependence with grid reliability investment plus rooftop solar and storage.",
    ],
  },
  coalPower: {
    label: "Coal-Fired Power",
    signature: "pm25",
    why: [
      "Coal combustion emits primary PM2.5 along with SO₂ and NOₓ, which form additional secondary particles downwind.",
      "Tall stacks disperse pollution across hundreds of kilometres, so the health burden lands far from the plant.",
      "Older units frequently lack functioning flue-gas desulphurisation or particulate control.",
    ],
    fix: [
      "Retire the oldest and least efficient units first and replace them with wind, solar and storage.",
      "Require and continuously monitor flue-gas desulphurisation and fabric-filter or ESP particulate control on any unit still running.",
      "Publish live stack monitoring data so compliance is externally verifiable.",
      "Fund transition support for coal-dependent workers and regions so closure is politically durable.",
    ],
  },
  gasPower: {
    label: "Gas Generation & Heating",
    signature: "no2",
    why: [
      "Gas combustion emits relatively little PM2.5 but substantial NOₓ, which becomes NO₂ in the street canyon.",
      "Domestic gas boilers emit at rooftop height across entire residential areas, close to where people are.",
      "Cold snaps raise heating demand and emissions exactly when calm, stable weather traps the result.",
    ],
    fix: [
      "Replace gas boilers with heat pumps and connect dense areas to low-carbon heat networks.",
      "Insulate and draught-proof the existing building stock to cut the heat demand first.",
      "Require low-NOₓ burners wherever combustion equipment is retained.",
      "Build out wind, solar and storage so gas peaking plants run fewer hours a year.",
    ],
  },
  industry: {
    label: "Industrial Processes",
    signature: "mixed",
    why: [
      "Cement, steel, chemicals and refining emit both primary PM2.5 and the NOₓ and SO₂ precursors of secondary particles.",
      "Fugitive dust from stockpiles, conveyors and haul roads often escapes stack monitoring entirely.",
      "Plants built before current standards are frequently grandfathered into weaker limits.",
    ],
    fix: [
      "Require best-available-technique abatement — bag filters, scrubbers, selective catalytic reduction — at permit renewal.",
      "Enclose and damp down material handling to control fugitive dust.",
      "Electrify process heat where feasible and switch the remainder to hydrogen or biomethane.",
      "Publish facility-level emissions inventories so neighbouring communities can see their own exposure.",
    ],
  },
  residentialSolidFuel: {
    label: "Household Solid-Fuel Cooking",
    signature: "pm25",
    why: [
      "Burning wood, charcoal, dung or crop residue indoors produces extremely high PM2.5 concentrations in the home.",
      "Exposure falls hardest on women and young children, who spend the most hours near the hearth.",
      "Aggregated across millions of households, it becomes a dominant share of the ambient urban load, not just an indoor problem.",
    ],
    fix: [
      "Subsidise LPG, electric induction and ethanol stoves, and keep the fuel itself affordable — stove programmes fail when running costs are not addressed.",
      "Extend reliable electricity access so electric cooking is genuinely usable.",
      "Where solid fuel persists, deploy properly engineered flues and improved combustion stoves.",
      "Pair rollouts with community demonstration, since adoption depends on cooking practice, not hardware alone.",
    ],
  },
  woodstoves: {
    label: "Domestic Wood Burning",
    signature: "pm25",
    why: [
      "Discretionary wood stoves and open fires in cities emit more PM2.5 than all road traffic in several European countries.",
      "Wet or treated wood burned in an inefficient appliance multiplies emissions many times over.",
      "Burning peaks on cold, still winter evenings, when a shallow inversion keeps the smoke at street level.",
    ],
    fix: [
      "Restrict new solid-fuel installations in dense urban areas and require certified low-emission appliances.",
      "Regulate retail fuel quality — ban wet and treated wood — and enforce moisture standards.",
      "Run public campaigns on the health cost, which is widely underestimated for a 'natural' fuel.",
      "Offer scrappage incentives to switch to heat pumps or heat-network connections.",
    ],
  },
  cropBurning: {
    label: "Agricultural Residue Burning",
    signature: "pm25",
    why: [
      "Clearing stubble by fire is the cheapest way to prepare a field in a short window between harvest and sowing.",
      "It produces intense seasonal PM2.5 peaks that can dominate a whole region's air quality for weeks.",
      "Smoke travels hundreds of kilometres, so the city breathing it usually has no jurisdiction over the fields.",
    ],
    fix: [
      "Subsidise happy-seeder and mulching equipment so direct sowing into residue becomes the cheaper option.",
      "Build straw collection markets — biomass energy, board, fodder — that give residue positive value.",
      "Stagger harvest and sowing windows through crop variety choice to remove the time pressure driving the burn.",
      "Use satellite fire detection for targeted enforcement combined with payments for compliance.",
    ],
  },
  wasteBurning: {
    label: "Open Waste Burning",
    signature: "pm25",
    why: [
      "Uncollected municipal waste is routinely burned in the open, releasing PM2.5 along with dioxins and heavy metals.",
      "Burning plastics and electronics emits highly toxic products of incomplete combustion.",
      "Landfill and dumpsite fires can smoulder for weeks, affecting the densely populated settlements beside them.",
    ],
    fix: [
      "Extend formal waste collection to unserved neighbourhoods — the single most effective intervention.",
      "Support segregation and recycling, including the informal waste-picker economy that already does much of it.",
      "Cap, compact and manage dumpsites with gas capture to prevent self-ignition.",
      "Enforce open-burning bans only once an actual collection alternative exists.",
    ],
  },
  brickKilns: {
    label: "Brick Kilns",
    signature: "pm25",
    why: [
      "Traditional fixed-chimney and clamp kilns burn coal and biomass very inefficiently at low stack heights.",
      "Kilns cluster in peri-urban belts upwind of the cities whose construction they supply.",
      "Operation is seasonal and informal, which makes it hard to monitor or regulate.",
    ],
    fix: [
      "Convert to zigzag firing or vertical-shaft kilns, cutting both fuel use and PM2.5 by roughly a third.",
      "Enforce minimum stack heights and coal quality standards.",
      "Promote alternatives — fly-ash bricks, compressed stabilised earth blocks — through public procurement.",
      "License and map kiln clusters so the sector becomes visible to enforcement.",
    ],
  },
  mining: {
    label: "Mining & Mineral Dust",
    signature: "pm25",
    why: [
      "Blasting, crushing and haulage generate large volumes of fugitive dust, much of it in the respirable fraction.",
      "Exposed tailings dams and waste dumps re-suspend dust whenever the wind rises.",
      "Mine-adjacent communities are often the most exposed and least consulted.",
    ],
    fix: [
      "Suppress dust actively: water sprays, surfactants, sealed haul roads, enclosed crushing and conveying.",
      "Progressively rehabilitate and vegetate tailings surfaces instead of leaving them bare.",
      "Electrify haulage fleets to cut diesel PM at the same time as the dust.",
      "Install community-sited monitors with public dashboards so the burden is documented.",
    ],
  },
  wildfire: {
    label: "Wildfire & Land-Clearing Smoke",
    signature: "pm25",
    why: [
      "Landscape fire produces enormous PM2.5 loads that can raise a city's concentration tenfold within hours.",
      "Hotter, drier fire weather driven by climate change is lengthening the season and intensifying peaks.",
      "Deliberate land clearing for agriculture adds an ignition source that is economic, not accidental.",
      "Peat and organic-soil fires smoulder for months and are very hard to extinguish.",
    ],
    fix: [
      "Fund prescribed burning and mechanical fuel reduction, including Indigenous fire-management practice where applicable.",
      "Enforce deforestation and land-clearing moratoria with satellite verification tied to market access.",
      "Rewet drained peatlands, which removes the fuel rather than fighting the fire.",
      "Set up public smoke forecasting plus clean-air shelters and filtration for vulnerable residents.",
    ],
  },
  shipping: {
    label: "Port & Shipping Emissions",
    signature: "no2",
    why: [
      "Ships burning residual fuel oil emit high NOₓ and SO₂ loads close to dense coastal cities.",
      "Vessels at berth run auxiliary engines continuously for power unless shore connection is available.",
      "Port drayage trucks and cargo handling concentrate diesel exhaust in adjacent neighbourhoods.",
    ],
    fix: [
      "Install shore-side electrical power so ships can shut engines down at berth.",
      "Enforce emission control area fuel-sulphur limits with real inspection capacity.",
      "Require or incentivise shore-power-capable and dual-fuel vessels through differentiated port dues.",
      "Electrify yard equipment and drayage fleets serving the terminal.",
    ],
  },
  desertDust: {
    label: "Desert & Wind-Blown Dust",
    signature: "pm25",
    why: [
      "Natural dust transport raises baseline PM levels well above what local emission control alone can reach.",
      "Land degradation, overgrazing and dried lakebeds create new, highly erodible dust sources.",
      "Dust episodes compound local combustion pollution rather than replacing it, pushing totals past health thresholds.",
    ],
    fix: [
      "Stabilise erodible surfaces through revegetation, windbreaks and managed grazing.",
      "Restore dried lakebeds and wetlands, which are disproportionately strong dust sources.",
      "Operate dust forecasting and public alerts so exposure can be avoided on peak days.",
      "Prioritise cutting controllable combustion sources, since the natural baseline leaves less headroom.",
    ],
  },
};

export function airCause(
  country: CountryRecord,
  id: AirDriverId,
  weight: number,
): CauseCard {
  const spec = AIR_DRIVERS[id];
  return {
    id: `air-${id}`,
    title: spec.label,
    share: weight,
    why: [
      `Estimated ${weight}% of ${country.name}'s local combustion-related particulate and NOₓ load.`,
      ...spec.why,
    ],
    fix: spec.fix,
  };
}

export function airCauses(country: CountryRecord): CauseCard[] {
  return country.airDrivers.map((d) => airCause(country, d.id, d.weight));
}

export function driverSignature(id: AirDriverId): "pm25" | "no2" | "mixed" {
  return AIR_DRIVERS[id].signature;
}

/* -------------------------------------------------------------------------- */
/* Air quality banding (UK DAQI-informed, simplified)                         */
/* -------------------------------------------------------------------------- */

export interface Band {
  label: string;
  color: string;
  advice: string;
}

/**
 * Bands are named for the *air*, not the pollution level, so that "Good"
 * always reads as good news. Thresholds follow UK DAQI-informed PM2.5 bands.
 */
export function pm25Band(pm25: number): Band {
  if (pm25 <= 12)
    return {
      label: "Good",
      color: "#10B981",
      advice: "Safe for everyone. Within World Health Organization targets.",
    };
  if (pm25 <= 35)
    return {
      label: "Fair",
      color: "#F59E0B",
      advice:
        "Fine for most people. If you have asthma, or a heart or lung condition, take it easy on hard outdoor exercise.",
    };
  if (pm25 <= 53)
    return {
      label: "Poor",
      color: "#F97316",
      advice:
        "Cut back on outdoor exercise, especially if it makes you cough or feel short of breath. Children and older people should stay in where they can.",
    };
  return {
    label: "Very poor",
    color: "#EF4444",
    advice:
      "Avoid outdoor exercise. Keep windows shut and use an air filter indoors if you have one.",
  };
}

/** Below this wind speed, pollutants accumulate under a shallow inversion. */
export const INVERSION_WIND_THRESHOLD_KMH = 13;

export function isInversion(windSpeedKmh: number): boolean {
  return windSpeedKmh < INVERSION_WIND_THRESHOLD_KMH;
}
