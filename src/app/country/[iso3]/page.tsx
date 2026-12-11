import type { Metadata } from "next";
import { notFound } from "next/navigation";

import CountryLab from "@/components/CountryLab";
import { COUNTRY_DB, CURATED_ISO3 } from "@/lib/country-db";
import { getCountryShape } from "@/lib/country-shape";
import { fetchTelemetry } from "@/lib/telemetry";

/** Matches the API route's CDN edge cache window. */
export const revalidate = 300;

const ISO3 = /^[A-Z]{3}$/;

/**
 * Pre-render only the hand-researched countries. The other ~200 render on
 * demand and then sit in the edge cache — pre-building them all would mean
 * hundreds of live telemetry fetches on every deploy.
 */
export function generateStaticParams() {
  return CURATED_ISO3.map((iso3) => ({ iso3 }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ iso3: string }>;
}): Promise<Metadata> {
  const { iso3 } = await params;
  const key = iso3?.toUpperCase?.() ?? "";
  if (!ISO3.test(key)) return { title: "Unknown country — EcoGlobe Live" };

  const record = COUNTRY_DB[key];
  const name = record?.name ?? key;

  return {
    title: `${name} — Live Water & Air Lab | EcoGlobe Live`,
    description:
      record?.headlineCause ??
      `Live freshwater withdrawal and air quality telemetry for ${name}.`,
  };
}

export default async function CountryPage({
  params,
}: {
  params: Promise<{ iso3: string }>;
}) {
  const { iso3 } = await params;
  const key = iso3?.toUpperCase?.() ?? "";

  if (!ISO3.test(key)) notFound();

  const data = await fetchTelemetry(key);
  const shape = getCountryShape(key);

  return (
    <main>
      <CountryLab data={data} rings={shape?.rings ?? []} />
    </main>
  );
}
