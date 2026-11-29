import { NextResponse, type NextRequest } from "next/server";
import { buildBriefing, cleanWatchlist } from "@/lib/briefing";
import { SETTINGS } from "@/config/settings";
import type { Briefing } from "@/lib/types";

export const dynamic = "force-dynamic";
// Vercel's free plan stops functions after 10s by default; a cold refresh can take longer. 60s is the free maximum.
export const maxDuration = 60;

/**
 * Rapid repeat taps on Refresh reuse the briefing built in the last few seconds (per watchlist),
 * and two refreshes at the same moment share one build. Each provider's own responses are also
 * cached for minutes (see SETTINGS.cacheSeconds), which is what keeps us inside free limits.
 */
const recent = new Map<string, { at: number; promise: Promise<Briefing> }>();

export async function GET(req: NextRequest) {
  const watchlist = cleanWatchlist(req.nextUrl.searchParams.get("watchlist"));
  const key = watchlist.join(",");
  const now = Date.now();
  const hit = recent.get(key);
  let promise: Promise<Briefing>;
  if (hit && now - hit.at < SETTINGS.briefingReuseSeconds * 1000) {
    promise = hit.promise;
  } else {
    promise = buildBriefing(watchlist);
    recent.set(key, { at: now, promise });
    promise.catch(() => recent.delete(key));
    // Keep the map small.
    for (const [k, v] of recent) if (now - v.at > 10 * 60_000) recent.delete(k);
  }
  const briefing = await promise;
  return NextResponse.json(briefing, { headers: { "Cache-Control": "no-store" } });
}
