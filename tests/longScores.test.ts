import { describe, expect, it } from "vitest";
import { percentiles, scoreAll, scoreWord, type ScoreInput } from "@/lib/longScores";
import type { TickerStats } from "@/lib/store/stats";

const st = (symbol: string, over: Partial<TickerStats> = {}): TickerStats => ({
  symbol, name: symbol, kind: "stock", price: 100, changePct: 0, dataAsOf: "2026-12-08", marketCap: null, avg200: 100, ret1y: 0, ret6m: 0, ret3m: 0, ...over,
});

/** n stocks in one sector, the i-th one better on everything as i grows. */
function ladder(n: number, sector = "Tech"): ScoreInput[] {
  return Array.from({ length: n }, (_, i) => ({
    symbol: `${sector[0]}${i}`,
    sector,
    stats: st(`${sector[0]}${i}`, { ret1y: i, ret6m: i, ret3m: i, price: 100 + i }),
    metric: {
      peTTM: 40 - i, pbAnnual: 20 - i * 0.5, psTTM: 15 - i * 0.3,
      roeTTM: i, netProfitMarginTTM: i, "totalDebt/totalEquityQuarterly": 3 - i * 0.1,
      revenueGrowthTTMYoy: i, epsGrowthTTMYoy: i, revenueGrowth3Y: i, epsGrowth3Y: i, beta: 1,
    },
  }));
}

describe("Long-term scores", () => {
  it("percentiles rank 0–100 with ties sharing a rank", () => {
    expect(percentiles([10, 20, 30])).toEqual([0, 50, 100]);
    expect(percentiles([5, 5, 9])).toEqual([25, 25, 100]);
    expect(percentiles([7])).toEqual([50]);
  });

  it("better figures give higher scores; the best is near 100, the worst near 0", () => {
    const s = scoreAll(ladder(20));
    expect(s.get("T19")).toMatchObject({ value: 100, quality: 100, growth: 100, momentum: 100, overall: 100, risk: "Medium" });
    expect(s.get("T0")).toMatchObject({ value: 0, quality: 0, overall: 0 });
    expect(s.get("T10")!.overall).toBeGreaterThan(45);
    expect(s.get("T10")!.peers).toBe("Tech");
  });

  it("Value is judged within the sector; small sectors fall back to the whole market", () => {
    const big = ladder(15, "Tech");
    const small = ladder(3, "Utilities");
    const s = scoreAll([...big, ...small]);
    expect(s.get("T14")!.value).toBe(100);
    expect(s.get("U0")!.peers).toBe("the S&P 500");
  });

  it("loss-makers rank lowest on P/E, missing figures give '–', ETFs aren't scored", () => {
    const xs = ladder(14);
    xs[13].metric = { ...xs[13].metric, peTTM: -5 };
    xs.push({ symbol: "BARE", sector: "Tech", stats: st("BARE", { ret1y: undefined, ret6m: undefined, ret3m: undefined, avg200: undefined }), metric: null });
    xs.push({ symbol: "SPY", sector: "", stats: st("SPY", { kind: "etf" }), metric: { peTTM: 20 } });
    const s = scoreAll(xs);
    expect(s.get("T13")!.reasons.value).toMatch(/loss/);
    expect(s.get("BARE")).toMatchObject({ value: null, quality: null, growth: null, momentum: null, overall: null, risk: null });
    expect(s.has("SPY")).toBe(false);
  });

  it("writes plain-English reasons", () => {
    const s = scoreAll(ladder(20)).get("T15")!;
    expect(s.reasons.value).toMatch(/^P\/E 25 vs about 31 typical in Tech: cheaper than most of its sector\.$/);
    expect(s.reasons.quality).toMatch(/Keeps 15¢ of each \$1 of sales as profit, makes 15% a year on its owners' money, has moderate debt\./);
    expect(s.reasons.growth).toBe("Sales +15% and profit per share +15% on a year ago.");
    expect(s.reasons.momentum).toMatch(/above its 200-day average/);
    expect(scoreWord(75)).toBe("Strong");
    expect(scoreWord(null)).toBe("n/a");
  });
});
