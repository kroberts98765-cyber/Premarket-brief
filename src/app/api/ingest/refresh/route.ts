import { NextResponse } from "next/server";
import { requestRefresh } from "@/lib/ingest/run";

export const dynamic = "force-dynamic";

/** Refresh: mark every ticker as out of date so the loader fetches it again. */
export async function POST() {
  const result = await requestRefresh();
  return NextResponse.json(result, { status: result.ok ? 200 : 503 });
}
