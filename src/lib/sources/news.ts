import { NEWS } from "@/config/news";
import { fetchJson, type Recorder } from "./http";

export interface RawNews {
  headline: string;
  summary?: string;
  source: string;
  datetime: number; // unix seconds
  url?: string;
  related?: string;
  /** Set when fetched as a specific company's news. */
  symbol?: string;
}

function parse(rows: unknown, symbol?: string): RawNews[] {
  if (!Array.isArray(rows)) return [];
  return (rows as Record<string, unknown>[])
    .filter((r) => typeof r.headline === "string" && typeof r.datetime === "number")
    .map((r) => ({
      headline: String(r.headline).trim(),
      summary: typeof r.summary === "string" ? r.summary : undefined,
      source: typeof r.source === "string" ? r.source : "Unknown",
      datetime: r.datetime as number,
      url: typeof r.url === "string" ? r.url : undefined,
      related: typeof r.related === "string" ? r.related : undefined,
      symbol,
    }));
}

/** Finnhub general market news (free). */
export async function finnhubMarketNews(key: string, rec: Recorder): Promise<RawNews[] | null> {
  const url = `https://finnhub.io/api/v1/news?category=general&token=${encodeURIComponent(key)}`;
  const d = await fetchJson<unknown>(url, "finnhub", rec, "market news", NEWS.newsCacheSeconds);
  if (!Array.isArray(d)) return null;
  rec.success("finnhub");
  return parse(d);
}

/** Finnhub company news for one ticker (free, US companies). */
export async function finnhubCompanyNews(
  key: string,
  symbol: string,
  from: string,
  to: string,
  rec: Recorder,
  ttl: number = NEWS.newsCacheSeconds,
): Promise<RawNews[] | null> {
  const url = `https://finnhub.io/api/v1/company-news?symbol=${encodeURIComponent(symbol)}&from=${from}&to=${to}&token=${encodeURIComponent(key)}`;
  const d = await fetchJson<unknown>(url, "finnhub", rec, `${symbol} news`, ttl);
  if (!Array.isArray(d)) return null;
  rec.success("finnhub");
  return parse(d, symbol);
}
