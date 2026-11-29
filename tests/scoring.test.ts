import { afterEach, describe, expect, it, vi } from "vitest";
import { buildShortlists, scoreStock, type ScoreContext } from "@/lib/scoring";
import { fetchStocks, pickUniverse } from "@/lib/stocksBuild";
import { mentions } from "@/lib/newsBuild";
import { Recorder } from "@/lib/sources/http";
import type { StockData } from "@/lib/sources/stocks";

const NOW = new Date("2026-11-30T07:00:00Z"); // Monday
const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { "content-type": "application/json" } });

function ctx(over: Partial<ScoreContext> = {}): ScoreContext {
  return {
    today: "2026-11-30",
    now: NOW,
    watchlist: [],
    sectors: [
      { symbol: "XLK", name: "Technology", changePct: 1.4 },
      { symbol: "XLY", name: "Consumer Discretionary", changePct: 0.8 },
      { symbol: "XLF", name: "Financials", changePct: 0.3 },
      { symbol: "XLV", name: "Health Care", changePct: -0.2 },
      { symbol: "XLE", name: "Energy", changePct: -1.1 },
      { symbol: "XLU", name: "Utilities", changePct: -1.3 },
    ],
    macroTone: "positive",
    earnings: [],
    highImpactDates: [],
    news: [],
    results: [],
    mentions,
    ...over,
  };
}

const stock = (o: Partial<StockData> & { symbol: string }): StockData => ({ price: 100, changePct: 0, provider: "fmp", ...o });

describe("Scoring rules", () => {
  it("strong move + volume + 52-week high + leading sector + upgrade = high score, bullish", () => {
    const s = scoreStock(
      stock({ symbol: "NVDA", name: "Nvidia", changePct: 3.5, volumeRatio: 1.9, volumeBasis: "today", price: 198, yearHigh: 200, yearLow: 100, sector: "XLK" }),
      ctx({ news: [{ headline: "Citi upgrades Nvidia, raises price target", tags: ["NVDA", "Upgrade"], datetime: "2026-11-30T05:00:00Z", source: "Reuters" }] }),
      "today",
    );
    expect(s.score).toBeGreaterThanOrEqual(80);
    expect(s.bias).toBe("bullish");
    expect(s.catalyst).toBe("Upgrade (Reuters)");
    expect(s.reason).toBe("Up 3.5% on 1.9× normal volume after an upgrade headline; Tech leading (+1.4%); 1% below its 52-week high.");
    expect(s.reason.endsWith(".")).toBe(true);
  });

  it("falling stock near its low in a lagging sector with a downgrade = bearish", () => {
    const s = scoreStock(
      stock({ symbol: "XOM", changePct: -3, price: 101, yearHigh: 130, yearLow: 100, sector: "XLE" }),
      ctx({ macroTone: "negative", news: [{ headline: "Exxon downgraded to underweight", tags: ["Downgrade"], datetime: "2026-11-30T04:00:00Z", source: "Bloomberg" }] }),
      "today",
    );
    expect(s.bias).toBe("bearish");
    expect(s.reason).toContain("Energy lagging");
  });

  it("earnings today with a small move = watch, earnings named as the catalyst", () => {
    const s = scoreStock(stock({ symbol: "CRM", changePct: 0.4, sector: "XLK" }), ctx({ earnings: [{ symbol: "CRM", date: "2026-11-30", time: "After US close" }] }), "today");
    expect(s.bias).toBe("watch");
    expect(s.catalyst).toBe("Earnings today after US close");
    expect(s.reason.toLowerCase()).toContain("reports earnings today");
  });

  it("week list rewards earnings later in the week", () => {
    const c = ctx({ earnings: [{ symbol: "AVGO", date: "2026-12-03", time: "After US close" }] });
    const d = stock({ symbol: "AVGO", changePct: 0.3, sector: "XLK" });
    expect(scoreStock(d, c, "week").score).toBeGreaterThan(scoreStock(d, c, "today").score);
    expect(scoreStock(d, c, "week").catalyst).toMatch(/^Earnings Thu/);
  });

  it("leaves out factors with no data instead of counting them as zero", () => {
    const withAll = scoreStock(stock({ symbol: "A", changePct: 4, volumeRatio: 1, yearHigh: 200, yearLow: 50, sector: "XLK" }), ctx(), "today");
    const missing = scoreStock(stock({ symbol: "A", changePct: 4 }), ctx(), "today");
    expect(missing.breakdown!.map((b) => b.label)).not.toContain("Volume");
    expect(missing.score).toBeGreaterThan(0);
    expect(withAll.breakdown!.find((b) => b.label === "Move")).toBeTruthy();
  });

  it("watchlist adds a flat boost and is shown in the breakdown", () => {
    const d = stock({ symbol: "AMD", changePct: 2, sector: "XLK" });
    const plain = scoreStock(d, ctx(), "today");
    const wl = scoreStock(d, ctx({ watchlist: ["AMD"] }), "today");
    expect(wl.score - plain.score).toBe(10);
    expect(wl.watchlist).toBe(true);
    expect(wl.breakdown!.at(-1)).toEqual({ label: "Watchlist", points: 10 });
  });

  it("rate-sensitive sector gets an events score on a CPI day", () => {
    const s = scoreStock(stock({ symbol: "JPM", changePct: 0.2, sector: "XLF" }), ctx({ highImpactDates: ["2026-11-30"] }), "today");
    expect(s.breakdown!.map((b) => b.label)).toContain("Events");
  });
});

