/**
 * Figures worked out from the data the Stage 2 loader saved (price + about a year of daily closes).
 * Pure functions: no network or database here, so they can be tested.
 */

/** [date, close, volume], oldest first (as saved by the loader). */
export type HistoryRow = [string, number, number | null];

export interface TickerStats {
  symbol: string;
  name: string;
  kind: "stock" | "etf";
  sector?: string;
  price: number;
  changePct: number | null;
  /** US trading day of the price. */
  dataAsOf: string | null;
  marketCap: number | null;
  ret1w?: number;
  ret1m?: number;
  ret3m?: number;
  ret6m?: number;
  ret1y?: number;
  ytd?: number;
  yearHigh?: number;
  yearLow?: number;
  avg50?: number;
  avg200?: number;
  /** About 40 points covering the last 6 months, for a small trend line. */
  spark?: number[];
}

export interface StoredRow {
  symbol: string;
  name: string;
  kind: "stock" | "etf";
  sector?: string | null;
  quote?: { price?: number; changePct?: number } | null;
  history?: HistoryRow[] | null;
  market_cap?: number | null;
  data_as_of?: string | null;
  /** Finnhub's key figures (saved weekly); only used while a ticker has no price history yet. */
  metric?: Record<string, unknown> | null;
}

const numOr = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** Stand-in figures from Finnhub's saved key figures. No 1-month change: Finnhub doesn't give one. */
export function metricStats(m: Record<string, unknown> | null | undefined): Partial<TickerStats> {
  if (!m) return {};
  return {
    ret1w: numOr(m["5DayPriceReturnDaily"]),
    ret3m: numOr(m["13WeekPriceReturnDaily"]),
    ret6m: numOr(m["26WeekPriceReturnDaily"]),
    ret1y: numOr(m["52WeekPriceReturnDaily"]),
    ytd: numOr(m["yearToDatePriceReturnDaily"]),
    yearHigh: numOr(m["52WeekHigh"]),
    yearLow: numOr(m["52WeekLow"]),
  };
}

const DAY = 86400_000;
const pct = (a: number, b: number) => (b ? (a / b - 1) * 100 : undefined);

