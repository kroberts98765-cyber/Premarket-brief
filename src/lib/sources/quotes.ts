import { fetchJson, type Recorder } from "./http";

/** A normalised price reading from any provider. */
export interface Quote {
  price: number;
  /** Absolute change vs previous reading (same units as price). */
  change: number;
  changePct: number;
  provider: "finnhub" | "fmp" | "fred";
  /** e.g. "SPY proxy" when we used an ETF in place of the real index. */
  via?: string;
  /** Date of the reading if known (YYYY-MM-DD). */
  asOf?: string;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Finnhub /quote: free for US stocks & ETFs. Returns {c, d, dp, pc, t}. */
export async function finnhubQuote(symbol: string, key: string, rec: Recorder, via?: string): Promise<Quote | null> {
  const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${encodeURIComponent(key)}`;
  const d = await fetchJson<Record<string, unknown>>(url, "finnhub", rec);
  const price = num(d?.c);
  const prev = num(d?.pc);
  if (!d || price === null || price <= 0) {
    if (d) rec.fail("finnhub", `no data for ${symbol}`);
    return null;
  }
  const change = num(d.d) ?? (prev ? price - prev : 0);
  const changePct = num(d.dp) ?? (prev ? (change / prev) * 100 : 0);
  const t = num(d.t);
  rec.success("finnhub");
  return { price, change, changePct, provider: "finnhub", via, asOf: t ? new Date(t * 1000).toISOString().slice(0, 10) : undefined };
}

/** FMP /stable/quote: free plan is limited (250 calls/day, some symbols only). */
export async function fmpQuote(symbol: string, key: string, rec: Recorder): Promise<Quote | null> {
  const url = `https://financialmodelingprep.com/stable/quote?symbol=${encodeURIComponent(symbol)}&apikey=${encodeURIComponent(key)}`;
  const d = await fetchJson<unknown>(url, "fmp", rec);
  const row = Array.isArray(d) ? (d[0] as Record<string, unknown> | undefined) : undefined;
  const price = num(row?.price);
  if (!row || price === null || price <= 0) {
    if (d && !Array.isArray(d)) rec.fail("fmp", "not included in free plan");
    else if (d) rec.fail("fmp", `no data for ${symbol}`);
    return null;
  }
  const change = num(row.change) ?? 0;
  const changePct = num(row.changePercentage) ?? num(row.changesPercentage) ?? 0;
  const ts = num(row.timestamp);
  rec.success("fmp");
  return { price, change, changePct, provider: "fmp", asOf: ts ? new Date(ts * 1000).toISOString().slice(0, 10) : undefined };
}

/** FRED: official daily series (previous close, ~1 day behind). Change = latest vs prior observation. */
export async function fredSeries(series: string, key: string, rec: Recorder): Promise<Quote | null> {
  const url = `https://api.stlouisfed.org/fred/series/observations?series_id=${encodeURIComponent(series)}&api_key=${encodeURIComponent(key)}&file_type=json&sort_order=desc&limit=15`;
  const d = await fetchJson<{ observations?: { date: string; value: string }[] }>(url, "fred", rec);
  const obs = (d?.observations ?? []).filter((o) => o.value !== "." && Number.isFinite(Number(o.value)));
  if (obs.length < 2) {
    if (d) rec.fail("fred", `not enough data for ${series}`);
    return null;
  }
  const price = Number(obs[0].value);
  const prev = Number(obs[1].value);
  const change = price - prev;
  rec.success("fred");
  return { price, change, changePct: prev ? (change / prev) * 100 : 0, provider: "fred", asOf: obs[0].date };
}