describe("Shortlists", () => {
  it("keeps the top 10 above the minimum score, best first, with compliant wording", () => {
    const stocks = Array.from({ length: 15 }, (_, i) => stock({ symbol: `S${i}`, changePct: 0.3 + i * 0.3, sector: "XLK", volumeRatio: 1 + i / 10 }));
    stocks.push(stock({ symbol: "DULL", changePct: 0 }));
    const r = buildShortlists(stocks, ctx());
    expect(r.today.length).toBeLessThanOrEqual(10);
    expect(r.today.map((s) => s.ticker)).not.toContain("DULL");
    const scores = r.today.map((s) => s.score);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
    expect(r.headline).toMatch(/stocks? with notable activity to monitor today/);
    const text = JSON.stringify(r).toLowerCase();
    expect(text).not.toMatch(/\b(buy|sell)\b/);
  });
});

describe("Universe and data fetching", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("orders watchlist first, then this week's reporters, then mega caps; no duplicates", () => {
    const u = pickUniverse(["amd", "NVDA"], ["CRM", "NVDA"], ["WMT"]);
    expect(u.slice(0, 3)).toEqual(["AMD", "NVDA", "CRM"]);
    expect(new Set(u).size).toBe(u.length);
    expect(u).not.toContain("GOOG"); // GOOGL kept, GOOG skipped
  });

  it("uses one FMP batch call when available", async () => {
    const fetchSpy = vi.fn(async (url: string) =>
      url.includes("batch-quote")
        ? json([{ symbol: "AAPL", name: "Apple Inc.", price: 230, changePercentage: 1.2, volume: 9e7, avgVolume: 6e7, yearHigh: 240, yearLow: 160 }])
        : new Response("no", { status: 404 }),
    );
    vi.stubGlobal("fetch", fetchSpy);
    const d = await fetchStocks(["AAPL"], [], { fmp: "k", finnhub: "k" }, new Recorder());
    expect(d![0]).toMatchObject({ symbol: "AAPL", name: "Apple Inc.", volumeBasis: "today", sector: "XLK" });
    expect(d![0].volumeRatio).toBeCloseTo(1.5);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("falls back to Finnhub (quote + financials) for at most universeMaxFinnhub stocks", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("financialmodelingprep")) return new Response("Premium", { status: 402 });
      if (url.includes("/quote")) return json({ c: 50, d: 1, dp: 2, pc: 49, t: 1764400000 });
      if (url.includes("/stock/metric")) return json({ metric: { "52WeekHigh": 52, "52WeekLow": 30, "10DayAverageTradingVolume": 12, "3MonthAverageTradingVolume": 10 } });
      return new Response("no", { status: 404 });
    }));
    const universe = Array.from({ length: 30 }, (_, i) => `T${i}`);
    const d = await fetchStocks(universe, [], { fmp: "k", finnhub: "k" }, new Recorder());
    expect(d).toHaveLength(16);
    expect(d![0]).toMatchObject({ volumeBasis: "10-day", yearHigh: 52 });
    expect(d![0].volumeRatio).toBeCloseTo(1.2);
  });
});

describe("Reason wording and weekend window", () => {
  it("doesn't pad reasons with 'in the news' when there's something better to say", () => {
    const s = scoreStock(
      stock({ symbol: "AMD", changePct: 4.6, volumeRatio: 1.8, volumeBasis: "10-day", sector: "XLK" }),
      ctx({ news: [{ headline: "AMD shares in focus", tags: ["AMD"], datetime: "2026-11-30T05:00:00Z", source: "Yahoo" }] }),
      "today",
    );
    expect(s.reason).toBe("Up 4.6% on 1.8× usual volume (10-day avg); Tech leading (+1.4%).");
    expect(s.catalyst).toBe("In the news (Yahoo)");
  });

  it("on a Monday, Today still sees Friday's downgrade", () => {
    const friday = "2026-11-27T19:49:00Z"; // ~59 hours before Monday 07:00
    const s = scoreStock(
      stock({ symbol: "NVDA", changePct: 0.8, sector: "XLK" }),
      ctx({ news: [{ headline: "Nvidia slips as S&P weighs downgrade", tags: ["NVDA", "Downgrade"], datetime: friday, source: "Yahoo" }] }),
      "today",
    );
    expect(s.catalyst).toBe("Downgrade (Yahoo)");
  });

  it("on a Wednesday, Today ignores news older than 24 hours", () => {
    const s = scoreStock(
      stock({ symbol: "NVDA", changePct: 0.8, sector: "XLK" }),
      ctx({ today: "2026-12-02", now: new Date("2026-12-02T07:00:00Z"), news: [{ headline: "Nvidia downgraded", tags: ["NVDA", "Downgrade"], datetime: "2026-11-30T19:00:00Z", source: "Yahoo" }] }),
      "today",
    );
    expect(s.catalyst).not.toBe("Downgrade (Yahoo)");
  });
});