/** Close on or before `date` (history is oldest first). */
function closeOnOrBefore(h: HistoryRow[], date: string): number | undefined {
  let lo = 0;
  let hi = h.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (h[mid][0] <= date) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans >= 0 ? h[ans][1] : undefined;
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function downsample(xs: number[], n: number): number[] {
  if (xs.length <= n) return xs;
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(xs[Math.round((i * (xs.length - 1)) / (n - 1))]);
  return out;
}

export function computeStats(row: StoredRow): TickerStats | null {
  const h = (row.history ?? []).filter((r) => Array.isArray(r) && typeof r[1] === "number" && r[1] > 0);
  const last = h.at(-1);
  const price = row.quote?.price && row.quote.price > 0 ? row.quote.price : last?.[1];
  if (!price) return null;
  const base: TickerStats = {
    symbol: row.symbol,
    name: row.name,
    kind: row.kind,
    sector: row.sector ?? undefined,
    price,
    changePct: typeof row.quote?.changePct === "number" ? row.quote.changePct : null,
    dataAsOf: row.data_as_of ?? null,
    marketCap: row.market_cap ?? null,
  };
  if (h.length < 20) {
    // Drop missing figures so they don't overwrite anything.
    const extra = Object.fromEntries(Object.entries(metricStats(row.metric)).filter(([, v]) => v !== undefined));
    return { ...base, ...extra };
  }

  // "Now" is the newer of the price date and the last history date.
  const end = [row.data_as_of ?? "", last![0]].sort().at(-1)!;
  const endMs = new Date(`${end}T12:00:00Z`).getTime();
  const back = (days: number) => new Date(endMs - days * DAY).toISOString().slice(0, 10);
  const ret = (days: number) => {
    const c = closeOnOrBefore(h, back(days));
    // Only if the history really goes back that far.
    return c && h[0][0] <= back(days) ? pct(price, c) : undefined;
  };
  const closes = h.map((r) => r[1]);
  const yearCloses = h.filter((r) => r[0] > back(365)).map((r) => r[1]);
  const ytdBase = closeOnOrBefore(h, `${Number(end.slice(0, 4)) - 1}-12-31`);
  const sixMonths = h.filter((r) => r[0] > back(183)).map((r) => r[1]);

  return {
    ...base,
    ret1w: ret(7),
    ret1m: ret(30),
    ret3m: ret(91),
    ret6m: ret(182),
    ret1y: ret(364),
    ytd: ytdBase ? pct(price, ytdBase) : undefined,
    yearHigh: Math.max(price, ...yearCloses),
    yearLow: Math.min(price, ...yearCloses),
    avg50: closes.length >= 50 ? avg(closes.slice(-50)) : undefined,
    avg200: closes.length >= 200 ? avg(closes.slice(-200)) : undefined,
    spark: downsample([...sixMonths, price], 40),
  };
}

// ---------------- Whole-market figures ----------------

export interface Breadth {
  total: number;
  up: number;
  down: number;
  flat: number;
  /** How many have enough history to judge the averages. */
  withAverages: number;
  above50: number;
  above200: number;
  /** Within 2% of the 52-week high / low. */
  nearHighs: number;
  nearLows: number;
}

const FLAT = 0.1;

export function breadthOf(stocks: TickerStats[]): Breadth {
  const withChange = stocks.filter((s) => s.changePct != null);
  const withAvg = stocks.filter((s) => s.avg50 != null && s.avg200 != null);
  return {
    total: withChange.length,
    up: withChange.filter((s) => s.changePct! >= FLAT).length,
    down: withChange.filter((s) => s.changePct! <= -FLAT).length,
    flat: withChange.filter((s) => Math.abs(s.changePct!) < FLAT).length,
    withAverages: withAvg.length,
    above50: withAvg.filter((s) => s.price > s.avg50!).length,
    above200: withAvg.filter((s) => s.price > s.avg200!).length,
    nearHighs: stocks.filter((s) => s.yearHigh && s.price >= s.yearHigh * 0.98).length,
    nearLows: stocks.filter((s) => s.yearLow && s.price <= s.yearLow * 1.02).length,
  };
}

export interface Mover {
  symbol: string;
  name: string;
  sector?: string;
  changePct: number;
  price: number;
}

export function moversOf(stocks: TickerStats[], n = 5): { up: Mover[]; down: Mover[] } {
  const m = stocks
    .filter((s) => s.changePct != null)
    .map((s) => ({ symbol: s.symbol, name: s.name, sector: s.sector, changePct: s.changePct!, price: s.price }))
    .sort((a, b) => b.changePct - a.changePct);
  return { up: m.slice(0, n).filter((x) => x.changePct > 0), down: m.slice(-n).reverse().filter((x) => x.changePct < 0) };
}

/** Sector ETF → the sector name used in the S&P 500 list. */
export const SECTOR_ETF: Record<string, string> = {
  XLK: "Information Technology",
  XLC: "Communication Services",
  XLY: "Consumer Discretionary",
  XLF: "Financials",
  XLI: "Industrials",
  XLE: "Energy",
  XLB: "Materials",
  XLV: "Health Care",
  XLP: "Consumer Staples",
  XLU: "Utilities",
  XLRE: "Real Estate",
};

export interface SectorRow {
  etf: string;
  sector: string;
  day?: number;
  ret1w?: number;
  ret1m?: number;
  ret3m?: number;
  ret1y?: number;
  /** Share of the sector's stocks that rose today (0–100). */
  upShare?: number;
  /** Biggest companies in the sector, largest first. */
  top: Mover[];
}

export function sectorsOf(all: Map<string, TickerStats>, stocks: TickerStats[], topN = 8): SectorRow[] {
  return Object.entries(SECTOR_ETF).map(([etf, sector]) => {
    const e = all.get(etf);
    const members = stocks.filter((s) => s.sector === sector);
    const withChange = members.filter((s) => s.changePct != null);
    return {
      etf,
      sector,
      day: e?.changePct ?? undefined,
      ret1w: e?.ret1w,
      ret1m: e?.ret1m,
      ret3m: e?.ret3m,
      ret1y: e?.ret1y,
      upShare: withChange.length ? Math.round((withChange.filter((s) => s.changePct! > 0).length / withChange.length) * 100) : undefined,
      top: [...members]
        .sort((a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0))
        .slice(0, topN)
        .map((s) => ({ symbol: s.symbol, name: s.name, sector: s.sector, changePct: s.changePct ?? 0, price: s.price })),
    };
  });
}

/** The most common "data as of" date: what the saved data mostly reflects. */
export function typicalAsOf(stats: TickerStats[]): string | null {
  const counts = new Map<string, number>();
  for (const s of stats) if (s.dataAsOf) counts.set(s.dataAsOf, (counts.get(s.dataAsOf) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0]?.[0] ?? null;
}
