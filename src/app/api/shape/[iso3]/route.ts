import { NextResponse } from "next/server";
import { z } from "zod";

import { getCountryShape } from "@/lib/country-shape";

/**
 * A country's outline, fetched on demand.
 *
 * With every country in the world on the landing page, shipping all of their
 * outlines in the initial payload would be megabytes. The browser asks for
 * one at a time instead, and the result is immutable, so it caches hard.
 */
export const revalidate = 86400;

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

  const shape = getCountryShape(parsed.data);

  return NextResponse.json(
    {
      iso3: parsed.data,
      rings: shape?.rings ?? [],
      aspect: shape?.aspect ?? 1,
      attribution: "Natural Earth 1:50m admin-0 boundaries (public domain).",
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
      },
    },
  );
}
