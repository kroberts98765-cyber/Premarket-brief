import { afterEach, describe, expect, it, vi } from "vitest";
import { buildNews, classify, pickNews, pickResults, toResult } from "@/lib/newsBuild";
import { Recorder } from "@/lib/sources/http";
import type { RawNews } from "@/lib/sources/news";

const NOW = new Date("2026-11-30T07:00:00Z");
const t = (hoursAgo: number) => Math.floor(NOW.getTime() / 1000 - hoursAgo * 3600);
const n = (headline: string, hoursAgo = 2, extra: Partial<RawNews> = {}): RawNews => ({ headline, source: "Reuters", datetime: t(hoursAgo), url: "https://example.com/a", ...extra });
const WL = ["NVDA", "AAPL"];
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

afterEach(() => vi.unstubAllGlobals());

describe("News keyword rules", () => {
  it("keeps market-moving headlines and puts them on the right card", () => {
    expect(classify(n("Fed's Powell signals rate cut in December"), WL, NOW)).toMatchObject({ card: "macro", tags: ["Rates"] });
    expect(classify(n("UK inflation falls more than expected"), WL, NOW)!.card).toBe("macro");
    expect(classify(n("Pfizer agrees to buy biotech for $10 billion"), WL, NOW)).toMatchObject({ card: "markets", tags: ["M&A"] });
    expect(classify(n("Goldman upgrades Salesforce to buy"), WL, NOW)).toMatchObject({ card: "stocks", tags: ["Upgrade"] });
  });

  it("drops headlines with no market-moving keyword", () => {
    expect(classify(n("Celebrity chef opens new restaurant in London"), WL, NOW)).toBeNull();
  });

  it("drops clickbait even if it mentions earnings", () => {
    expect(classify(n("3 best stocks to buy now before earnings"), WL, NOW)).toBeNull();
    expect(classify(n("Is it time to buy Nvidia? Motley Fool on earnings"), WL, NOW)).toBeNull();
  });

  it("keeps any watchlist company news and tags the ticker", () => {
    const c = classify(n("Nvidia CEO visits Taiwan suppliers", 3, { symbol: "NVDA" }), WL, NOW)!;
    expect(c).toMatchObject({ card: "stocks", watchlist: true });
    expect(c.tags[0]).toBe("NVDA");
  });

  it("ignores headlines older than 48 hours", () => {
    expect(classify(n("Fed raises interest rates", 50), WL, NOW)).toBeNull();
  });

  it("rejects non-http links", () => {
    expect(classify(n("Fed raises interest rates", 1, { url: "javascript:alert(1)" }), WL, NOW)!.url).toBeUndefined();
  });
});

describe("Picking the top 5", () => {
  it("de-duplicates, caps each card at 5, and shows newest first", () => {
    const raw: RawNews[] = [
      n("Treasury yields jump after jobs report", 1),
      n("Treasury yields jump after jobs report!", 1.5), // duplicate
      n("Fed minutes show officials split on rate cuts", 2),
      n("ECB holds rates steady", 3),
      n("Bank of England warns on inflation", 4),
      n("US GDP revised higher", 5),
      n("China tariffs threat rattles economy outlook", 6),
      n("Recession fears ease as consumer confidence rises", 7),
    ];
    const p = pickNews(raw, WL, NOW);
    expect(p.macro).toHaveLength(5);
    expect(p.macro.filter((x) => x.headline.startsWith("Treasury yields jump"))).toHaveLength(1);
    const times = p.macro.map((x) => x.datetime);
    expect([...times].sort().reverse()).toEqual(times);
  });

  it("ranks watchlist news above general company news", () => {
    const raw = [n("Morgan Stanley upgrades Ford", 1), n("Apple supplier update", 5, { symbol: "AAPL" })];
    const stocks = pickNews(raw, WL, NOW).stocks;
    expect(stocks.map((s) => s.headline)).toContain("Apple supplier update");
  });
});

describe("Earnings results rules", () => {
  it("beat / miss / in line vs the EPS estimate", () => {
    expect(toResult({ symbol: "CRM", date: "2026-11-25", epsActual: 3.6, epsEstimate: 3.47, revenueActual: 11.8e9, revenueEstimate: 11.6e9 }, WL)).toMatchObject({
      verdict: "beat",
      summary: "EPS $3.60 vs $3.47 est. (+3.7%) · Revenue $11.8bn vs $11.6bn est. (in line)",
    });
    expect(toResult({ symbol: "X", date: "2026-11-25", epsActual: 0.9, epsEstimate: 1.0 }, WL)!.verdict).toBe("miss");
    expect(toResult({ symbol: "X", date: "2026-11-25", epsActual: 1.01, epsEstimate: 1.0 }, WL)!.verdict).toBe("in line");
    expect(toResult({ symbol: "X", date: "2026-11-25", epsActual: 1.0 }, WL)!.verdict).toBe("no estimate");
    expect(toResult({ symbol: "X", date: "2026-11-25", epsActual: null, epsEstimate: 1 }, WL)).toBeNull();
  });

  it("only large companies and watchlist, watchlist first, max 5", () => {
    const raw = [
      { symbol: "TINY", date: "2026-11-28", epsActual: 1, epsEstimate: 1 },
      { symbol: "NVDA", date: "2026-11-20", epsActual: 1.3, epsEstimate: 1.2 },
      ...["CRM", "WMT", "HD", "LOW", "TGT", "DIS"].map((s, i) => ({ symbol: s, date: `2026-11-2${i}`, epsActual: 1, epsEstimate: 1 })),
    ];
    const r = pickResults(raw, WL);
    expect(r).toHaveLength(5);
    expect(r.map((x) => x.symbol)).toContain("NVDA");
    expect(r.map((x) => x.symbol)).not.toContain("TINY");
  });
});

