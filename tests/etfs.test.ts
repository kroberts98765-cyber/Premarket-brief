import { afterEach, describe, expect, it, vi } from "vitest";
import { buildEtfSection, cleanTickers, summarise, toRow } from "@/lib/etfBuild";
import { Recorder } from "@/lib/sources/http";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Long-term row rules", () => {
  it("index above both averages and close to its high = uptrend, near 52-week high", () => {
    const r = toRow({ symbol: "^GSPC", name: "S&P 500" }, { price: 5500, changePct: 0.4, yearHigh: 5600, yearLow: 4600, avg50: 5400, avg200: 5200 }, "FMP · delayed");
    expect(r.trend).toBe("Uptrend");
    expect(r.view).toBe("Uptrend, near its 52-week high");
    expect(r.vs200).toBeCloseTo(5.77, 1);
    expect(r.rangePct).toBeCloseTo(90, 0);
  });

  it("ETF with falling 6- and 12-month returns near its low = downtrend", () => {
    const r = toRow({ symbol: "TLT", name: "US long-term Treasuries" }, { price: 87, changePct: -0.3, yearHigh: 101, yearLow: 86, ret26w: -4, ret52w: -8 }, "Finnhub");
    expect(r.trend).toBe("Downtrend");
    expect(r.view).toBe("Downtrend, near its 52-week low (14% below its high)");
  });

  it("signals that disagree = mixed; mid-range shows distance from high", () => {
    const r = toRow({ symbol: "X", name: "X" }, { price: 90, changePct: 0, yearHigh: 100, yearLow: 70, ret26w: -2, ret52w: 6 }, "Finnhub");
    expect(r.trend).toBe("Mixed");
    expect(r.view).toBe("Mixed trend, 10% below its 52-week high");
  });

  it("no data = unavailable row, with a 'loading' hint when rate-limited", () => {
    expect(toRow({ symbol: "Q", name: "Q" }, null, "Finnhub").available).toBe(false);
    expect(toRow({ symbol: "Q", name: "Q" }, null, "Finnhub", true).view).toMatch(/Loading/);
  });

  it("never uses buy/sell wording", () => {
    const rows = [
      toRow({ symbol: "A", name: "A" }, { price: 99.9, changePct: 1, yearHigh: 100, yearLow: 50, ret26w: 10, ret52w: 30 }, "s"),
      toRow({ symbol: "B", name: "B" }, { price: 50.5, changePct: -1, yearHigh: 100, yearLow: 50, ret26w: -10, ret52w: -30 }, "s"),
    ];
    expect(JSON.stringify(rows).toLowerCase()).not.toMatch(/\b(buy|sell)\b/);
  });
});

describe("Section summary", () => {
  it("headline counts uptrends and names the strongest over 1 year; notes add context", () => {
    const row = (symbol: string, name: string, f: Parameters<typeof toRow>[1]) => toRow({ symbol, name }, f, "s");
    const groups = [
      { id: "indices", title: "Global indices", rows: [row("^GSPC", "S&P 500", { price: 5500, changePct: 0, yearHigh: 5600, yearLow: 4600, avg50: 5400, avg200: 5200 })] },
      {
        id: "etfs",
        title: "ETFs",
        rows: [
          row("SPY", "S&P 500", { price: 546, changePct: 0, ret26w: 10, ret52w: 20 }),
          row("IWM", "Russell 2000 (small caps)", { price: 200, changePct: 0, ret26w: 2, ret52w: 5 }),
          row("TLT", "US long-term Treasuries", { price: 90, changePct: 0, ret26w: -4, ret52w: -8 }),
          row("GLD", "Gold", { price: 220, changePct: 0, ret26w: 15, ret52w: 28 }),
          row("VGK", "Europe", { price: 70, changePct: 0, ret26w: 8, ret52w: 12 }),
          row("EWJ", "Japan", { price: 70, changePct: 0, ret26w: 3, ret52w: 6 }),
          row("FXI", "China large caps", { price: 30, changePct: 0, ret26w: -5, ret52w: -2 }),
        ],
      },
    ];
    const s = summarise(groups);
    expect(s.headline).toBe("6 of 8 in uptrends · strongest over 1 year: Gold +28%");
    expect(s.tone).toBe("positive");
    expect(s.notes.join(" ")).toContain("S&P 500 is 5.8% above its 200-day average: long-term uptrend intact.");
    expect(s.notes.join(" ")).toContain("Small caps lagging the S&P 500 over 6 months");
    expect(s.notes.join(" ")).toContain("Long-term Treasuries down 8% over 1 year");
    expect(s.notes.join(" ")).toContain("Gold up 28% over 1 year");
    expect(s.notes.join(" ")).toContain("Regions over 6 months: Europe strongest (+8.0%), China large caps weakest (−5.0%).");
  });
});

