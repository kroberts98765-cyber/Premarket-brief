/**
 * News for one index/ETF tile, loaded only when the tile is opened.
 * - ETFs: Finnhub company news for that ticker (cached 30 min).
 * - Indices: the stand-in ETF's news (e.g. EWJ for the Nikkei).
 * - Plus general market headlines that mention the index/asset by keyword ("Nikkei", "gold", …).
 * Same clickbait filter as the rest of the app; at most 5, newest first.
 */
import { previewText } from "@/lib/newsText";
import { ETF_GROUPS, ETF_KEYWORDS } from "@/config/etfs";
import { NEWS_NOISE, NEWS_RULES } from "@/config/news";
import type { NewsItem } from "./types";
import type { Recorder } from "./sources/http";
import { finnhubCompanyNews, finnhubMarketNews, type RawNews } from "./sources/news";
import { addDays, ukToday } from "./time";

const MAX = 5;
const MAX_AGE_DAYS = 7;
const TTL = 1800;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Whole-word match (plurals allowed), so "Dow" doesn't match "downgrade" and "gold" doesn't match "Goldman".
 * Short all-caps keywords (UK, ECB, BOJ, S&P) must also match the capitals exactly.
 */
export function keywordMatch(text: string, keywords: string[]): boolean {
  return keywords.some((k) => {
    const exactCase = k.length <= 4 && k === k.toUpperCase();
    return new RegExp(`(^|[^A-Za-z])${escape(k)}(s|es)?([^A-Za-z]|$)`, exactCase ? "" : "i").test(text);
  });
}

export function lookup(symbol: string) {
  const def = ETF_GROUPS.flatMap((g) => g.items).find((d) => d.symbol === symbol);
  return {
    name: def?.name ?? symbol,
    /** Ticker to ask for company news (indices use their stand-in ETF). */
    newsTicker: symbol.startsWith("^") ? def?.proxy : symbol,
    keywords: ETF_KEYWORDS[symbol] ?? [],
  };
}

export function pickEtfNews(symbol: string, company: RawNews[], market: RawNews[], now = new Date()): NewsItem[] {
  const { newsTicker, keywords } = lookup(symbol);
  const cutoff = now.getTime() / 1000 - MAX_AGE_DAYS * 86400;
  const fromMarket = market.filter((n) => keywordMatch(n.headline, keywords));
  const seen = new Set<string>();
  const out: NewsItem[] = [];
  for (const n of [...company, ...fromMarket].sort((a, b) => b.datetime - a.datetime)) {
    if (n.datetime < cutoff || NEWS_NOISE.some((r) => r.test(n.headline))) continue;
    const key = n.headline.toLowerCase().replace(/[^a-z0-9 ]/g, "").slice(0, 70);
    if (seen.has(key)) continue;
    seen.add(key);
    const tags = NEWS_RULES.filter((r) => r.match.test(n.headline))
      .map((r) => r.tag)
      .slice(0, 2);
    out.push({
      headline: n.headline,
      source: n.source,
      datetime: new Date(n.datetime * 1000).toISOString(),
      url: n.url && /^https?:\/\//i.test(n.url) ? n.url : undefined,
      summary: previewText(n.summary, n.headline),
      tags: newsTicker && n.symbol === newsTicker ? [newsTicker, ...tags].slice(0, 3) : tags,
    });
    if (out.length >= MAX) break;
  }
  return out;
}

export async function buildEtfNews(symbol: string, finnhubKey: string | undefined, rec: Recorder, now = new Date()) {
  if (!finnhubKey) return { items: [] as NewsItem[], ok: false };
  const { newsTicker } = lookup(symbol);
  const today = ukToday(now);
  const [company, market] = await Promise.all([
    newsTicker ? finnhubCompanyNews(finnhubKey, newsTicker, addDays(today, -MAX_AGE_DAYS), today, rec, TTL).catch(() => null) : Promise.resolve([] as RawNews[]),
    finnhubMarketNews(finnhubKey, rec).catch(() => null),
  ]);
  return { items: pickEtfNews(symbol, company ?? [], market ?? [], now), ok: company !== null || market !== null };
}
