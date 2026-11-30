import { NextResponse, type NextRequest } from "next/server";
import { buildEtfSection, cleanTickers } from "@/lib/etfBuild";
import { ETF_SETTINGS } from "@/config/etfs";
import { SETTINGS } from "@/config/settings";
import type { EtfSection } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const recent = new Map<string, { at: number; promise: Promise<EtfSection> }>();

function keys() {
  const clean = (v?: string) => (v && v.trim() ? v.trim() : undefined);
  return { finnhub: clean(process.env.FINNHUB_API_KEY), fmp: clean(process.env.FMP_API_KEY), fred: clean(process.env.FRED_API_KEY) };
}

export async function GET(req: NextRequest) {
  const mine = cleanTickers(req.nextUrl.searchParams.get("mine"), ETF_SETTINGS.myEtfsMax);
  const cacheKey = mine.join(",");
  const now = Date.now();
  const hit = recent.get(cacheKey);
  let promise: Promise<EtfSection>;
  if (hit && now - hit.at < SETTINGS.briefingReuseSeconds * 1000) {
    promise = hit.promise;
  } else {
    promise = buildEtfSection(keys(), mine);
    recent.set(cacheKey, { at: now, promise });
    promise.catch(() => recent.delete(cacheKey));
    for (const [k, v] of recent) if (now - v.at > 10 * 60_000) recent.delete(k);
  }
  try {
    return NextResponse.json(await promise, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Couldn't build the ETF section" }, { status: 500 });
  }
}
