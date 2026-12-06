import { NextRequest, NextResponse } from "next/server";
import { getTranslatedMetadata } from "./meta-processor";
import { parseConfig } from "./config-helper";
import { recordDailyVisit } from "./analytics";

const BASE_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET",
  "Content-Type": "application/json; charset=utf-8",
};

/**
 * Shared handler for /meta and /[configuration]/meta routes.
 * Caches invalid/non-IMDb IDs and transient misses at Edge CDN to prevent Lambda stampedes.
 */
export async function handleMetaRequest(
  request: NextRequest,
  type: string,
  id: string,
  configuration?: string
): Promise<NextResponse> {
  if (type !== "movie" && type !== "series") {
    return NextResponse.json(
      { meta: null },
      {
        status: 404,
        headers: {
          ...BASE_HEADERS,
          "Cache-Control": "public, max-age=86400, s-maxage=86400",
        },
      }
    );
  }

  const rawClean = id.replace(/\.json$/, "").trim();
  const baseImdbId = rawClean.split(":")[0];

  // Cache non-IMDb IDs (e.g. ctmdb.*, tmdb:*, numeric IDs) on Edge CDN for 24h
  if (!/^tt\d{5,10}$/.test(baseImdbId)) {
    return NextResponse.json(
      { meta: null },
      {
        status: 200,
        headers: {
          ...BASE_HEADERS,
          "Cache-Control": "public, max-age=86400, s-maxage=86400",
        },
      }
    );
  }

  const config = configuration ? parseConfig(configuration) : {};

  // Non-blocking KVKK-compliant anonymous daily visitor analytics
  recordDailyVisit(request);

  try {
    const result = await getTranslatedMetadata(
      type as "movie" | "series",
      rawClean,
      config
    );

    // Short 5-min CDN cache on empty lookups so duplicate client bursts don't bypass Edge CDN
    if (!result || !result.meta) {
      return NextResponse.json(
        { meta: null },
        {
          status: 200,
          headers: {
            ...BASE_HEADERS,
            "Cache-Control": "public, max-age=60, s-maxage=300",
          },
        }
      );
    }

    // Differentiated edge CDN caching:
    // Movies (static): 24h client, 7 days CDN edge (604800s), 24h stale-while-revalidate
    // Series (ongoing weekly episodes): 1h client, 12 hours CDN edge (43200s), 1h stale-while-revalidate
    const cacheControlHeader =
      type === "series"
        ? "public, max-age=3600, s-maxage=43200, stale-while-revalidate=3600"
        : "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400";

    return NextResponse.json(result, {
      headers: {
        ...BASE_HEADERS,
        "Cache-Control": cacheControlHeader,
      },
    });
  } catch (err) {
    console.error(`[API /meta] Error processing ${type}/${rawClean}:`, err);
    return NextResponse.json(
      { meta: null },
      {
        status: 500,
        headers: {
          ...BASE_HEADERS,
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  }
}
