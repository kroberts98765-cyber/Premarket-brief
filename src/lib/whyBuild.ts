/**
 * Server side of "Why did it move?": today's biggest movers from the saved data, each with recent company
 * news and results (Finnhub, cached) run through the rules in whyMoved.ts. No FMP calls.
 */
import { toResult } from "@/lib/newsBuild";
import { previewText } from "@/lib/newsText";
import { finnhubEarnings, type RawEarning } from "@/lib/sources/calendar";
import { Recorder } from "@/lib/sources/http";
import { finnhubCompanyNews, type RawNews } from "@/lib/sources/news";
import { loadStore } from "@/lib/store/load";
import { SECTOR_ETF, type TickerStats } from "@/lib/store/stats";
import { readKeys } from "@/lib/system";
import type { NewsItem } from "@/lib/types";
import { explainMove, newsKind, type MoveReason } from "@/lib/whyMoved";

export const WHY = {
  /** Movers shown each way. */
  perSide: 6,
  /** Days of company news to look through. */
  newsDays: 3,
  /** Headlines kept per mover. */
  newsPerMover: 3,
};

export interface MoverCard {
  symbol: string;
  name: string;
  sector?: string;
  price: number;
  changePct: number;
  spark: number[] | null;
  why: MoveReason;
  news: NewsItem[];
}

export interface WhyData {
  ok: boolean;
  problem?: string;
  sample?: boolean;
  /** The US trading day the moves are from. */
  asOf?: string | null;
  market?: { spy: number | null; up: number; down: number };
  risers: MoverCard[];
  fallers: MoverCard[];
  newsKnown: boolean;
}

