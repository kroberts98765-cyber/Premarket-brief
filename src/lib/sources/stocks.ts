import { INDUSTRY_SECTOR } from "@/config/sectors";
import { fetchJson, type Recorder } from "./http";

/** Everything the scorer needs about one stock. Any field may be missing if a source didn't provide it. */
export interface StockData {
  symbol: string;
  name?: string;
  price: number;
  changePct: number;
  /** Today's volume ÷ average volume, or 10-day avg ÷ 3-month avg when live volume isn't available. */
  volumeRatio?: number;
  volumeBasis?: "today" | "10-day";
  yearHigh?: number;
  yearLow?: number;
  sector?: string;
  provider: "fmp" | "finnhub";
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const DAY = 24 * 3600;

/** FMP batch quote: one call for many symbols (may not be available on every plan). */
export async function fmpBatchQuotes(symbols: string[], key: string, rec: Recorder): Promise<StockData[] | null> {
  if (symbols.length === 0) return [];
  const url = `https://financialmodelingprep.com/stable/batch-quote?symbols=${symbols.map(encodeURIComponent).join(",")}&apikey=${encodeURIComponent(key)}`;
  const d = await fetchJson<unknown>(url, "fmp", rec, "batch stock quotes");
  if (!Array.isArray(d) || d.length === 0) {
    if (d) rec.fail("fmp", "batch stock quotes: not available with this key");
    return null;
  }
  rec.success("fmp");
  const out: StockData[] = [];
  for (const r of d as Record<string, unknown>[]) {
    const price = num(r.price);
    if (!price || typeof r.symbol !== "string") continue;
    const vol = num(r.volume);
    const avg = num(r.avgVolume) ?? num(r.averageVolume);
    out.push({
      symbol: r.symbol.toUpperCase(),
      name: typeof r.name === "string" ? r.name : undefined,
      price,
      changePct: num(r.changePercentage) ?? num(r.changesPercentage) ?? 0,
      volumeRatio: vol && avg ? vol / avg : undefined,
      volumeBasis: vol && avg ? "today" : undefined,
      yearHigh: num(r.yearHigh) ?? undefined,
      yearLow: num(r.yearLow) ?? undefined,
      provider: "fmp",
    });
  }
  if (out.length === 0) {
    rec.fail("fmp", "batch stock quotes: no usable data");
    return null; // let Finnhub take over
  }
  return out;
}

/** Finnhub basic financials: 52-week range and average volumes (slow-moving, cached for a day). */
export async function finnhubMetrics(symbol: string, key: string, rec: Recorder) {
  const url = `https://finnhub.io/api/v1/stock/metric?symbol=${encodeURIComponent(symbol)}&metric=all&token=${encodeURIComponent(key)}`;
  const d = await fetchJson<{ metric?: Record<string, unknown> }>(url, "finnhub", rec, `${symbol} financials`, DAY);
  const m = d?.metric;
  if (!m) return null;
  rec.success("finnhub");
  const v10 = num(m["10DayAverageTradingVolume"]);
  const v3m = num(m["3MonthAverageTradingVolume"]);
  return {
    yearHigh: num(m["52WeekHigh"]) ?? undefined,
    yearLow: num(m["52WeekLow"]) ?? undefined,
    volumeRatio: v10 && v3m ? v10 / v3m : undefined,
    ret13w: num(m["13WeekPriceReturnDaily"]) ?? undefined,
    ret26w: num(m["26WeekPriceReturnDaily"]) ?? undefined,
    ret52w: num(m["52WeekPriceReturnDaily"]) ?? undefined,
    ytd: num(m["yearToDatePriceReturnDaily"]) ?? undefined,
  };
}

/** Finnhub company profile: name and industry (cached for 30 days). */
export async function finnhubProfile(symbol: string, key: string, rec: Recorder): Promise<{ name?: string; sector?: string } | null> {
  const url = `https://finnhub.io/api/v1/stock/profile2?symbol=${encodeURIComponent(symbol)}&token=${encodeURIComponent(key)}`;
  const d = await fetchJson<Record<string, unknown>>(url, "finnhub", rec, `${symbol} profile`, 30 * DAY);
  if (!d || typeof d !== "object") return null;
  rec.success("finnhub");
  const industry = typeof d.finnhubIndustry === "string" ? d.finnhubIndustry : "";
  const sector = INDUSTRY_SECTOR.find(([re]) => re.test(industry))?.[1];
  return { name: typeof d.name === "string" ? d.name : undefined, sector };
}
