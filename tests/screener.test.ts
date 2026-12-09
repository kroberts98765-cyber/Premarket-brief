import { describe, expect, it } from "vitest";
import { applyScreen, cardFigure, IDEAS, sortScreen, sparkShape, trendOf, type ScreenRow } from "@/lib/screener";
import { figuresFrom } from "@/lib/screenerBuild";

const row = (s: string, over: Partial<ScreenRow> = {}): ScreenRow => ({
  s, n: `${s} Inc`, k: "stock", g: "Information Technology", price: 100, d1: 0.5, w1: 1, m1: 2, m3: 5, y1: 10, ytd: 8,
  fromHigh: -10, trend: "up", cap: 50_000, pe: 20, dy: 1, growth: 5, margin: 10, beta: 1, o: 50, v: 50, q: 50, gr: 50, mo: 50, risk: "Medium", spark: null, ...over,
});
const none = { kind: "all" as const, group: "", text: "", ideas: [] as string[] };

describe("Screener", () => {
  const rows = [
    row("AAA", { pe: 12, dy: 4 }),
    row("BBB", { fromHigh: -1, growth: 25, cap: 900_000 }),
    row("CCC", { trend: "down", y1: -20, fromHigh: -40, d1: -5, g: "Energy" }),
    row("SPY", { k: "etf", g: "US equity", pe: null, cap: null, growth: null }),
    row("NUL", { pe: null, dy: null, fromHigh: null, trend: null }),
  ];

  it("ideas combine (all must match) and skip tickers with no figure", () => {
    expect(applyScreen(rows, { ...none, ideas: ["cheap"] }).map((r) => r.s)).toEqual(["AAA"]);
    expect(applyScreen(rows, { ...none, ideas: ["beatenDown", "bigMove"] }).map((r) => r.s)).toEqual(["CCC"]);
    expect(applyScreen(rows, { ...none, ideas: ["nearHigh", "growth", "mega"] }).map((r) => r.s)).toEqual(["BBB"]);
    expect(applyScreen(rows, { ...none, ideas: ["uptrend"] }).map((r) => r.s)).toEqual(["AAA", "BBB", "SPY"]);
  });

  it("filters by type, sector and text", () => {
    expect(applyScreen(rows, { ...none, kind: "etf" }).map((r) => r.s)).toEqual(["SPY"]);
    expect(applyScreen(rows, { ...none, group: "Energy" }).map((r) => r.s)).toEqual(["CCC"]);
    expect(applyScreen(rows, { ...none, text: "bb" }).map((r) => r.s)).toEqual(["BBB"]);
    expect(applyScreen(rows, { ...none, text: "inc" })).toHaveLength(5);
  });

  it("sorts with blanks always last", () => {
    expect(sortScreen(rows, "pe", "asc").map((r) => r.s)).toEqual(["AAA", "BBB", "CCC", "NUL", "SPY"]);
    expect(sortScreen(rows, "pe", "desc").at(-1)!.s).toBe("SPY");
    expect(sortScreen(rows, "s", "desc")[0].s).toBe("SPY");
  });

  it("every idea has a plain-English hint; trends and figures parse", () => {
    for (const i of IDEAS) expect(i.hint.length).toBeGreaterThan(10);
    expect(trendOf(110, 100, 90)).toBe("up");
    expect(trendOf(80, 100, 90)).toBe("down");
    expect(trendOf(95, 100, 90)).toBe("mixed");
    expect(trendOf(95)).toBeNull();
    expect(figuresFrom({ peTTM: "23.5", beta: 1.1, currentDividendYieldTTM: "x" })).toMatchObject({ pe: 23.5, beta: 1.1, dy: null });
  });

  it("card price lines are scaled 0–100 and the back figure follows the first matching idea", () => {
    expect(sparkShape([10, 15, 20])).toEqual([0, 50, 100]);
    expect(sparkShape([5, 5])).toEqual([50, 50]);
    expect(sparkShape([7])).toBeNull();
    expect(sparkShape(undefined)).toBeNull();
    expect(cardFigure([])).toBe("y1");
    expect(cardFigure(["topScore", "dividend", "cheap"])).toBe("dy");
    expect(cardFigure(["beatenDown"])).toBe("fromHigh");
  });
});

describe("Shortlist", () => {
  it("picks sound, not-falling stocks per sector, best Overall first, with reasons and flags", async () => {
    const { buildSectors, passes, reasonsFor, flagsFor } = await import("@/lib/shortlist");
    const rows = [
      row("AAA", { o: 80, q: 85, margin: 30, v: 70, pe: 12 }),
      row("BBB", { o: 75, q: 45 }), // weak quality: out
      row("CCC", { o: 90, q: 80, trend: "down" }), // falling: out
      row("DDD", { o: 60, q: 60, risk: "High", beta: 1.6 }),
      row("EEE", { o: null, q: 90 }), // no overall score: out
      row("XLK", { k: "etf", g: "Technology ETF" }),
      row("ENR", { g: "Energy", o: 55, q: 55 }),
      row("LOW", { o: 54, q: 90 }), // overall below 55: out
    ];
    expect(passes(rows[1])).toBe(false);
    expect(passes(rows[2])).toBe(false);
    const out = buildSectors(rows, new Map([["AAA", "2026-12-12"], ["DDD", "2027-02-01"]]), "2026-12-09");
    const tech = out.find((s) => s.sector === "Information Technology")!;
    expect(tech.picks.map((p) => p.row.s)).toEqual(["AAA", "DDD"]);
    expect(tech.etf?.s).toBe("XLK");
    expect(tech).toMatchObject({ scored: 5, passed: 2 });
    expect(tech.picks[0].earnings).toBe("2026-12-12");
    expect(tech.picks[0].flags[0]).toMatch(/Results due in 3 days/);
    expect(tech.picks[1].earnings).toBeUndefined();
    expect(out.map((s) => s.sector)).toEqual(["Energy", "Information Technology"]);
    expect(reasonsFor(rows[0])).toEqual(["Very profitable for its sector (keeps 30¢ of each $1 of sales)", "Cheap for its sector (P/E 12.0)"]);
    expect(flagsFor(rows[3], undefined, "2026-12-09")).toContain("Higher risk: tends to move 1.6× as much as the market");
  });
});

describe("Carousel ring", () => {
  it("puts the other cards on both sides, wrapping round", async () => {
    const { ringOffset } = await import("@/components/Carousel");
    expect([0, 1, 2, 3, 4].map((i) => ringOffset(i, 0, 5))).toEqual([0, 1, 2, -2, -1]);
    expect([0, 1, 2].map((i) => ringOffset(i, 0, 3))).toEqual([0, 1, -1]);
    expect([0, 1, 2, 3, 4].map((i) => ringOffset(i, 4, 5))).toEqual([1, 2, -2, -1, 0]);
  });
  it("flags suspiciously good figures", async () => {
    const { flagsFor } = await import("@/lib/shortlist");
    expect(flagsFor(row("ODD", { pe: 2.7, margin: 81 }), undefined, "2026-12-09")[0]).toMatch(/Unusual figures/);
  });
});
