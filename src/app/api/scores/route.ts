import { NextResponse } from "next/server";
import { buildScores, compactScores } from "@/lib/scoresBuild";

export const dynamic = "force-dynamic";

/** Long-term scores for every stock, in a compact form (used by Today's names list). */
export async function GET() {
  const scores = await buildScores().catch(() => new Map());
  return NextResponse.json(compactScores(scores), { headers: { "Cache-Control": "no-store" } });
}
