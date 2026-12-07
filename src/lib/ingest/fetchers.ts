/**
 * Stage 2 loader: one small function per provider call. Each returns the data, or a short reason it failed.
 * Answers are never cached here (the loader saves them in the database instead).
 * Error messages never include the URL, because the URL contains the key.
 */
import { SETTINGS } from "@/config/settings";

export interface Fetched<T> {
  data: T | null;
  /** Short plain-English reason when data is null. */
  error?: string;
  /** Provider said "too many requests": stop the batch. */
  rateLimited?: boolean;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const enc = encodeURIComponent;

async function getJson(url: string): Promise<Fetched<unknown>> {
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(SETTINGS.timeoutMs) });
    if (res.status === 429) return { data: null, error: "rate limit", rateLimited: true };
    if (res.status === 401) return { data: null, error: "key rejected" };
    if (res.status === 402 || res.status === 403) return { data: null, error: "not available with this key" };
    if (!res.ok) return { data: null, error: `error ${res.status}` };
    const body = (await res.json()) as unknown;
    const msg = body && typeof body === "object" && !Array.isArray(body) ? String((body as Record<string, unknown>)["Error Message"] ?? (body as Record<string, unknown>).error ?? "") : "";
    if (/limit reach|too many/i.test(msg)) return { data: null, error: "daily limit reached", rateLimited: true };
    if (msg) return { data: null, error: /premium|subscription|upgrade|access/i.test(msg) ? "not available with this key" : "provider error" };
    return { data: body };
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    return { data: null, error: name === "TimeoutError" || name === "AbortError" ? "timed out" : "couldn't connect" };
  }
}

export interface StoredQuote {
  price: number;
  change: number;
  changePct: number;
  open: number | null;
  high: number | null;
  low: number | null;
  prevClose: number | null;
  /** Unix seconds of the price. */
  t: number | null;
}

/** Finnhub /quote (1 call). */
export async function fetchQuote(symbol: string, key: string): Promise<Fetched<StoredQuote>> {
  const r = await getJson(`https://finnhub.io/api/v1/quote?symbol=${enc(symbol)}&token=${enc(key)}`);
  if (!r.data) return r as Fetched<StoredQuote>;
  const d = r.data as Record<string, unknown>;
  const price = num(d.c);
  if (price === null || price <= 0) return { data: null, error: "no price for this ticker" };
  const prevClose = num(d.pc);
  const change = num(d.d) ?? (prevClose ? price - prevClose : 0);
  return {
    data: {
      price,
      change,
      changePct: num(d.dp) ?? (prevClose ? (change / prevClose) * 100 : 0),
      open: num(d.o),
      high: num(d.h),
      low: num(d.l),
      prevClose,
      t: num(d.t),
    },
  };
}

export interface StoredFundamentals {
  /** Finnhub's "metric" object: P/E, margins, 52-week high/low, returns, beta, market cap… */
  metric: Record<string, number | string | null>;
  marketCap: number | null;
}

/** Finnhub /stock/metric (1 call). Market cap is in millions of US dollars. */
export async function fetchFundamentals(symbol: string, key: string): Promise<Fetched<StoredFundamentals>> {
  const r = await getJson(`https://finnhub.io/api/v1/stock/metric?symbol=${enc(symbol)}&metric=all&token=${enc(key)}`);
  if (!r.data) return r as Fetched<StoredFundamentals>;
  const metric = (r.data as Record<string, unknown>).metric;
  if (!metric || typeof metric !== "object" || Object.keys(metric).length === 0) return { data: null, error: "no ratios for this ticker" };
  const m = metric as Record<string, number | string | null>;
  return { data: { metric: m, marketCap: num(m.marketCapitalization) } };
}

/** Compact daily history: [date, close, volume], oldest first. */
export type StoredHistory = [string, number, number | null][];

/** FMP end-of-day history for about the last year (1 FMP call, counts toward 250/day). */
export async function fetchHistory(symbol: string, key: string, now = new Date()): Promise<Fetched<StoredHistory>> {
  const from = new Date(now.getTime() - 380 * 86400_000).toISOString().slice(0, 10);
  const r = await getJson(`https://financialmodelingprep.com/stable/historical-price-eod/light?symbol=${enc(symbol)}&from=${from}&apikey=${enc(key)}`);
  if (!r.data) return r as Fetched<StoredHistory>;
  if (!Array.isArray(r.data)) return { data: null, error: "unexpected reply" };
  const rows: StoredHistory = [];
  for (const item of r.data as Record<string, unknown>[]) {
    const date = typeof item.date === "string" ? item.date.slice(0, 10) : null;
    const close = num(item.price) ?? num(item.close);
    if (date && close !== null) rows.push([date, close, num(item.volume)]);
  }
  if (rows.length < 20) return { data: null, error: "no history for this ticker" };
  rows.sort((a, b) => a[0].localeCompare(b[0]));
  return { data: rows };
}
