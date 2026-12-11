import { NextResponse } from "next/server";
import { z } from "zod";

import {
  REGION_REVALIDATE_SECONDS,
  fetchRegionTelemetry,
} from "@/lib/region-telemetry";

/** CDN edge cache window. Stateless: no database, no session, no cookies. */
export const revalidate = 300;

const Iso3Schema = z.string().regex(/^[A-Z]{3}$/);

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ iso3: string }> },
) {
  const { iso3: raw } = await params;
  const parsed = Iso3Schema.safeParse(raw?.toUpperCase?.() ?? raw);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid ISO-3 country code.",
        detail: "Expected exactly three letters, e.g. GBR, NGA, IND.",
        received: typeof raw === "string" ? raw.slice(0, 16) : null,
      },
      { status: 400 },
    );
  }

  const payload = await fetchRegionTelemetry(parsed.data);

  return NextResponse.json(payload, {
    status: 200,
    headers: {
      "Cache-Control": `public, s-maxage=${REGION_REVALIDATE_SECONDS}, stale-while-revalidate=600`,
    },
  });
}
