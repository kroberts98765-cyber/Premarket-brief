import { NextResponse, type NextRequest } from "next/server";
import { ETF_GROUPS } from "@/config/etfs";
import { buildEtfNews } from "@/lib/etfNews";
import { Recorder } from "@/lib/sources/http";

export const dynamic = "force-dynamic";

const KNOWN = new Set(ETF_GROUPS.flatMap((g) => g.items.map((d) => d.symbol)));

export async function GET(req: NextRequest) {
  const symbol = (req.nextUrl.searchParams.get("symbol") ?? "").trim().toUpperCase();
  // Only our own index list, or a plain US ticker (for "My ETFs").
  if (!KNOWN.has(symbol) && !/^[A-Z][A-Z0-9.\-]{0,9}$/.test(symbol)) {
    return NextResponse.json({ error: "Unknown symbol" }, { status: 400 });
  }
  const key = process.env.FINNHUB_API_KEY?.trim() || undefined;
  const result = await buildEtfNews(symbol, key, new Recorder());
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
