/**
 * Builds one stock / ETF detail page from the saved data (Supabase), plus a live price and the
 * company's earnings from Finnhub (cached). SERVER SIDE ONLY.
 */
import { getDb } from "@/lib/db/client";
import { fetchJson, Recorder } from "@/lib/sources/http";
import { finnhubQuote } from "@/lib/sources/quotes";
import type { PricePoint } from "@/lib/sources/history";
import { loadStore, sampleRows } from "@/lib/store/load";
import { computeStats, type HistoryRow, type StoredRow } from "@/lib/store/stats";
import { buildUniverse, type UniverseItem } from "@/lib/universe";
import { aboutFrom, earningsFrom, keyFigures, tickerNote, volumeRatio, type TickerDetail } from "@/lib/tickerDetail";

export const SYMBOL_RE = /^[A-Z][A-Z0-9.\-]{0,9}$/;

let universe: Map<string, UniverseItem> | null = null;
export function universeItem(symbol: string): UniverseItem | undefined {
  universe ??= new Map(buildUniverse().map((u) => [u.symbol, u]));
  return universe.get(symbol);
}

/** Made-up key figures for sample mode (clearly labelled as sample in the app). */
export function sampleMetric(symbol: string, kind: "stock" | "etf"): Record<string, unknown> {
  const h = [...symbol].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
  const r = (k: number) => ((Math.abs(h * k) % 1000) / 1000);
  const base = { beta: 0.6 + r(3) * 1.2, currentDividendYieldTTM: r(5) * 3, "10DayAverageTradingVolume": 10 + r(7) * 10, "3MonthAverageTradingVolume": 12 };
  if (kind === "etf") return base;
  return {
    ...base,
    marketCapitalization: 20_000 + r(11) * 2_000_000,
    peTTM: 8 + r(13) * 40,
    revenueGrowthTTMYoy: -5 + r(17) * 30,
    epsGrowthTTMYoy: -10 + r(19) * 40,
    netProfitMarginTTM: r(23) * 30,
    roeTTM: r(29) * 40,
    "totalDebt/totalEquityQuarterly": r(31) * 2.5,
  };
}

interface Saved {
  row: StoredRow & { metric?: Record<string, unknown> | null };
  sample: boolean;
}

/** One ticker's saved row (price, history, key figures). */
async function savedRow(symbol: string, item: UniverseItem | undefined): Promise<Saved | { problem: string }> {
  if (process.env.SAMPLE_MODE === "true") {
    const row = sampleRows().find((r) => r.symbol === symbol);
    if (!row) return { problem: "not one of the tracked tickers" };
    return { row: { ...row, metric: sampleMetric(symbol, row.kind) }, sample: true };
  }
  const db = getDb();
  if (!db) return { problem: "database not set up yet" };
  const { data, error } = await db.from("ticker_data").select("symbol, quote, history, fundamentals, market_cap, data_as_of").eq("symbol", symbol).maybeSingle();
  if (error) return { problem: error.message.slice(0, 120) };
  if (!data) return { problem: item ? "not loaded yet: it loads with the next data load" : "not one of the tracked tickers" };
  const metric = (data.fundamentals as { metric?: Record<string, unknown> } | null)?.metric ?? null;
  return {
    row: {
      symbol,
      name: item?.name ?? symbol,
      kind: item?.kind ?? "stock",
      sector: item?.sector ?? null,
      quote: data.quote as StoredRow["quote"],
      history: data.history as HistoryRow[] | null,
      market_cap: data.market_cap as number | null,
      data_as_of: data.data_as_of as string | null,
      metric,
    },
    sample: false,
  };
}

/** Saved daily closes for the chart (no provider call). Null if none saved. */
export async function savedHistory(symbol: string): Promise<{ points: PricePoint[]; sample: boolean; asOf: string | null; name: string } | null> {
  if (!SYMBOL_RE.test(symbol)) return null;
  const r = await savedRow(symbol, universeItem(symbol));
  if ("problem" in r) return null;
  const h = (r.row.history ?? []).filter((x) => Array.isArray(x) && typeof x[1] === "number" && x[1] > 0);
  if (h.length < 20) return null;
  const points: PricePoint[] = h.map(([date, close, volume]) => ({ date, close, volume: volume ?? undefined }));
  // History is saved weekly; add the latest saved price so the chart ends where the page's price is.
  const asOf = r.row.data_as_of ?? null;
  const price = r.row.quote?.price;
  if (asOf && price && price > 0) {
    if (asOf > points.at(-1)!.date) points.push({ date: asOf, close: price });
    else if (asOf === points.at(-1)!.date) points[points.length - 1] = { ...points.at(-1)!, close: price };
  }
  return { points, sample: r.sample, asOf, name: r.row.name };
}

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

