import { NextResponse } from "next/server";
import { buildBriefing } from "@/lib/briefing";

export const dynamic = "force-dynamic";

export async function GET() {
  const briefing = await buildBriefing();
  return NextResponse.json(briefing, { headers: { "Cache-Control": "no-store" } });
}
