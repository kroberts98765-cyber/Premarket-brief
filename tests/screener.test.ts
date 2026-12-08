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