describe("Fetching with fake providers", () => {
  function fake(url: string, opts: { finnhub429After?: number; counter?: { n: number } } = {}): Response {
    const u = new URL(url);
    if (u.hostname === "financialmodelingprep.com") {
      const sym = u.searchParams.get("symbol")!;
      if (sym === "^N225" || sym === "^FTMC") return new Response("Premium", { status: 402 });
      return json([{ symbol: sym, price: 100, changePercentage: 0.5, change: 0.5, yearHigh: 110, yearLow: 80, priceAvg50: 98, priceAvg200: 95 }]);
    }
    if (u.hostname === "finnhub.io") {
      if (opts.counter) {
        opts.counter.n++;
        if (opts.finnhub429After != null && opts.counter.n > opts.finnhub429After) return new Response("slow down", { status: 429 });
      }
      if (u.pathname.endsWith("/quote")) return json({ c: 50, d: 0.5, dp: 1, pc: 49.5, t: 1764400000 });
      if (u.pathname.endsWith("/stock/metric"))
        return json({ metric: { "52WeekHigh": 55, "52WeekLow": 40, "13WeekPriceReturnDaily": 3, "26WeekPriceReturnDaily": 6, "52WeekPriceReturnDaily": 12, yearToDatePriceReturnDaily: 9 } });
    }
    return new Response("no", { status: 404 });
  }

  it("uses FMP for indices, an ETF stand-in when FMP lacks one, and adds My ETFs", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => fake(url)));
    const s = await buildEtfSection({ fmp: "k", finnhub: "k" }, ["VOO"]);
    const idx = s.groups.find((g) => g.id === "indices")!.rows;
    expect(idx.find((r) => r.symbol === "^GSPC")).toMatchObject({ source: "FMP · delayed", trend: "Uptrend" });
    expect(idx.find((r) => r.symbol === "^N225")!.source).toBe("Finnhub · EWJ stand-in");
    expect(idx.find((r) => r.symbol === "^FTMC")!.available).toBe(false); // no stand-in for the FTSE 250
    const mine = s.groups.find((g) => g.id === "mine")!;
    expect(mine.rows[0]).toMatchObject({ symbol: "VOO", ret1y: 12, ytd: 9, trend: "Uptrend" });
    expect(s.sample).toBeUndefined();
    expect(JSON.stringify(s)).not.toMatch(/token=|apikey=/);
  });

  it("stops sending requests when Finnhub says 'slow down', and marks rows as still loading", async () => {
    const counter = { n: 0 };
    vi.stubGlobal("fetch", vi.fn(async (url: string) => fake(url, { finnhub429After: 10, counter })));
    const rec = new Recorder();
    const s = await buildEtfSection({ fmp: "k", finnhub: "k" }, [], rec);
    const pending = s.groups.flatMap((g) => g.rows).filter((r) => r.pending);
    expect(pending.length).toBeGreaterThan(0);
    expect(s.notes[0]).toMatch(/still loading/);
    expect(counter.n).toBeLessThan(25); // gave up early instead of hammering the API
  });

  it("shows clearly-marked sample data with no keys", async () => {
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    const s = await buildEtfSection({}, []);
    expect(s.sample).toBe(true);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("My ETFs input", () => {
  it("cleans tickers and enforces the maximum", () => {
    expect(cleanTickers("voo, vti,,bad!!,VOO", 15)).toEqual(["VOO", "VTI"]);
    expect(cleanTickers(Array.from({ length: 20 }, (_, i) => `T${i}`).join(","), 15)).toHaveLength(15);
  });
});

describe("Note wording from the first live run (30 Nov)", () => {
  const row = (symbol: string, name: string, f: Parameters<typeof toRow>[1]) => toRow({ symbol, name }, f, "s");
  it("S&P right at its 200-day average reads as 'being tested', not 'intact'", () => {
    const s = summarise([{ id: "i", title: "i", rows: [row("^GSPC", "S&P 500", { price: 7356, changePct: 0.8, avg50: 7600, avg200: 7355 })] }]);
    expect(s.notes[0]).toBe("S&P 500 is right at its 200-day average (+0.0%): the long-term trend is being tested.");
  });
  it("when every region is down, it says so instead of calling a fall 'strongest'", () => {
    const regions = [["EWU", "United Kingdom", -1.2], ["VGK", "Europe", -4], ["EEM", "Emerging markets", -15.1]] as const;
    const s = summarise([{ id: "r", title: "r", rows: regions.map(([sym, n, r6]) => row(sym, n, { price: 1, changePct: 0, ret26w: r6, ret52w: 1 })) }]);
    expect(s.notes.at(-1)).toBe("Regions over 6 months: all down; United Kingdom held up best (−1.2%), Emerging markets fell most (−15.1%).");
  });
});
