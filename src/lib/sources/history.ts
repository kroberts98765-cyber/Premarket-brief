/**
 * Daily price history from FMP (the only free source that allows it, per the coverage check).
 * One call returns about a year of daily closes; cached for 6 hours, so it costs a few calls a day.
 */
import { fetchJson, type Recorder } from "./http";

export interface PricePoint {
  date: string;
  close: number;
  volume?: number;
}

export interface History {
  symbol: string;
  /** Set when a stand-in was used, e.g. "SPY" for the S&P 500. */
  standIn?: string;
  points: PricePoint[];
  source: string;
}

const CACHE_SECONDS = 6 * 3600;

export async function fmpDailyHistory(symbol: string, key: string, rec: Recorder, days = 400): Promise<PricePoint[] | null> {
  const from = new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10);
  const url = `https://financialmodelingprep.com/stable/historical-price-eod/light?symbol=${encodeURIComponent(symbol)}&from=${from}&apikey=${encodeURIComponent(key)}`;
  const d = await fetchJson<unknown>(url, "fmp", rec, `${symbol} history`, CACHE_SECONDS);
  if (!Array.isArray(d)) return null;
  const points = (d as Record<string, unknown>[])
    .map((r) => ({
      date: String(r.date ?? "").slice(0, 10),
      close: typeof r.price === "number" ? r.price : typeof r.close === "number" ? r.close : NaN,
      volume: typeof r.volume === "number" ? r.volume : undefined,
    }))
    .filter((p) => p.date && Number.isFinite(p.close) && p.close > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (points.length < 5) return null;
  rec.success("fmp");
  return points;
}

/** Real index first, then a US-listed ETF stand-in. */
export const CHART_SYMBOLS: Record<string, { name: string; chain: string[] }> = {
  "^GSPC": { name: "S&P 500", chain: ["^GSPC", "SPY"] },
  "^IXIC": { name: "Nasdaq", chain: ["^IXIC", "QQQ"] },
  "^DJI": { name: "Dow Jones", chain: ["^DJI", "DIA"] },
  "^FTSE": { name: "FTSE 100", chain: ["^FTSE", "EWU"] },
};

export async function chartHistory(symbol: string, key: string | undefined, rec: Recorder): Promise<History | null> {
  if (!key) return null;
  const chain = CHART_SYMBOLS[symbol]?.chain ?? [symbol];
  for (const s of chain) {
    const points = await fmpDailyHistory(s, key, rec).catch(() => null);
    if (points) return { symbol, standIn: s !== symbol ? s : undefined, points, source: s !== symbol ? `FMP · ${s} stand-in · daily close` : "FMP · daily close" };
  }
  return null;
}

/** Made-up but realistic-looking history for sample mode (clearly labelled as sample in the app). */
export function sampleHistory(symbol: string): History {
  const points: PricePoint[] = [];
  let p = 5200;
  const start = Date.now() - 365 * 86400_000;
  for (let i = 0, d = 0; d < 365; d++) {
    const date = new Date(start + d * 86400_000);
    if (date.getUTCDay() === 0 || date.getUTCDay() === 6) continue;
    i++;
    p *= 1 + Math.sin(i / 9) * 0.004 + Math.cos(i / 23) * 0.003 + 0.0006;
    points.push({ date: date.toISOString().slice(0, 10), close: Math.round(p * 100) / 100, volume: 3e9 + Math.abs(Math.sin(i / 5)) * 1.5e9 });
  }
  return { symbol, points, source: "Sample data" };
}
