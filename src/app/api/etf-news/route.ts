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
  if (process.env.SAMPLE_MODE === "true") {
    const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
    return NextResponse.json({
      ok: true,
      items: [
        { headline: `SAMPLE: Investors pile into ${symbol} as rate-cut hopes build`, source: "Sample Wire", datetime: ago(3), tags: ["Flows"], url: "https://example.com", summary: `SAMPLE preview: Money flowed into ${symbol} for a third straight week, according to fund-tracking data, as traders bet that lower interest rates next year would support prices. Analysts cautioned that the moves could reverse quickly if inflation data surprise.` },
        { headline: `SAMPLE: What a stronger dollar means for ${symbol}`, source: "Sample Daily", datetime: ago(20), tags: [], url: "https://example.com" },
      ],
    });
  }
  const key = process.env.FINNHUB_API_KEY?.trim() || undefined;
  const result = await buildEtfNews(symbol, key, new Recorder());
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
