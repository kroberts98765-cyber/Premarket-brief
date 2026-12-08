import { NextResponse } from "next/server";
import { searchList } from "@/lib/tickerBuild";

/** The list behind "Find a ticker" (symbol, name, stock/ETF, sector). */
export async function GET() {
  return NextResponse.json(searchList(), { headers: { "Cache-Control": "private, max-age=86400" } });
}
