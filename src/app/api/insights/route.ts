import { NextResponse } from "next/server";
import { insightsFrom, loadStore } from "@/lib/store/load";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Breadth, biggest movers and sector figures, worked out from the saved market data (no provider calls). */
export async function GET() {
  return NextResponse.json(insightsFrom(await loadStore()), { headers: { "Cache-Control": "no-store" } });
}
