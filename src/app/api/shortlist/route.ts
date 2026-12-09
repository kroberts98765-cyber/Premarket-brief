import { NextResponse } from "next/server";
import { buildShortlist } from "@/lib/shortlistBuild";

export const dynamic = "force-dynamic";

/** 1–2 year shortlist by sector, built from the saved data and long-term scores. */
export async function GET() {
  const data = await buildShortlist();
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
