import { NextRequest, NextResponse } from "next/server";
import { getTranslatedCatalog } from "@/lib/catalog";
import { recordDailyVisit } from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: { type: string; id: string } }
) {
  const { type, id } = params;

  if (type !== "movie" && type !== "series") {
    return NextResponse.json({ metas: [] }, { status: 404 });
  }

  // Non-blocking KVKK-compliant anonymous daily visitor analytics
  recordDailyVisit(request);

  const cleanId = id.replace(/\.json$/, "").trim();
  const searchParams = request.nextUrl.searchParams;
  const rawSkip = parseInt(searchParams.get("skip") || "0", 10);
  const skip = isNaN(rawSkip) || rawSkip < 0 ? 0 : rawSkip;

  try {
    const result = await getTranslatedCatalog(
      type as "movie" | "series",
      cleanId,
      skip
    );

    return NextResponse.json(result, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET",
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600",
      },
    });
  } catch (err) {
    console.error(`[Catalog API] Error fetching ${type}/${cleanId}:`, err);
    return NextResponse.json({ metas: [] }, { status: 500 });
  }
}
