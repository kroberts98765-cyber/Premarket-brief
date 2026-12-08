/**
 * Reads what the Stage 2 loader saved in Supabase and turns it into figures for the pages.
 * SERVER SIDE ONLY. Kept in memory for 10 minutes so pages don't re-download it on every visit.
 * In sample mode (or with no database) it makes up clearly-labelled sample figures instead.
 */
import { getDb } from "@/lib/db/client";
import { buildUniverse } from "@/lib/universe";
import { breadthOf, computeStats, moversOf, sectorsOf, typicalAsOf, type Breadth, type HistoryRow, type Mover, type SectorRow, type StoredRow, type TickerStats } from "./stats";

export interface StoreSnapshot {
  stats: Map<string, TickerStats>;
  sample: boolean;
  problem?: string;
}

export interface Insights {
  ok: boolean;
  sample?: boolean;
  problem?: string;
  /** The US trading day most of the saved prices belong to. */
  asOf: string | null;
  /** How many tickers have saved figures. */
  loaded: number;
  breadth?: Breadth;
  movers?: { up: Mover[]; down: Mover[] };
  sectors?: SectorRow[];
}

const TTL_MS = 10 * 60_000;
let cache: { at: number; snap: StoreSnapshot } | null = null;

export function resetStoreCache() {
  cache = null;
}

/** Deterministic made-up history so sample mode looks realistic (and is labelled as sample). */
export function sampleRows(): StoredRow[] {
  const items = buildUniverse();
  const today = new Date();
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  return items.map((it, k) => {
    const drift = (rnd() - 0.4) * 0.0015;
    let p = 50 + rnd() * 400;
    const history: HistoryRow[] = [];
    for (let d = 370; d >= 1; d--) {
      const date = new Date(today.getTime() - d * 86400_000);
      if (date.getUTCDay() === 0 || date.getUTCDay() === 6) continue;
      p *= 1 + drift + Math.sin((d + k * 13) / 17) * 0.006 + (rnd() - 0.5) * 0.012;
      history.push([date.toISOString().slice(0, 10), Math.round(p * 100) / 100, null]);
    }
    const changePct = Math.round((rnd() - 0.47) * 400) / 100;
    return {
      symbol: it.symbol,
      name: it.name,
      kind: it.kind,
      sector: it.sector,
      quote: { price: Math.round(p * (1 + changePct / 100) * 100) / 100, changePct },
      history,
      market_cap: it.kind === "stock" ? Math.round((1000 / (it.priority / 10 + rnd())) * 1000) : null,
      data_as_of: today.toISOString().slice(0, 10),
    };
  });
}

function toMap(rows: StoredRow[]): Map<string, TickerStats> {
  const m = new Map<string, TickerStats>();
  for (const r of rows) {
    const s = computeStats(r);
    if (s) m.set(s.symbol, s);
  }
  return m;
}

export async function loadStore(now = Date.now()): Promise<StoreSnapshot> {
  if (cache && now - cache.at < TTL_MS) return cache.snap;
  const db = getDb();
  let snap: StoreSnapshot;
  if (process.env.SAMPLE_MODE === "true") snap = { stats: toMap(sampleRows()), sample: true };
  else if (!db) snap = { stats: new Map(), sample: false, problem: "database not set up yet" };
  else {
    try {
      const { data: t, error: e1 } = await db.from("tickers").select("symbol, name, kind, sector").eq("active", true).limit(5000);
      if (e1) throw e1;
      const { data: d, error: e2 } = await db.from("ticker_data").select("symbol, quote, history, market_cap, data_as_of").limit(5000);
      if (e2) throw e2;
      const saved = new Map<string, Record<string, unknown>>((d ?? []).map((r) => [String(r.symbol), r]));
      // Tickers still waiting for price history: borrow Finnhub's saved key figures (3M, 1Y, 52-week range).
      const noHistory = [...saved.values()].filter((r) => !Array.isArray(r.history) || (r.history as unknown[]).length < 20).map((r) => String(r.symbol));
      for (let i = 0; i < noHistory.length; i += 150) {
        const { data: f } = await db.from("ticker_data").select("symbol, fundamentals").in("symbol", noHistory.slice(i, i + 150));
        for (const r of f ?? []) {
          const metric = (r.fundamentals as { metric?: Record<string, unknown> } | null)?.metric;
          const row = saved.get(String(r.symbol));
          if (row && metric) row.metric = metric;
        }
      }
      const rows: StoredRow[] = (t ?? [])
        .filter((x) => saved.has(String(x.symbol)))
        .map((x) => ({ ...(saved.get(String(x.symbol)) as object), symbol: String(x.symbol), name: String(x.name), kind: x.kind === "etf" ? "etf" : "stock", sector: x.sector as string | null }));
      snap = { stats: toMap(rows), sample: false };
    } catch (err) {
      const msg = typeof err === "object" && err && "message" in err ? String((err as { message: unknown }).message) : String(err);
      snap = { stats: new Map(), sample: false, problem: msg.slice(0, 120) };
    }
  }
  // Don't keep an empty answer for long: the database may just have been set up.
  cache = { at: snap.stats.size ? now : now - TTL_MS + 30_000, snap };
  return snap;
}

export function insightsFrom(snap: StoreSnapshot): Insights {
  const all = [...snap.stats.values()];
  if (!all.length) return { ok: false, problem: snap.problem ?? "no saved market data yet: load it on Setup & status", asOf: null, loaded: 0 };
  const stocks = all.filter((s) => s.kind === "stock");
  return {
    ok: true,
    sample: snap.sample || undefined,
    asOf: typicalAsOf(all),
    loaded: all.length,
    breadth: breadthOf(stocks),
    movers: moversOf(stocks),
    sectors: sectorsOf(snap.stats, stocks),
  };
}
