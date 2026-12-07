import { NextResponse, type NextRequest } from "next/server";
import { cleanWatchlist, ingestStatus } from "@/lib/ingest/run";

export const dynamic = "force-dynamic";

/** "Loaded X of 567", FMP calls used today, and the "data as of" date for each watchlist ticker. */
export async function GET(req: NextRequest) {
  const result = await ingestStatus(cleanWatchlist(req.nextUrl.searchParams.get("watchlist")));
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
