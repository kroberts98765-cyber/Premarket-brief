import { NextResponse } from "next/server";
import { macroHistory } from "@/lib/sources/macroHistory";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** A year of daily values for the Macro page's small charts. */
export async function GET() {
  return NextResponse.json({ series: await macroHistory() }, { headers: { "Cache-Control": "no-store" } });
}
