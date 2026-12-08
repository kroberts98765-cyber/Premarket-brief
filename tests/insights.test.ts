import { describe, expect, it } from "vitest";
import { breadthOf, computeStats, downsample, moversOf, sectorsOf, typicalAsOf, type HistoryRow, type StoredRow } from "@/lib/store/stats";
import { etfsNote, indicesNote, macroMeaning, macroNote, marketsNote, monthChange, sectorsNote } from "@/lib/pageNotes";
import { sampleBriefing } from "@/lib/sampleData";
import { figuresFromStore, toRow } from "@/lib/etfBuild";
import type { Insights } from "@/lib/store/load";
import type { EtfSection } from "@/lib/types";

/** Weekday closes from `from` to `to`, rising by `step` each day. */
function hist(from: string, to: string, start: number, step: number): HistoryRow[] {
  const out: HistoryRow[] = [];
  let p = start;
  for (let d = new Date(`${from}T12:00:00Z`); d <= new Date(`${to}T12:00:00Z`); d = new Date(d.getTime() + 86400_000)) {
    if (d.getUTCDay() === 0 || d.getUTCDay() === 6) continue;
    out.push([d.toISOString().slice(0, 10), p, 1000]);
    p += step;
  }
  return out;
}

const row = (symbol: string, over: Partial<StoredRow> = {}): StoredRow => ({
  symbol,
  name: symbol,
  kind: "stock",
  sector: "Information Technology",
  quote: { price: 115, changePct: 1 },
  history: hist("2025-12-01", "2026-12-07", 100, 0.05),
  market_cap: 1000,
  data_as_of: "2026-12-07",
  ...over,
});

describe("Figures from saved data", () => {
  it("works out returns, 52-week range, averages and a trend line", () => {
    const s = computeStats(row("AAA"))!;
    expect(s.price).toBe(115);
    expect(s.ret1y).toBeGreaterThan(0);
    expect(s.ret1m).toBeGreaterThan(0);
    expect(s.ret1m!).toBeLessThan(s.ret1y!);
    expect(s.yearHigh).toBeGreaterThanOrEqual(115);
    expect(s.yearLow).toBeLessThan(s.yearHigh!);
    expect(s.avg200).toBeLessThan(s.avg50!); // rising prices: short average above long
    expect(s.spark!.length).toBe(40);
    expect(s.ytd).toBeGreaterThan(0);
  });

  it("leaves out returns the history doesn't reach, and copes with no history", () => {
    const short = computeStats(row("B", { history: hist("2026-10-01", "2026-12-07", 100, 0.1) }))!;
    expect(short.ret1m).toBeDefined();
    expect(short.ret1y).toBeUndefined();
    const none = computeStats(row("C", { history: null }))!;
    expect(none.price).toBe(115);
    expect(none.spark).toBeUndefined();
    expect(computeStats(row("D", { history: null, quote: null }))).toBeNull();
    expect(downsample([1, 2, 3, 4, 5], 3)).toEqual([1, 3, 5]);
  });

  it("counts breadth, finds movers and builds sector rows", () => {
    const stocks = [
      computeStats(row("UP1", { quote: { price: 110, changePct: 3 } }))!,
      computeStats(row("UP2", { quote: { price: 110, changePct: 1 }, market_cap: 5000 }))!,
      computeStats(row("DN1", { quote: { price: 60, changePct: -2 }, sector: "Energy" }))!,
      computeStats(row("FL1", { quote: { price: 110, changePct: 0 } }))!,
    ];
    const b = breadthOf(stocks);
    expect(b).toMatchObject({ total: 4, up: 2, down: 1, flat: 1 });
    expect(b.above200).toBe(3); // DN1 at 60 is below its averages
    expect(b.nearLows).toBe(1);
    const m = moversOf(stocks, 2);
    expect(m.up.map((x) => x.symbol)).toEqual(["UP1", "UP2"]);
    expect(m.down.map((x) => x.symbol)).toEqual(["DN1"]);
    const map = new Map(stocks.map((s) => [s.symbol, s]));
    map.set("XLK", computeStats(row("XLK", { kind: "etf", sector: null }))!);
    const tech = sectorsOf(map, stocks).find((r) => r.etf === "XLK")!;
    expect(tech.top[0].symbol).toBe("UP2"); // largest company first
    expect(tech.upShare).toBe(67);
    expect(tech.ret1y).toBeGreaterThan(0);
    expect(typicalAsOf(stocks)).toBe("2026-12-07");
  });

  it("turns saved figures into an ETF row with a trend and trend line, preferring a live price", () => {
    const s = computeStats(row("SPY", { kind: "etf" }))!;
    const r = toRow({ symbol: "SPY", name: "S&P 500" }, figuresFromStore(s, { price: 120, changePct: 0.5 }), "test");
    expect(r.available).toBe(true);
    expect(r.price).toBe(120);
    expect(r.trend).toBe("Uptrend");
    expect(r.spark?.length).toBe(40);
    expect(r.yearHigh).toBe(120);
  });
});

