import { NextRequest, NextResponse } from "next/server";
import { pingSupabase } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { status: "unauthorized", error: "Invalid cron authorization" },
        {
          status: 401,
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate",
            "Content-Type": "application/json; charset=utf-8",
          },
        }
      );
    }
  }

  const startTime = Date.now();
  const dbResult = await pingSupabase();
  const isHealthy = dbResult.ok;

  return NextResponse.json(
    {
      status: isHealthy ? "ok" : "error",
      service: "turkify",
      version: "1.3.2",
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
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "Content-Type": "application/json; charset=utf-8",
      },
    }
  );
}
