/**
 * Works out the long-term scores for every saved stock. SERVER SIDE ONLY.
 * Uses the saved prices (store) and Finnhub's saved key figures; no provider calls.
 * Kept in memory for an hour (the figures behind it change once a day at most).
 */
import { getDb } from "@/lib/db/client";
import { scoreAll, type LongScore, type ScoreInput } from "@/lib/longScores";
import { loadStore } from "@/lib/store/load";
import { sampleMetric, universeItem } from "@/lib/tickerBuild";

let cache: { at: number; scores: Map<string, LongScore> } | null = null;
const TTL = 60 * 60_000;

async function savedMetrics(symbols: string[]): Promise<Map<string, Record<string, unknown>>> {
  const out = new Map<string, Record<string, unknown>>();
  const db = getDb();
  if (!db) return out;
  for (let i = 0; i < symbols.length; i += 200) {
    const { data, error } = await db.from("ticker_data").select("symbol, metric:fundamentals->metric").in("symbol", symbols.slice(i, i + 200));
    if (error) throw error;
    for (const r of (data ?? []) as { symbol: string; metric: Record<string, unknown> | null }[]) if (r.metric) out.set(String(r.symbol), r.metric);
  }
  return out;
}

export async function buildScores(now = Date.now()): Promise<Map<string, LongScore>> {
  if (cache && now - cache.at < TTL) return cache.scores;
  const snap = await loadStore(now);
  const stocks = [...snap.stats.values()].filter((s) => s.kind === "stock");
  if (!stocks.length) return new Map();
  const metrics = snap.sample ? null : await savedMetrics(stocks.map((s) => s.symbol)).catch(() => new Map<string, Record<string, unknown>>());
  const inputs: ScoreInput[] = stocks.map((s) => ({
    symbol: s.symbol,
    sector: universeItem(s.symbol)?.sector ?? s.sector ?? "",
    stats: s,
    metric: snap.sample ? sampleScoreMetric(s.symbol) : (metrics?.get(s.symbol) ?? null),
  }));
  const scores = scoreAll(inputs);
  // Don't keep an empty answer long (the data may still be loading).
  cache = { at: scores.size ? now : now - TTL + 60_000, scores };
  return scores;
}

/** Sample mode: the detail page's sample figures plus a few more so every factor has data. */
function sampleScoreMetric(symbol: string): Record<string, unknown> {
  const base = sampleMetric(symbol, "stock");
  const h = [...symbol].reduce((a, c) => a * 37 + c.charCodeAt(0), 11);
  const r = (k: number) => (Math.abs(h * k) % 1000) / 1000;
  return { ...base, pbAnnual: 1 + r(41) * 12, psTTM: 0.5 + r(43) * 10, revenueGrowth3Y: -2 + r(47) * 25, epsGrowth3Y: -8 + r(53) * 35 };
}

/** Compact form for the browser: { AAPL: [overall, value, quality, growth, momentum, risk] }. */
export function compactScores(scores: Map<string, LongScore>) {
  const out: Record<string, [number | null, number | null, number | null, number | null, number | null, string | null]> = {};
  for (const [s, v] of scores) out[s] = [v.overall, v.value, v.quality, v.growth, v.momentum, v.risk];
  return out;
}
