import { COMPANY_NAMES, NEWS, NEWS_NOISE, NEWS_RULES, type NewsCard } from "@/config/news";
import { previewText } from "@/lib/newsText";
import { DEFAULT_WATCHLIST, LARGE_CAPS, MEGA_CAPS } from "@/config/calendar";
import type { EarningsResult, NewsItem } from "./types";
import type { Keys } from "./market";
import type { Recorder } from "./sources/http";
import { finnhubCompanyNews, finnhubMarketNews, type RawNews } from "./sources/news";
import { finnhubEarnings, fmpEarnings, type RawEarning } from "./sources/calendar";
import { addDays, ukToday } from "./time";
import { SETTINGS } from "@/config/settings";
import type { ScoredHeadline } from "./scoring";

export interface NewsBundle {
  macro: NewsItem[];
  markets: NewsItem[];
  stocks: NewsItem[];
  results: EarningsResult[];
  /** Every kept headline (not just the top 5), for the stock scorer. */
  headlines: ScoredHeadline[];
  /** Every recent result for large companies / watchlist (not just the top 5). */
  allResults: EarningsResult[];
  /** false = source unavailable (as opposed to "nothing notable"). */
  newsOk: boolean;
  resultsOk: boolean;
}

const safeUrl = (u?: string) => (u && /^https?:\/\//i.test(u) ? u : undefined);
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").slice(0, 70);

type Scored = NewsItem & { score: number; card: NewsCard };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Does the headline actually mention this company (ticker in capitals, or a known name)? */
export function mentions(headline: string, ticker: string): boolean {
  const t = ticker.toUpperCase();
  if (new RegExp(`(^|[^A-Za-z])\\$?${escape(t)}([^A-Za-z]|$)`).test(headline)) return true;
  return (COMPANY_NAMES[t] ?? []).some((name) => new RegExp(`\\b${escape(name)}`, "i").test(headline));
}

/** Score one headline with the keyword rules. Returns null for noise. */
export function classify(n: RawNews, watchlist: string[], now: Date): Scored | null {
  const ageH = (now.getTime() / 1000 - n.datetime) / 3600;
  if (ageH > NEWS.maxAgeHours || ageH < -1) return null;
  const text = `${n.headline} ${n.summary ?? ""}`;
  if (NEWS_NOISE.some((r) => r.test(text))) return null;

  const wl = new Set(watchlist.map((s) => s.toUpperCase()));
  const related = (n.related ?? "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  // Only count a watchlist company if the headline is really about it (feeds often tag loosely related stories).
  // Any watchlist company named in the headline counts, whether or not the feed tagged it.
  const candidates = new Set([n.symbol?.toUpperCase(), ...related, ...wl].filter((s): s is string => !!s && wl.has(s)));
  const tickers = [...candidates].filter((s) => mentions(n.headline, s));

  // Headline matches count fully; summary-only matches count half (summaries are noisier).
  const hits = NEWS_RULES.map((r) => ({ r, inHead: r.match.test(n.headline), inBody: !!n.summary && r.match.test(n.summary) })).filter(
    (h) => h.inHead || h.inBody,
  );
  if (hits.length === 0 && tickers.length === 0) return null;

  let score = hits.reduce((s, h) => s + (h.inHead ? h.r.weight : h.r.weight / 2), 0);
  if (tickers.length) score += NEWS.watchlistBonus;

  // Card: watchlist/company news goes to Stocks; otherwise the strongest headline rule decides.
  const best = [...hits].sort((a, b) => Number(b.inHead) - Number(a.inHead) || b.r.weight - a.r.weight)[0];
  const card: NewsCard = tickers.length ? "stocks" : (best?.r.card ?? "markets");

  const headTags = hits.filter((h) => h.inHead).map((h) => h.r.tag);
  const tags = [...tickers, ...headTags].slice(0, 3);
  return {
    headline: n.headline,
    source: n.source,
    datetime: new Date(n.datetime * 1000).toISOString(),
    url: safeUrl(n.url),
    summary: previewText(n.summary, n.headline),
    tags: tags.length ? tags : hits.slice(0, 1).map((h) => h.r.tag),
    watchlist: tickers.length > 0 || undefined,
    score,
    card,
  };
}

/** Rank, de-duplicate and keep the top N per card (shown newest first). */
export function pickNews(raw: RawNews[], watchlist: string[], now = new Date()) {
  const seen = new Set<string>();
  const kept = raw
    .map((n) => classify(n, watchlist, now))
    .filter((x): x is Scored => !!x)
    .sort((a, b) => b.score - a.score || b.datetime.localeCompare(a.datetime))
    .filter((n) => {
      const k = norm(n.headline);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  const top = (card: NewsCard): NewsItem[] =>
    kept
      .filter((n) => n.card === card)
      .slice(0, NEWS.maxPerSection)
      .sort((a, b) => b.datetime.localeCompare(a.datetime))
      .map(({ score: _s, card: _c, ...item }) => item);
  const headlines: ScoredHeadline[] = kept.map((n) => ({ headline: n.headline, tags: n.tags, datetime: n.datetime, source: n.source }));
  return { macro: top("macro"), markets: top("markets"), stocks: top("stocks"), headlines };
}

const money = (n: number) => (Math.abs(n) >= 1e9 ? `$${(n / 1e9).toFixed(1)}bn` : `$${(n / 1e6).toFixed(0)}m`);

/** Reported vs expected, with a simple beat / miss / in-line rule. */
export function toResult(r: RawEarning, watchlist: string[]): EarningsResult | null {
  if (r.epsActual == null) return null;
  const est = r.epsEstimate ?? undefined;
  let verdict: EarningsResult["verdict"] = "no estimate";
  let eps = `EPS $${r.epsActual.toFixed(2)}`;
  if (est != null) {
    const surprise = est !== 0 ? ((r.epsActual - est) / Math.abs(est)) * 100 : r.epsActual > 0 ? 100 : r.epsActual < 0 ? -100 : 0;
    verdict = surprise > NEWS.inLinePct ? "beat" : surprise < -NEWS.inLinePct ? "miss" : "in line";
    eps += ` vs $${est.toFixed(2)} est. (${surprise >= 0 ? "+" : ""}${surprise.toFixed(1)}%)`;
  }
  const parts = [eps];
  if (r.revenueActual) {
    let rev = `Revenue ${money(r.revenueActual)}`;
    if (r.revenueEstimate) {
      const rs = ((r.revenueActual - r.revenueEstimate) / Math.abs(r.revenueEstimate)) * 100;
      rev += ` vs ${money(r.revenueEstimate)} est. (${rs > NEWS.inLinePct ? "beat" : rs < -NEWS.inLinePct ? "miss" : "in line"})`;
    }
    parts.push(rev);
  }
  const sym = r.symbol.toUpperCase();
  return {
    symbol: sym,
    date: r.date,
    hour: r.hour,
    epsActual: r.epsActual,
    epsEstimate: est,
    revenueActual: r.revenueActual ?? undefined,
    revenueEstimate: r.revenueEstimate ?? undefined,
    verdict,
    summary: parts.join(" · "),
    watchlist: watchlist.map((s) => s.toUpperCase()).includes(sym) || undefined,
  };
}

export function pickResults(raw: RawEarning[], watchlist: string[], limit: number = NEWS.maxResults): EarningsResult[] {
  const wl = new Set(watchlist.map((s) => s.toUpperCase()));
  const big = new Set([...MEGA_CAPS, ...LARGE_CAPS]);
  const seen = new Set<string>();
  return raw
    .filter((r) => r.epsActual != null)
    .filter((r) => {
      const s = r.symbol.toUpperCase();
      if (!(wl.has(s) || big.has(s)) || seen.has(s)) return false;
      seen.add(s);
      return true;
    })
    .map((r) => toResult(r, watchlist))
    .filter((x): x is EarningsResult => !!x)
    .sort((a, b) => Number(!!b.watchlist) - Number(!!a.watchlist) || b.date.localeCompare(a.date))
    .slice(0, limit)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function buildNews(keys: Keys, rec: Recorder, now = new Date(), watchlist = DEFAULT_WATCHLIST): Promise<NewsBundle> {
  const today = ukToday(now);
  const from = addDays(today, -2);

  const newsJobs: Promise<RawNews[] | null>[] = [];
  if (keys.finnhub) {
    newsJobs.push(finnhubMarketNews(keys.finnhub, rec).catch(() => null));
    for (const s of watchlist.slice(0, SETTINGS.scoring.companyNewsMax)) newsJobs.push(finnhubCompanyNews(keys.finnhub, s, from, today, rec).catch(() => null));
  }

  const resultsJob = (async () => {
    const start = addDays(today, -NEWS.resultsLookbackDays);
    let raw: RawEarning[] | null = null;
    if (keys.finnhub) raw = await finnhubEarnings(keys.finnhub, start, today, rec, NEWS.resultsCacheSeconds).catch(() => null);
    if (!raw && keys.fmp) raw = await fmpEarnings(keys.fmp, start, today, rec, NEWS.resultsCacheSeconds).catch(() => null);
    return raw;
  })();

  const [newsLists, rawResults] = await Promise.all([Promise.all(newsJobs), resultsJob]);
  const okLists = newsLists.filter((l): l is RawNews[] => l !== null);
  const picked = pickNews(okLists.flat(), watchlist, now);
  return {
    ...picked,
    results: pickResults(rawResults ?? [], watchlist),
    allResults: pickResults(rawResults ?? [], watchlist, 500),
    newsOk: okLists.length > 0,
    resultsOk: rawResults !== null,
  };
}
