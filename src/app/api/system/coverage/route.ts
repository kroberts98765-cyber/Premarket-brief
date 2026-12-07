import { NextResponse } from "next/server";
import { runCoverage } from "@/lib/sources/coverage";
import { readKeys, saveCoverage } from "@/lib/system";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Runs about 30 small test requests; use the button on the Setup page, not on every refresh. */
export async function POST() {
  const report = await runCoverage(readKeys());
  const saveProblem = await saveCoverage(report);
  return NextResponse.json({ report, saveProblem }, { headers: { "Cache-Control": "no-store" } });
}
