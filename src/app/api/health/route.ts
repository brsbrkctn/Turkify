import { NextResponse } from "next/server";
import { pingSupabase } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const startTime = Date.now();
  const dbResult = await pingSupabase();
  const isHealthy = dbResult.ok;

  return NextResponse.json(
    {
      status: isHealthy ? "ok" : "error",
      service: "turkify",
      version: "1.3.1",
      timestamp: new Date().toISOString(),
      database: {
        active: dbResult.ok,
        latencyMs: dbResult.latencyMs,
        ...(dbResult.error ? { error: dbResult.error } : {}),
      },
      durationMs: Date.now() - startTime,
    },
    {
      status: isHealthy ? 200 : 503,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": isHealthy
          ? "public, max-age=30, s-maxage=60, stale-while-revalidate=30"
          : "no-store, no-cache, must-revalidate",
        "Content-Type": "application/json; charset=utf-8",
      },
    }
  );
}
