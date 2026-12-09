import { NextResponse, type NextRequest } from "next/server";
import { loadLists, saveLists } from "@/lib/lists";

export const dynamic = "force-dynamic";

/** Your saved watchlist (stocks and ETFs) and view settings (the same on every device). */
export async function GET() {
  return NextResponse.json(await loadLists(), { headers: { "Cache-Control": "no-store" } });
}

/** Save the watchlist and/or My ETFs: body { watchlist?: string[], myEtfs?: string[], prefs?: { view, noise } }. */
export async function PUT(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, stored: false, problem: "bad request" }, { status: 400 });
  }
  return NextResponse.json(await saveLists({ watchlist: body.watchlist, myEtfs: body.myEtfs, prefs: body.prefs }), { headers: { "Cache-Control": "no-store" } });
}