describe("buildNews with fake Finnhub", () => {
  it("combines market news, watchlist company news and recent results", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("/news?category=general")) return json([{ headline: "Fed's Powell hints at rate cut", source: "CNBC", datetime: t(1), url: "https://x.com/1" }, { headline: "Celebrity gossip", source: "X", datetime: t(1) }]);
      if (url.includes("company-news") && url.includes("symbol=NVDA")) return json([{ headline: "Nvidia downgraded at Citi", source: "Bloomberg", datetime: t(2), related: "NVDA", url: "https://x.com/2" }]);
      if (url.includes("company-news")) return json([]);
      if (url.includes("calendar/earnings")) return json({ earningsCalendar: [{ symbol: "CRM", date: "2026-11-25", epsActual: 3.6, epsEstimate: 3.47, revenueActual: 11.8e9, revenueEstimate: 11.6e9 }] });
      return new Response("no", { status: 404 });
    }));
    const b = await buildNews({ finnhub: "k" }, new Recorder(), NOW, WL);
    expect(b.newsOk).toBe(true);
    expect(b.macro.map((x) => x.headline)).toEqual(["Fed's Powell hints at rate cut"]);
    expect(b.stocks[0]).toMatchObject({ headline: "Nvidia downgraded at Citi", watchlist: true, tags: ["NVDA", "Downgrade"] });
    expect(b.results[0]).toMatchObject({ symbol: "CRM", verdict: "beat" });
  });

  it("reports unavailable (not empty) when Finnhub is down", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("down"); }));
    const b = await buildNews({ finnhub: "k" }, new Recorder(), NOW, WL);
    expect(b.newsOk).toBe(false);
    expect(b.resultsOk).toBe(false);
  });
});

describe("Real-world mistakes from the first live run (29 Nov)", () => {
  const nv = (h: string) => n(h, 3, { symbol: "NVDA", related: "NVDA" });
  it("drops teaser/opinion headlines even when tagged to a watchlist stock", () => {
    expect(classify(nv("The Federal Reserve Just Exposed a Major Problem with the AI Boom. Is This the Knock-Out Punch Wall Street Feared?"), ["NVDA"], NOW)).toBeNull();
  });
  it("does not file a general story as NVDA company news when Nvidia isn't in the headline", () => {
    const c = classify(nv('New Inflation Data Brings Worrisome News to President Donald Trump\'s Economy and the AI-Fueled Stock Market'), ["NVDA"], NOW)!;
    expect(c.card).toBe("macro");
    expect(c.tags).not.toContain("NVDA");
    expect(c.watchlist).toBeUndefined();
  });
  it("does not tag a Marvell story as AMD", () => {
    const c = classify(n("Marvell Stock Heads Into Tuesday’s Earnings on Pace for Its Worst November Since 2000", 3, { symbol: "AMD" }), ["AMD"], NOW);
    expect(c?.tags ?? []).not.toContain("AMD");
  });
  it("'Apple to outperform' in a market outlook is not an analyst upgrade or company guidance", () => {
    const c = classify(n("2027 smartphone market outlook: Apple to outperform as shipments fall 5%", 3, { symbol: "AAPL" }), ["AAPL"], NOW)!;
    expect(c.tags).toEqual(["AAPL"]);
  });
  it("still recognises real analyst and guidance headlines", () => {
    expect(classify(n("Citi downgrades Nvidia to neutral, cuts price target"), ["NVDA"], NOW)!.tags).toEqual(["NVDA", "Downgrade"]);
    expect(classify(n("Walmart raises full-year outlook after strong holiday sales"), [], NOW)!.tags).toContain("Guidance");
    expect(classify(n("Morgan Stanley upgrades Ford to overweight"), [], NOW)!.tags).toContain("Upgrade");
  });
});

describe("Ticker matching", () => {
  it("matches tickers as whole words and known names", async () => {
    const { mentions } = await import("@/lib/newsBuild");
    expect(mentions("NVDA slides after report", "NVDA")).toBe(true);
    expect(mentions("Nvidia slides after report", "NVDA")).toBe(true);
    expect(mentions("Advantage for chipmakers", "AMD")).toBe(false);
    expect(mentions("Shares of $AMD jump", "AMD")).toBe(true);
    expect(mentions("Meta unveils new glasses", "META")).toBe(true);
  });
});

describe("Rates tag", () => {
  it("only fires on market yields, not a company's bond yield", () => {
    const c = classify(n("CoreWeave Can Borrow at About 7% Against Meta’s Contract. Its Unsecured Bonds Yield Nearly 18%", 3, { symbol: "META" }), ["META"], NOW)!;
    expect(c.tags).not.toContain("Rates");
    expect(classify(n("Treasury yields jump after jobs data"), [], NOW)!.tags).toContain("Rates");
    expect(classify(n("Yields rise as traders trim rate-cut bets"), [], NOW)!.tags).toContain("Rates");
  });
});
