import { NextResponse, type NextRequest } from "next/server";
import { buildTickerDetail, SYMBOL_RE } from "@/lib/tickerBuild";

export const dynamic = "force-dynamic";

/** One stock or ETF: saved figures, key ratios explained, live price, earnings. */
export async function GET(req: NextRequest) {
  const symbol = (req.nextUrl.searchParams.get("symbol") ?? "").trim().toUpperCase();
  if (!SYMBOL_RE.test(symbol)) return NextResponse.json({ error: "Unknown symbol" }, { status: 400 });
  const detail = await buildTickerDetail(symbol);
  return NextResponse.json(detail, { headers: { "Cache-Control": "no-store" } });
}
