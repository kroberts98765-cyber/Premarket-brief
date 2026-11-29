import type { Briefing, SourceStatus } from "./types";
import { sampleBriefing } from "./sampleData";
import { fetchMarketSnapshot, type Keys } from "./market";
import { buildMacro, buildMarkets } from "./rules";
import { buildCalendar } from "./calendarBuild";
import { buildNews, mentions } from "./newsBuild";
import { buildStocks } from "./stocksBuild";
import { DEFAULT_WATCHLIST } from "@/config/calendar";
import { SETTINGS } from "@/config/settings";
import { ukToday } from "./time";
import { Recorder, type Provider } from "./sources/http";

function readKeys(): Keys {
  const clean = (v?: string) => (v && v.trim() ? v.trim() : undefined);
  return {
    finnhub: clean(process.env.FINNHUB_API_KEY),
    fmp: clean(process.env.FMP_API_KEY),
    fred: clean(process.env.FRED_API_KEY),
  };
}

/** True when we should show made-up data instead of calling real APIs. */
export function isSampleMode(keys = readKeys()): boolean {
  if (process.env.SAMPLE_MODE === "true") return true;
  return !keys.finnhub && !keys.fmp && !keys.fred;
}

const PROVIDERS: { id: Provider; name: string; delay: string }[] = [
  { id: "finnhub", name: "Finnhub (US prices, sectors, earnings, news)", delay: "Latest US price (no pre-market prices)" },
  { id: "fmp", name: "Financial Modeling Prep (indices, FX, commodities, calendars)", delay: "Delayed / end-of-day" },
  { id: "fred", name: "FRED (yields, VIX, daily closes, US release dates)", delay: "Previous close, about 1 day behind" },
];

function providerStatus(keys: Keys, rec: Recorder): SourceStatus[] {
  return PROVIDERS.map(({ id, name, delay }) => {
    const s = rec.get(id);
    if (!keys[id]) return { name, state: "off", sample: false, delay, detail: "no key added" };
    // Key is set but every number came from an earlier source in the chain: not a failure.
    if (s.attempts === 0) return { name, state: "off", sample: false, delay, detail: "on standby: backup source, not needed this time" };
    if (s.ok > 0) {
      const failed = s.attempts - s.ok;
      const why = rec.summary(id);
      return { name, state: "ok", sample: false, delay, detail: failed > 0 ? `${failed} of ${s.attempts} requests skipped${why ? `: ${why}` : ""}` : undefined };
    }
    return { name, state: "failed", sample: false, delay, detail: rec.summary(id) ?? "no data returned" };
  });
}

/** Clean up a watchlist sent from the browser: tickers only, max length. */
export function cleanWatchlist(raw?: string | null): string[] {
  if (raw == null) return DEFAULT_WATCHLIST;
  const list = raw
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[A-Z][A-Z0-9.\-]{0,9}$/.test(s));
  return [...new Set(list)].slice(0, SETTINGS.scoring.watchlistMax);
}

export async function buildBriefing(watchlist: string[] = DEFAULT_WATCHLIST): Promise<Briefing> {
  const sample = sampleBriefing();
  const keys = readKeys();
  if (isSampleMode(keys)) return sample;

  try {
    const rec = new Recorder();
    const [snap, calendar, news] = await Promise.all([
      fetchMarketSnapshot(keys, rec),
      buildCalendar(keys, rec, new Date(), watchlist).catch(() => null),
      buildNews(keys, rec, new Date(), watchlist).catch(() => null),
    ]);
    const macro = buildMacro(snap);
    const markets = buildMarkets(snap);

    // Stage 5: score stocks using everything gathered above (top-down: macro → sectors → stocks).
    const calEvents = calendar ? [...calendar.today, ...calendar.thisWeek, ...calendar.next2Weeks] : [];
    const shortlist = await buildStocks(keys, rec, {
      today: ukToday(),
      now: new Date(),
      watchlist,
      sectors: snap.sectors,
      macroTone: macro?.tone ?? "neutral",
      earnings: calEvents.filter((e) => e.kind === "earnings" && e.symbol).map((e) => ({ symbol: e.symbol!, date: e.date, time: e.time })),
      highImpactDates: calEvents.filter((e) => e.kind !== "earnings" && e.impact === "High").map((e) => e.date),
      news: news?.headlines ?? [],
      results: news?.allResults ?? [],
      mentions,
    }).catch(() => null);
    const brief: Briefing = {
      ...sample,
      generatedAt: new Date().toISOString(),
      macro: { ...(macro ?? { ...sample.macro, sample: true }), news: news?.newsOk ? news.macro : undefined },
      markets: { ...(markets ?? { ...sample.markets, sample: true }), news: news?.newsOk ? news.markets : undefined },
      stocks: {
        ...(shortlist ? { headline: shortlist.headline, today: shortlist.today, week: shortlist.week } : { ...sample.stocks, sample: true }),
        news: news?.newsOk ? news.stocks : undefined,
        results: news?.resultsOk ? news.results : undefined,
      },
      calendar: calendar ?? { ...sample.calendar, sample: true },
      sources: [
        ...providerStatus(keys, rec),
        shortlist
          ? { name: `Stock shortlist (${shortlist.scanned} stocks scanned)`, state: "ok" as const, sample: false, delay: "Scored from the data above" }
          : { name: "Stock shortlist", state: "failed" as const, sample: true, delay: "Showing sample stocks", detail: "no stock prices available" },
      ],
    };
    brief.sampleMode = !macro && !markets && !calendar && !news?.newsOk && !news?.resultsOk && !shortlist;
    return brief;
  } catch (err) {
    // Never let a failure break the page: fall back to sample data.
    sample.sources.push({ name: "Briefing builder", state: "failed", sample: true, delay: "-", detail: err instanceof Error ? err.message : "unknown error" });
    return sample;
  }
}
