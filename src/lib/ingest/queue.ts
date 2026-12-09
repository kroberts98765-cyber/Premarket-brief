/**
 * Stage 2 loader: the "queue" rules, kept free of network and database code so they can be tested.
 *
 * In plain words:
 * - A ticker is DUE when it has never been loaded, its price is older than `quoteMaxAgeHours`,
 *   or Refresh was pressed after it was last loaded.
 * - Due tickers go in this order: your watchlist, then by priority (mega caps, core ETFs, large caps,
 *   the rest of the S&P 500, other ETFs), and inside each group the biggest companies first.
 * - A batch takes tickers from the front of the queue until the Finnhub allowance for one batch is used.
 */
import { SETTINGS } from "@/config/settings";

export interface TickerRow {
  symbol: string;
  priority: number;
}

export interface LoadedRow {
  symbol: string;
  status: "pending" | "ok" | "partial" | "failed";
  fetched_at: string | null;
  fundamentals_at: string | null;
  history_at: string | null;
  market_cap: number | null;
  data_as_of: string | null;
}

export interface QueueItem {
  symbol: string;
  needsFundamentals: boolean;
  needsHistory: boolean;
  onWatchlist: boolean;
}

const HOUR = 3600_000;
const DAY = 24 * HOUR;

/** Anything loaded before this moment is out of date. */
export function staleCutoff(now: Date, refreshRequestedAt: string | null, cfg = SETTINGS.ingest): Date {
  const byAge = now.getTime() - cfg.quoteMaxAgeHours * HOUR;
  const byRefresh = refreshRequestedAt ? new Date(refreshRequestedAt).getTime() : 0;
  return new Date(Math.max(byAge, Math.min(byRefresh, now.getTime())));
}

const older = (iso: string | null, cutoffMs: number) => !iso || new Date(iso).getTime() < cutoffMs;

/** "Loaded" = has a price newer than the cutoff (complete or partial). Failed tickers don't count. */
export function isUpToDate(row: LoadedRow | undefined, cutoff: Date): boolean {
  return !!row && (row.status === "ok" || row.status === "partial") && !older(row.fetched_at, cutoff.getTime());
}

/** True when a ticker should be (re)loaded. Tickers that failed are retried after the next cutoff. */
export function isDue(row: LoadedRow | undefined, cutoff: Date): boolean {
  return !row || row.status === "pending" || older(row.fetched_at, cutoff.getTime());
}

export function buildQueue(
  tickers: TickerRow[],
  loaded: Map<string, LoadedRow>,
  watchlist: string[],
  now: Date,
  refreshRequestedAt: string | null,
  cfg = SETTINGS.ingest,
): QueueItem[] {
  const cutoff = staleCutoff(now, refreshRequestedAt, cfg);
  const fundamentalsCutoff = Math.min(now.getTime() - cfg.fundamentalsMaxAgeDays * DAY, cutoff.getTime());
  const historyCutoff = Math.min(now.getTime() - cfg.historyMaxAgeDays * DAY, cutoff.getTime());
  const wlOrder = new Map(watchlist.map((s, i) => [s.toUpperCase(), i]));

  return tickers
    .filter((t) => isDue(loaded.get(t.symbol), cutoff))
    .sort((a, b) => {
      const wa = wlOrder.get(a.symbol) ?? Infinity;
      const wb = wlOrder.get(b.symbol) ?? Infinity;
      if (wa !== wb) return wa - wb;
      if (a.priority !== b.priority) return a.priority - b.priority;
      const ca = loaded.get(a.symbol)?.market_cap ?? -1;
      const cb = loaded.get(b.symbol)?.market_cap ?? -1;
      if (ca !== cb) return cb - ca;
      return a.symbol.localeCompare(b.symbol);
    })
    .map((t) => {
      const row = loaded.get(t.symbol);
      return {
        symbol: t.symbol,
        needsFundamentals: older(row?.fundamentals_at ?? null, fundamentalsCutoff),
        needsHistory: older(row?.history_at ?? null, historyCutoff),
        onWatchlist: wlOrder.has(t.symbol),
      };
    });
}

/**
 * History catch-up: tickers whose price is up to date but whose price history is missing or a week
 * old (usually because the FMP allowance ran out the day they loaded). Highest priority first.
 * These only use FMP, so the loader fills them in with whatever is left of today's allowance.
 */
export function historyBackfill(
  tickers: TickerRow[],
  loaded: Map<string, LoadedRow>,
  now: Date,
  refreshRequestedAt: string | null,
  cfg = SETTINGS.ingest,
): string[] {
  const cutoff = staleCutoff(now, refreshRequestedAt, cfg);
  const historyCutoff = now.getTime() - cfg.historyMaxAgeDays * DAY;
  return tickers
    .filter((t) => {
      const row = loaded.get(t.symbol);
      return isUpToDate(row, cutoff) && older(row?.history_at ?? null, historyCutoff);
    })
    .sort((a, b) => a.priority - b.priority || (loaded.get(b.symbol)?.market_cap ?? -1) - (loaded.get(a.symbol)?.market_cap ?? -1) || a.symbol.localeCompare(b.symbol))
    .map((t) => t.symbol);
}

/** Finnhub calls a ticker needs: 1 for the price, +1 for key ratios when they're out of date. */
export const finnhubCallsFor = (q: QueueItem) => 1 + (q.needsFundamentals ? 1 : 0);

/** Take tickers from the front of the queue while they fit in one batch's Finnhub allowance. */
export function pickBatch(queue: QueueItem[], finnhubBudget = SETTINGS.ingest.finnhubCallsPerBatch): QueueItem[] {
  const out: QueueItem[] = [];
  let used = 0;
  for (const q of queue) {
    const cost = finnhubCallsFor(q);
    if (used + cost > finnhubBudget) break;
    used += cost;
    out.push(q);
  }
  return out;
}

/** The trading date of a price, in New York time (US market's own calendar). */
export function nyDate(unixSeconds: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(unixSeconds * 1000));
}

/** ok = price + ratios + history; partial = price but something missing; failed = no price. */
export function rowStatus(hasQuote: boolean, hasFundamentals: boolean, hasHistory: boolean): LoadedRow["status"] {
  if (!hasQuote) return "failed";
  return hasFundamentals && hasHistory ? "ok" : "partial";
}

/** Today's date in UTC: the FMP daily counter's "day". */
export const usageDay = (now: Date) => now.toISOString().slice(0, 10);

/**
 * Add one day's closing price to a saved history (replacing that day if it's already there), keeping about
 * 400 days. This lets history build up from the daily price even when FMP won't supply it (e.g. some ETFs on
 * the free plan), so 1M changes and trend lines appear once enough days have been saved.
 */
export function mergeClose(history: [string, number, number | null][] | null, date: string | null, close: number | null | undefined): [string, number, number | null][] | null {
  if (!date || !close || !(close > 0)) return history;
  const rows = (history ?? []).filter((r) => Array.isArray(r) && r[0] !== date);
  const i = rows.findIndex((r) => r[0] > date);
  const row: [string, number, number | null] = [date, close, null];
  if (i === -1) rows.push(row);
  else rows.splice(i, 0, row);
  return rows.length > 400 ? rows.slice(-400) : rows;
}