export async function buildTickerDetail(symbol: string, now = new Date()): Promise<TickerDetail> {
  const item = universeItem(symbol);
  const base: TickerDetail = {
    ok: false,
    symbol,
    name: item?.name ?? symbol,
    kind: item?.kind ?? "stock",
    sector: item?.sector,
    assetClass: item?.assetClass,
    figures: [],
    note: [],
  };
  const saved = await savedRow(symbol, item);
  if ("problem" in saved) return { ...base, problem: saved.problem };
  const { row, sample } = saved;
  const stats = computeStats(row) ?? undefined;
  if (!stats) return { ...base, problem: "no price saved for it yet" };

  const store = await loadStore().catch(() => null);
  const spy = store?.stats.get("SPY");
  const detail: TickerDetail = {
    ...base,
    ok: true,
    sample: sample || undefined,
    stats,
    figures: keyFigures(row.metric, base.kind),
    volumeRatio: volumeRatio(row.metric),
    benchmark: spy && symbol !== "SPY" ? { ret1m: spy.ret1m, ret1y: spy.ret1y, ytd: spy.ytd } : undefined,
  };

  const key = process.env.FINNHUB_API_KEY?.trim();
  if (key && !sample) {
    const rec = new Recorder();
    const tok = encodeURIComponent(key);
    const from = isoDay(now);
    const to = isoDay(new Date(now.getTime() + 90 * 86400_000));
    const [q, cal, past] = await Promise.all([
      finnhubQuote(symbol, key, rec).catch(() => null),
      base.kind === "stock"
        ? fetchJson<{ earningsCalendar?: Record<string, unknown>[] }>(`https://finnhub.io/api/v1/calendar/earnings?symbol=${encodeURIComponent(symbol)}&from=${from}&to=${to}&token=${tok}`, "finnhub", rec, `${symbol} next results`, 6 * 3600).catch(() => null)
        : null,
      base.kind === "stock"
        ? fetchJson<unknown>(`https://finnhub.io/api/v1/stock/earnings?symbol=${encodeURIComponent(symbol)}&token=${tok}`, "finnhub", rec, `${symbol} results`, 12 * 3600).catch(() => null)
        : null,
    ]);
    if (q && q.price > 0) detail.live = { price: q.price, changePct: q.changePct };
    const next = cal?.earningsCalendar?.map((e) => ({ date: String(e.date ?? ""), hour: typeof e.hour === "string" ? e.hour : undefined, epsEstimate: typeof e.epsEstimate === "number" ? e.epsEstimate : null })).filter((e) => e.date).sort((a, b) => a.date.localeCompare(b.date))[0];
    if (base.kind === "stock") detail.nextEarnings = next ?? null;
    if (past) detail.earnings = earningsFrom(past);
  } else if (sample && base.kind === "stock") {
    detail.nextEarnings = { date: isoDay(new Date(now.getTime() + 9 * 86400_000)), hour: "amc", epsEstimate: 1.42 };
    detail.earnings = [
      { period: "2026-09-30", actual: 1.38, estimate: 1.31, surprisePct: 5.3 },
      { period: "2026-06-30", actual: 1.22, estimate: 1.25, surprisePct: -2.4 },
      { period: "2026-03-31", actual: 1.19, estimate: 1.18, surprisePct: 0.8 },
      { period: "2025-12-31", actual: 1.3, estimate: 1.21, surprisePct: 7.4 },
    ];
  }
  detail.about = await companyAbout(symbol, base, sample);
  if (base.kind === "stock") {
    const { buildScores } = await import("@/lib/scoresBuild"); // loaded here to avoid a circular import
    detail.scores = (await buildScores().catch(() => null))?.get(symbol);
  }
  detail.note = tickerNote(detail, now);
  return detail;
}

const SAMPLE_ABOUT =
  "SAMPLE description: This company designs and sells products and services to customers around the world. It is organised into several business divisions and competes with other large firms in its industry. It was founded several decades ago and is based in the United States.";

/** A short description: FMP's company profile (cached for 30 days), else a plain built-in line. */
async function companyAbout(symbol: string, base: TickerDetail, sample: boolean) {
  const fallback = { name: base.name, kind: base.kind, sector: base.sector, assetClass: base.assetClass };
  if (sample) return { ...aboutFrom([{ description: SAMPLE_ABOUT, industry: "Sample industry", fullTimeEmployees: 12000 }], fallback), source: "Sample data" };
  const key = process.env.FMP_API_KEY?.trim();
  if (!key) return aboutFrom(null, fallback);
  const raw = await fetchJson<unknown>(
    `https://financialmodelingprep.com/stable/profile?symbol=${encodeURIComponent(symbol)}&apikey=${encodeURIComponent(key)}`,
    "fmp",
    new Recorder(),
    `${symbol} profile`,
    30 * 86400,
  ).catch(() => null);
  return aboutFrom(raw, fallback);
}

/** Everything the search box needs: symbol, name and type of every tracked ticker. */
export function searchList() {
  return buildUniverse().map((u) => ({ s: u.symbol, n: u.name, k: u.kind, g: u.sector ?? u.assetClass ?? "", a: SEARCH_ALIASES[u.symbol] }));
}

/** Everyday names that differ from the listed company name, so searching "Google" finds Alphabet. */
const SEARCH_ALIASES: Record<string, string> = {
  GOOGL: "Google (voting shares)",
  GOOG: "Google (non-voting shares)",
  META: "Facebook Instagram WhatsApp",
  "BRK.B": "Berkshire Hathaway Warren Buffett",
  KO: "Coke",
  XOM: "Exxon",
  JPM: "JP Morgan",
  TSLA: "Tesla",
  WMT: "Walmart",
  DIS: "Disney",
  MCD: "McDonalds",
  NFLX: "Netflix",
  SPY: "S&P 500 tracker",
  QQQ: "Nasdaq 100 tracker",
  DIA: "Dow Jones tracker",
};
