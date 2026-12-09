import { NextResponse, type NextRequest } from "next/server";
import { chartHistory, CHART_SYMBOLS, sampleHistory } from "@/lib/sources/history";
import { Recorder } from "@/lib/sources/http";
import { savedHistory } from "@/lib/tickerBuild";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const symbol = req.nextUrl.searchParams.get("symbol") ?? "^GSPC";
  if (!CHART_SYMBOLS[symbol] && !/^[A-Z][A-Z0-9.\-]{0,9}$/.test(symbol)) return NextResponse.json({ error: "Unknown symbol" }, { status: 400 });
  // Tickers the loader has saved: use that history (no FMP call needed).
  if (!CHART_SYMBOLS[symbol]) {
    const saved = await savedHistory(symbol).catch(() => null);
    if (saved) {
      const asOf = saved.asOf ? new Date(`${saved.asOf}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "";
      return NextResponse.json(
        { symbol, points: saved.points, name: saved.name !== symbol ? `${saved.name} (${symbol})` : symbol, sample: saved.sample, source: saved.sample ? "Sample data" : `Saved daily closes${asOf ? ` · price as of ${asOf}` : ""}` },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
  }
  const key = process.env.FMP_API_KEY?.trim() || undefined;
  const sample = process.env.SAMPLE_MODE === "true" || !key;
  const history = sample ? sampleHistory(symbol) : await chartHistory(symbol, key, new Recorder());
  if (!history && CHART_SYMBOLS[symbol] && !sample) {
    // Index FMP won't supply: use the saved history of its ETF stand-in (e.g. SPY for the S&P 500).
    for (const standIn of CHART_SYMBOLS[symbol].chain.filter((s) => !s.startsWith("^"))) {
      const saved = await savedHistory(standIn).catch(() => null);
      if (saved && !saved.sample) {
        return NextResponse.json(
          { symbol, standIn, points: saved.points, name: CHART_SYMBOLS[symbol].name, sample: false, source: `Saved daily closes · ${standIn} stand-in` },
          { headers: { "Cache-Control": "no-store" } },
        );
      }
    }
  }
  if (!history) {
    const error = CHART_SYMBOLS[symbol]
      ? "Price history isn't available right now"
      : `No daily price history saved for ${symbol} yet. The morning load adds it using spare FMP calls, so it should appear within a day or two.`;
    return NextResponse.json({ error }, { status: 503 });
  }
  return NextResponse.json({ ...history, name: CHART_SYMBOLS[symbol]?.name ?? symbol, sample }, { headers: { "Cache-Control": "no-store" } });
}
