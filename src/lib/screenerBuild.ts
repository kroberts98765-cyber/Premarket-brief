/**
 * Screener data: one row per saved ticker, from the saved prices (store) plus a few key figures
 * picked out of Finnhub's saved "fundamentals". SERVER SIDE ONLY. Cached for 10 minutes.
 */
import { getDb } from "@/lib/db/client";
import { loadStore } from "@/lib/store/load";
import { sparkShape, trendOf, type ScreenRow } from "@/lib/screener";
import { sampleMetric, universeItem } from "@/lib/tickerBuild";
import { buildScores } from "@/lib/scoresBuild";

type Figures = { pe: number | null; dy: number | null; growth: number | null; margin: number | null; beta: number | null; cap: number | null };

const n = (v: unknown): number | null => {
  const x = typeof v === "string" ? Number(v) : v;
  return typeof x === "number" && Number.isFinite(x) ? x : null;
};

export function figuresFrom(m: Record<string, unknown> | null | undefined): Figures {
  return {
    pe: n(m?.peTTM),
    dy: n(m?.currentDividendYieldTTM),
    growth: n(m?.revenueGrowthTTMYoy),
    margin: n(m?.netProfitMarginTTM),
    beta: n(m?.beta),
    cap: n(m?.marketCapitalization),
  };
}

/** Only the few figures we need, picked out inside the database (the full saved figures are large). */
async function savedFigures(): Promise<Map<string, Figures>> {
  const out = new Map<string, Figures>();
  const db = getDb();
  if (!db) return out;
  const { data, error } = await db
    .from("ticker_data")
    .select(
      "symbol, peTTM:fundamentals->metric->>peTTM, currentDividendYieldTTM:fundamentals->metric->>currentDividendYieldTTM, revenueGrowthTTMYoy:fundamentals->metric->>revenueGrowthTTMYoy, netProfitMarginTTM:fundamentals->metric->>netProfitMarginTTM, beta:fundamentals->metric->>beta, marketCapitalization:fundamentals->metric->>marketCapitalization",
    )
    .limit(5000);
  if (error) return out; // the screener still works on prices alone
  for (const r of (data ?? []) as Record<string, unknown>[]) out.set(String(r.symbol), figuresFrom(r));
  return out;
}

let cache: { at: number; value: ScreenerData } | null = null;

export interface ScreenerData {
  ok: boolean;
  problem?: string;
  sample?: boolean;
  asOf?: string | null;
  rows: ScreenRow[];
}

const r1 = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 100) / 100);

export async function buildScreener(now = Date.now()): Promise<ScreenerData> {
  if (cache && now - cache.at < 10 * 60_000) return cache.value;
  const snap = await loadStore(now);
  if (!snap.stats.size) return { ok: false, problem: snap.problem ?? "no saved market data yet: load it on Setup & status", rows: [] };
  const figs = snap.sample ? new Map<string, Figures>() : await savedFigures();
  const scores = await buildScores(now).catch(() => new Map());
  const dates: string[] = [];
  const rows: ScreenRow[] = [...snap.stats.values()].map((s) => {
    const item = universeItem(s.symbol);
    const f = snap.sample ? figuresFrom(sampleMetric(s.symbol, s.kind)) : (figs.get(s.symbol) ?? figuresFrom(null));
    if (s.dataAsOf) dates.push(s.dataAsOf);
    const isStock = s.kind === "stock";
    return {
      s: s.symbol,
      n: s.name,
      k: s.kind,
      g: (isStock ? item?.sector : item?.assetClass) ?? s.sector ?? "",
      price: s.price,
      d1: r1(s.changePct),
      w1: r1(s.ret1w),
      m1: r1(s.ret1m),
      m3: r1(s.ret3m),
      y1: r1(s.ret1y),
      ytd: r1(s.ytd),
      fromHigh: s.yearHigh ? r1((s.price / Math.max(s.yearHigh, s.price) - 1) * 100) : null,
      trend: trendOf(s.price, s.avg50, s.avg200),
      cap: isStock ? (s.marketCap ?? f.cap) : null,
      pe: isStock ? r1(f.pe) : null,
      dy: r1(f.dy),
      growth: isStock ? r1(f.growth) : null,
      margin: isStock ? r1(f.margin) : null,
      beta: r1(f.beta),
      o: scores.get(s.symbol)?.overall ?? null,
      v: scores.get(s.symbol)?.value ?? null,
      q: scores.get(s.symbol)?.quality ?? null,
      gr: scores.get(s.symbol)?.growth ?? null,
      mo: scores.get(s.symbol)?.momentum ?? null,
      risk: scores.get(s.symbol)?.risk ?? null,
      spark: sparkShape(s.spark),
    };
  });
  dates.sort();
  const value: ScreenerData = { ok: true, sample: snap.sample || undefined, asOf: dates[Math.floor(dates.length / 2)] ?? null, rows };
  cache = { at: now, value };
  return value;
}
