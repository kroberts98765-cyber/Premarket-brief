import { NextResponse } from "next/server";
import { buildWhy } from "@/lib/whyBuild";

export const dynamic = "force-dynamic";

/** Today's biggest movers with the likely reason for each move. */
export async function GET() {
  const data = await buildWhy();
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
