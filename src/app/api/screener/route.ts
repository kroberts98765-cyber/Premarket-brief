import { NextResponse } from "next/server";
import { buildScreener } from "@/lib/screenerBuild";

export const dynamic = "force-dynamic";

/** Every saved ticker with its returns and key figures, for the Screener page. */
export async function GET() {
  const data = await buildScreener();
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
