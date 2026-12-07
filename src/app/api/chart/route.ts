import { NextResponse, type NextRequest } from "next/server";
import { chartHistory, CHART_SYMBOLS, sampleHistory } from "@/lib/sources/history";
import { Recorder } from "@/lib/sources/http";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const symbol = req.nextUrl.searchParams.get("symbol") ?? "^GSPC";
  if (!CHART_SYMBOLS[symbol] && !/^[A-Z][A-Z0-9.\-]{0,9}$/.test(symbol)) return NextResponse.json({ error: "Unknown symbol" }, { status: 400 });
  const key = process.env.FMP_API_KEY?.trim() || undefined;
  const sample = process.env.SAMPLE_MODE === "true" || !key;
  const history = sample ? sampleHistory(symbol) : await chartHistory(symbol, key, new Recorder());
  if (!history) return NextResponse.json({ error: "Price history isn't available right now" }, { status: 503 });
  return NextResponse.json({ ...history, name: CHART_SYMBOLS[symbol]?.name ?? symbol, sample }, { headers: { "Cache-Control": "no-store" } });
}