const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (day: string, n: number) => isoDay(new Date(Date.parse(`${day}T12:00:00Z`) + n * 86400_000));
const safeUrl = (u?: string) => (u && /^https?:\/\//i.test(u) ? u : undefined);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The part of a company name people use in headlines: "Alphabet Inc. (Class A)" → "Alphabet". */
export function shortName(name: string): string {
  const cleaned = name
    .replace(/\(.*?\)/g, "")
    .replace(/\b(inc|corp|corporation|co|company|plc|ltd|limited|holdings?|group|the|class [a-z])\b\.?/gi, "")
    .replace(/[,.]/g, " ")
    .trim();
  return cleaned.split(/\s+/).slice(0, 2).join(" ");
}

/** Is a headline really about this company (named in it), rather than a round-up that tags it? */
export function aboutCompany(headline: string, symbol: string, name: string): boolean {
  if (new RegExp(`(^|[^A-Za-z])\\$?${escape(symbol)}([^A-Za-z]|$)`).test(headline)) return true;
  const first = shortName(name).split(" ")[0];
  return first.length >= 3 && new RegExp(`\\b${escape(first)}`, "i").test(headline);
}

/** Up to N headlines, the ones naming the company first, newest first within each group. */
export function pickHeadlines(raw: RawNews[], symbol: string, name: string, now: Date, n = WHY.newsPerMover): NewsItem[] {
  const fresh = raw.filter((r) => now.getTime() / 1000 - r.datetime < (WHY.newsDays + 1) * 86400 && r.headline.length > 10);
  const seen = new Set<string>();
  const unique = fresh
    .sort((a, b) => b.datetime - a.datetime)
    .filter((r) => {
      const k = r.headline.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 60);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  const named = unique.filter((r) => aboutCompany(r.headline, symbol, name));
  return named.slice(0, n).map((r) => ({
    headline: r.headline,
    source: r.source,
    datetime: new Date(r.datetime * 1000).toISOString(),
    url: safeUrl(r.url),
    summary: previewText(r.summary, r.headline),
    tags: [newsKind(r.headline) ?? "News"],
  }));
}

let cache: { at: number; value: WhyData } | null = null;

export async function buildWhy(now = new Date()): Promise<WhyData> {
  if (cache && now.getTime() - cache.at < 10 * 60_000) return cache.value;
  const snap = await loadStore(now.getTime());
  if (!snap.stats.size) return { ok: false, problem: snap.problem ?? "no saved market data yet: load it on Setup & status", risers: [], fallers: [], newsKnown: false };

  const all = [...snap.stats.values()];
  const stocks = all.filter((s): s is TickerStats & { changePct: number } => s.kind === "stock" && s.changePct != null);
  const dates = stocks.map((s) => s.dataAsOf).filter((d): d is string => !!d).sort();
  const asOf = dates[Math.floor(dates.length / 2)] ?? isoDay(now);
  const sorted = [...stocks].sort((a, b) => b.changePct - a.changePct);
  const risers = sorted.slice(0, WHY.perSide).filter((s) => s.changePct > 0);
  const fallers = sorted.slice(-WHY.perSide).reverse().filter((s) => s.changePct < 0);
  const spy = snap.stats.get("SPY")?.changePct ?? null;
  const etfOf = new Map(Object.entries(SECTOR_ETF).map(([etf, sector]) => [sector, etf]));

  // Results reported in the last few days, and each mover's recent news.
  const key = readKeys().finnhub;
  const rec = new Recorder();
  const results = new Map<string, RawEarning>();
  const news = new Map<string, RawNews[]>();
  let newsKnown = false;
  const movers = [...risers, ...fallers];
  if (snap.sample) {
    sampleNews(movers, now).forEach((v, k) => news.set(k, v));
    const first = movers[0];
    if (first) results.set(first.symbol, { symbol: first.symbol, date: asOf, epsActual: 1.62, epsEstimate: 1.41, revenueActual: 12.4e9, revenueEstimate: 12.1e9 });
    newsKnown = true;
  } else if (key) {
    const from = addDays(asOf, -WHY.newsDays);
    const to = isoDay(now);
    const [earn, ...lists] = await Promise.all([
      finnhubEarnings(key, addDays(asOf, -3), asOf, rec).catch(() => null),
      ...movers.map((m) => finnhubCompanyNews(key, m.symbol, from, to, rec).catch(() => null)),
    ]);
    for (const e of earn ?? []) if (e.epsActual != null && (!results.has(e.symbol) || e.date > results.get(e.symbol)!.date)) results.set(e.symbol, e);
    lists.forEach((l, i) => {
      if (l) {
        newsKnown = true;
        news.set(movers[i].symbol, l);
      }
    });
  }

  const card = (s: TickerStats & { changePct: number }): MoverCard => {
    const etf = s.sector ? etfOf.get(s.sector) : undefined;
    const etfPct = etf ? snap.stats.get(etf)?.changePct : undefined;
    const r = results.get(s.symbol);
    const res = r ? toResult(r, []) : null;
    const items = pickHeadlines(news.get(s.symbol) ?? [], s.symbol, s.name, now);
    const why = explainMove({
      symbol: s.symbol,
      name: s.name,
      sector: s.sector,
      changePct: s.changePct,
      fromHigh: s.yearHigh ? (s.price / Math.max(s.yearHigh, s.price) - 1) * 100 : null,
      sectorEtf: etf && etfPct != null ? { symbol: etf, changePct: etfPct } : null,
      marketPct: spy,
      results: res ? { date: res.date, verdict: res.verdict, summary: res.summary } : null,
      news: items,
    });
    // Put the headline the reason is based on first.
    if (why.keyHeadline) items.sort((a, b) => Number(b.headline === why.keyHeadline) - Number(a.headline === why.keyHeadline));
    return { symbol: s.symbol, name: s.name, sector: s.sector, price: s.price, changePct: s.changePct, spark: s.spark ?? null, why, news: items };
  };

  const value: WhyData = {
    ok: true,
    sample: snap.sample || undefined,
    asOf,
    market: { spy, up: stocks.filter((s) => s.changePct >= 0.05).length, down: stocks.filter((s) => s.changePct <= -0.05).length },
    risers: risers.map(card),
    fallers: fallers.map(card),
    newsKnown,
  };
  cache = { at: now.getTime(), value };
  return value;
}

/** Sample mode: made-up headlines of different kinds so every kind of reason can be seen. */
function sampleNews(movers: TickerStats[], now: Date): Map<string, RawNews[]> {
  const t = Math.floor(now.getTime() / 1000) - 3600 * 5;
  const good = [
    (n: string) => `${n} shares jump after analyst upgrade to Buy, price target raised`,
    (n: string) => `${n} raises full-year outlook on strong demand`,
    (n: string) => `${n} wins multi-year contract with US government`,
    null,
    (n: string) => `${n} agrees to buy rival in $4bn deal`,
    null,
  ];
  const bad = [
    (n: string) => `${n} cuts guidance as costs climb`,
    (n: string) => `${n} faces antitrust probe in Europe`,
    null,
    (n: string) => `${n} downgraded to Sell at Big Bank`,
    (n: string) => `${n} CEO steps down unexpectedly`,
    null,
  ];
  const out = new Map<string, RawNews[]>();
  movers.forEach((m, i) => {
    const make = ((m.changePct ?? 0) >= 0 ? good : bad)[i % 6];
    if (!make) return;
    const n = shortName(m.name);
    out.set(m.symbol, [
      { headline: make(n), source: "Sample News", datetime: t, url: "https://example.com", summary: `Sample preview text about ${n}. This is made-up sample data.` },
      { headline: `What to watch for ${n} this week`, source: "Sample Wire", datetime: t - 7200 },
    ]);
  });
  return out;
}