describe("What's happening notes", () => {
  const brief = sampleBriefing(new Date("2026-12-07T08:00:00Z"));
  const ins: Insights = {
    ok: true,
    asOf: "2026-12-04",
    loaded: 500,
    breadth: { total: 500, up: 150, down: 330, flat: 20, withAverages: 500, above50: 200, above200: 180, nearHighs: 12, nearLows: 40 },
    movers: { up: [{ symbol: "AAA", name: "Alpha", changePct: 8, price: 10 }], down: [{ symbol: "ZZZ", name: "Zeta", changePct: -6, price: 10 }] },
    sectors: [
      { etf: "XLK", sector: "Information Technology", ret1w: -2, ret3m: 12, top: [] },
      { etf: "XLU", sector: "Utilities", ret1w: 1, ret3m: -3, top: [] },
      { etf: "XLF", sector: "Financials", ret1w: 0, ret3m: 4, top: [] },
    ],
  };

  it("Markets: index moves, breadth in plain English, and the biggest movers", () => {
    const lines = marketsNote(brief, ins);
    expect(lines.join(" ")).toMatch(/S&P 500 moved/);
    expect(lines.join(" ")).toMatch(/30% of S&P 500 stocks rose.*sell-off/);
    expect(lines.join(" ")).toMatch(/36% of stocks are above their 200-day average: most stocks are in long-term downtrends/);
    expect(lines.join(" ")).toMatch(/Alpha \+8\.0% and Zeta −6\.0%/);
    expect(marketsNote(brief, null).length).toBeGreaterThan(0);
  });

  it("Sectors: today's leader, 3-month leader and a warning when the leader slips", () => {
    const text = sectorsNote(brief, ins).join(" ");
    expect(text).toMatch(/sectors rose today and \d+ fell/);
    expect(text).toMatch(/Over 3 months Technology leads/);
    expect(text).toMatch(/fell −2\.0% this week/);
  });

  it("Macro: overall tone, yields with their monthly move, and what the pound means for a UK investor", () => {
    const pts = (start: number, end: number): [string, number][] => [
      ["2026-11-01", start],
      ["2026-11-05", start],
      ...Array.from({ length: 20 }, (_, i): [string, number] => [`2026-11-${String(10 + i).padStart(2, "0")}`, start + ((end - start) * (i + 1)) / 20]),
      ["2026-12-04", end],
    ];
    const series = [
      { match: "US 10-year", points: pts(4.0, 4.3), source: "t" },
      { match: "GBP/USD", points: pts(1.25, 1.28), source: "t" },
    ];
    const text = macroNote(brief, series).join(" ");
    expect(text).toMatch(/^Overall:/);
    expect(text).toMatch(/up 30 bp over the month/);
    expect(text).toMatch(/pound is up 2\.4% against the dollar/);
    expect(monthChange(series[0].points)!.abs).toBeCloseTo(0.3, 5);
    const vix = brief.macro.items.find((i) => i.label.startsWith("VIX"))!;
    expect(macroMeaning(vix)).toMatch(/Normal levels of worry/);
    expect(macroMeaning({ label: "VIX (fear gauge)", value: "28.1" })).toMatch(/Nervous/);
    expect(macroMeaning({ label: "GBP/USD", value: "1.28" }, series[1])).toMatch(/US holdings are worth slightly less in pounds/);
  });

  it("ETFs and Indices: trend counts, best and worst, highs and lows", () => {
    const etfs: EtfSection = {
      generatedAt: "",
      headline: "",
      tone: "neutral",
      notes: [],
      groups: [
        {
          id: "indices",
          title: "Global indices",
          rows: [
            { symbol: "^GSPC", name: "S&P 500", available: true, trend: "Uptrend", view: "", source: "", fromHighPct: -1, vs200: 5 },
            { symbol: "^N225", name: "Nikkei", available: true, trend: "Downtrend", view: "", source: "", fromHighPct: -12 },
          ],
        },
        {
          id: "core",
          title: "Core",
          rows: [
            { symbol: "SPY", name: "S&P 500 ETF", available: true, trend: "Uptrend", view: "", source: "", ret1m: 2, ret3m: 6 },
            { symbol: "TLT", name: "Treasuries", available: true, trend: "Downtrend", view: "", source: "", ret1m: -3, ret3m: -4 },
          ],
        },
      ],
    };
    expect(indicesNote(etfs).join(" ")).toMatch(/1 of 2 indices are in an uptrend.*near a 52-week high: S&P 500.*Nikkei \(12% below\).*5\.0% above its 200-day/);
    expect(etfsNote(etfs).join(" ")).toMatch(/1 of 2 ETFs.*S&P 500 ETF did best \(\+2\.0%\).*shares \(S&P 500 \+6\.0%\) beat long-term bonds/);
    expect(etfsNote(null)).toEqual(["Loading ETFs…"]);
  });
});

describe("Stand-in figures and news previews", () => {
  it("uses Finnhub's saved key figures while a ticker has no price history", () => {
    const s = computeStats({
      symbol: "XLK",
      name: "Tech",
      kind: "etf",
      quote: { price: 250, changePct: 0.4 },
      history: null,
      metric: { "5DayPriceReturnDaily": 1.2, "13WeekPriceReturnDaily": 6.5, "52WeekPriceReturnDaily": 21, "52WeekHigh": 260, "52WeekLow": 190, "26WeekPriceReturnDaily": "n/a" },
    })!;
    expect(s).toMatchObject({ ret1w: 1.2, ret3m: 6.5, ret1y: 21, yearHigh: 260, yearLow: 190 });
    expect(s.ret1m).toBeUndefined();
    expect(s.ret6m).toBeUndefined();
  });

  it("makes a short, clean preview from the source's summary", async () => {
    const { previewText } = await import("@/lib/newsText");
    expect(previewText("", "Hi")).toBeUndefined();
    expect(previewText("Apple beats estimates on iPhone sales", "Apple beats estimates on iPhone sales")).toBeUndefined();
    expect(previewText("<p>Shares rose&nbsp;3% after the company &amp; its partner said...</p>", "X")).toBe("Shares rose 3% after the company & its partner said...");
    const long = "Word ".repeat(200);
    const p = previewText(long, "X")!;
    expect(p.length).toBeLessThanOrEqual(361);
    expect(p.endsWith("…")).toBe(true);
  });
});
