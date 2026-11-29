import type { Briefing, SourceStatus } from "./types";
import { sampleBriefing } from "./sampleData";
import { fetchMarketSnapshot, type Keys } from "./market";
import { buildMacro, buildMarkets } from "./rules";
import { buildCalendar } from "./calendarBuild";
import { buildNews } from "./newsBuild";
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
  { id: "finnhub", name: "Finnhub (US prices, sectors, earnings, news)", delay: "Latest US price; no pre-market on free plan" },
  { id: "fmp", name: "Financial Modeling Prep (indices, FX, commodities, calendars)", delay: "Free plan: delayed / end-of-day" },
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

export async function buildBriefing(): Promise<Briefing> {
  const sample = sampleBriefing();
  const keys = readKeys();
  if (isSampleMode(keys)) return sample;

  try {
    const rec = new Recorder();
    const [snap, calendar, news] = await Promise.all([
      fetchMarketSnapshot(keys, rec),
      buildCalendar(keys, rec).catch(() => null),
      buildNews(keys, rec).catch(() => null),
    ]);
    const macro = buildMacro(snap);
    const markets = buildMarkets(snap);

    const brief: Briefing = {
      ...sample,
      generatedAt: new Date().toISOString(),
      macro: { ...(macro ?? { ...sample.macro, sample: true }), news: news?.newsOk ? news.macro : undefined },
      markets: { ...(markets ?? { ...sample.markets, sample: true }), news: news?.newsOk ? news.markets : undefined },
      // Stock shortlist arrives in Stage 5; company news and earnings results are live now.
      stocks: {
        ...sample.stocks,
        sample: true,
        news: news?.newsOk ? news.stocks : undefined,
        results: news?.resultsOk ? news.results : undefined,
      },
      calendar: calendar ?? { ...sample.calendar, sample: true },
      sources: [
        ...providerStatus(keys, rec),
        { name: "Stock shortlist", state: "off", sample: true, delay: "Sample data until Stage 5" },
      ],
    };
    brief.sampleMode = !macro && !markets && !calendar && !news?.newsOk && !news?.resultsOk;
    return brief;
  } catch (err) {
    // Never let a failure break the page: fall back to sample data.
    sample.sources.push({ name: "Briefing builder", state: "failed", sample: true, delay: "-", detail: err instanceof Error ? err.message : "unknown error" });
    return sample;
  }
}
