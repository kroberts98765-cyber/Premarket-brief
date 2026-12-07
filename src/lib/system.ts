/**
 * Setup & status: database health, current user/plan, universe sync and saved coverage reports.
 */
import { dbConfig, dbReason, getDb } from "./db/client";
import { getCurrentUser } from "./users";
import { buildUniverse, universeSummary, UNIVERSE_VERSION } from "./universe";
import { featuresFor } from "@/config/features";
import type { CoverageReport } from "./sources/coverage";

export function readKeys() {
  const clean = (v?: string) => (v && v.trim() ? v.trim() : undefined);
  return { finnhub: clean(process.env.FINNHUB_API_KEY), fmp: clean(process.env.FMP_API_KEY), fred: clean(process.env.FRED_API_KEY) };
}

export async function systemStatus() {
  const { configured } = dbConfig();
  const db = getDb();
  let connected = false;
  let tablesOk = false;
  let dbProblem: string | undefined = configured ? undefined : "not set up yet (add SUPABASE_URL and SUPABASE_SECRET_KEY in Vercel)";
  let universeInDb = 0;
  let lastCoverage: CoverageReport | null = null;

  if (db) {
    try {
      // A real (non-"head") request, so a wrong address or key shows up as an error instead of "connected".
      const { count, error } = await db.from("tickers").select("symbol", { count: "exact" }).limit(1);
      if (error) dbProblem = dbReason(error);
      else if (count === null) dbProblem = "the database replied oddly (check SUPABASE_URL and SUPABASE_SECRET_KEY)";
      else {
        connected = true;
        tablesOk = true;
        universeInDb = count ?? 0;
        const { data } = await db.from("coverage_reports").select("results").order("created_at", { ascending: false }).limit(1).maybeSingle();
        lastCoverage = (data?.results as CoverageReport) ?? null;
      }
    } catch (err) {
      dbProblem = dbReason(err);
    }
  }

  const { user, problem: userProblem } = await getCurrentUser();
  const keys = readKeys();
  return {
    database: { configured, connected, tablesOk, problem: dbProblem },
    user: { name: user.name, plan: user.plan, source: user.source, problem: userProblem, features: featuresFor(user.plan) },
    keys: { finnhub: !!keys.finnhub, fmp: !!keys.fmp, fred: !!keys.fred },
    universe: { version: UNIVERSE_VERSION, bundled: universeSummary(), inDatabase: universeInDb },
    lastCoverage,
  };
}

/** Copy the bundled universe into the tickers table (insert new, update changed, deactivate removed). */
export async function syncUniverse(): Promise<{ ok: boolean; upserted?: number; deactivated?: number; problem?: string }> {
  const db = getDb();
  if (!db) return { ok: false, problem: "database not set up yet" };
  const items = buildUniverse();
  const rows = items.map((i) => ({
    symbol: i.symbol,
    name: i.name,
    country: i.country,
    kind: i.kind,
    sector: i.sector ?? null,
    asset_class: i.assetClass ?? null,
    index_name: i.indexName,
    priority: i.priority,
    active: true,
    updated_at: new Date().toISOString(),
  }));
  try {
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await db.from("tickers").upsert(rows.slice(i, i + 500), { onConflict: "symbol" });
      if (error) return { ok: false, problem: dbReason(error) };
    }
    const keep = new Set(items.map((i) => i.symbol));
    const { data: existing, error } = await db.from("tickers").select("symbol").eq("active", true);
    if (error) return { ok: false, problem: dbReason(error) };
    const removed = (existing ?? []).map((r) => String(r.symbol)).filter((s) => !keep.has(s));
    if (removed.length) {
      const { error: e2 } = await db.from("tickers").update({ active: false }).in("symbol", removed);
      if (e2) return { ok: false, problem: dbReason(e2) };
    }
    return { ok: true, upserted: rows.length, deactivated: removed.length };
  } catch (err) {
    return { ok: false, problem: dbReason(err) };
  }
}

export async function saveCoverage(report: CoverageReport): Promise<string | undefined> {
  const db = getDb();
  if (!db) return "not saved (database not set up yet)";
  try {
    const { error } = await db.from("coverage_reports").insert({ results: report });
    return error ? `not saved (${dbReason(error)})` : undefined;
  } catch (err) {
    return `not saved (${dbReason(err)})`;
  }
}
