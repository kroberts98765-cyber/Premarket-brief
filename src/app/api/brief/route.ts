import { NextResponse, type NextRequest } from "next/server";
import { buildBriefing, cleanWatchlist } from "@/lib/briefing";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const watchlist = cleanWatchlist(req.nextUrl.searchParams.get("watchlist"));
  const briefing = await buildBriefing(watchlist);
  return NextResponse.json(briefing, { headers: { "Cache-Control": "no-store" } });
}
