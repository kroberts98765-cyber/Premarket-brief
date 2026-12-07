import { NextResponse, type NextRequest } from "next/server";
import { cleanWatchlist, runBatch } from "@/lib/ingest/run";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Load the next batch of tickers. Called about once a minute by the Setup & status page. */
export async function POST(req: NextRequest) {
  const result = await runBatch(cleanWatchlist(req.nextUrl.searchParams.get("watchlist")));
  return NextResponse.json(result, { status: result.ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
