import { NextRequest } from "next/server";
import { handleMetaRequest } from "@/lib/meta-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: { configuration: string; type: string; id: string } }
) {
  return handleMetaRequest(request, params.type, params.id, params.configuration);
}
