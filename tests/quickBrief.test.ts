import { describe, expect, it } from "vitest";
import { diffSnapshots, previousSnapshot, quickLines, snapshotOf, type DaySnapshot } from "@/lib/quickBrief";
import { sampleBriefing } from "@/lib/sampleData";
import type { Briefing } from "@/lib/types";

function brief(over: Partial<Briefing> = {}): Briefing {
  const b = sampleBriefing(new Date("2026-12-01T07:00:00Z"));
  return { ...b, sampleMode: false, ...over };
}

describe("Today in 3 lines", () => {
  it("mood from the macro headline, events from the calendar headline, top 3 stocks with bias", () => {
    const b = brief();
    b.macro = { ...b.macro, tone: "negative", headline: "Yields rising, dollar strong: risk-off tone" };
    b.calendar = { ...b.calendar, headline: "Today: US CPI 13:30" };
    b.stocks = { ...b.stocks, today: [
      { ticker: "AMD", name: "AMD", score: 82, reason: "", catalyst: "", bias: "watch" },
      { ticker: "TSLA", name: "Tesla", score: 66, reason: "", catalyst: "", bias: "bullish" },
      { ticker: "NVDA", name: "Nvidia", score: 65, reason: "", catalyst: "", bias: "watch" },
      { ticker: "META", name: "Meta", score: 60, reason: "", catalyst: "", bias: "bullish" },
    ] };
    expect(quickLines(b).map((l) => l.text)).toEqual([
      "Risk-off: yields rising, dollar strong",
      "Today: US CPI 13:30",
      "AMD (watch) · TSLA (bullish) · NVDA (watch)",
    ]);
  });
  it("handles an empty shortlist", () => {
    const b = brief();
    b.stocks = { ...b.stocks, today: [] };
    expect(quickLines(b)[2].text).toBe("No standout stocks right now");
  });
});

describe("Since yesterday", () => {
  const base: DaySnapshot = {
    date: "2026-11-30",
    tone: "mixed",
    stocks: { AMD: "watch", TSLA: "bullish", NVDA: "watch" },
    events: ["2026-12-04|US Non-Farm Payrolls (jobs)"],
    etfTrends: { "^GSPC": { name: "S&P 500", trend: "Mixed" }, GLD: { name: "Gold", trend: "Uptrend" } },
  };

  it("lists mood change, new/dropped stocks, bias flips, ETF trend flips and new events", () => {
    const cur: DaySnapshot = {
      date: "2026-12-01",
      tone: "negative",
      stocks: { AMD: "bullish", NVDA: "watch", MU: "bullish" },
      events: ["2026-12-04|US Non-Farm Payrolls (jobs)", "2026-12-09|Fed (FOMC) rate decision"],
      etfTrends: { "^GSPC": { name: "S&P 500", trend: "Downtrend" }, GLD: { name: "Gold", trend: "Uptrend" } },
    };
    const c = diffSnapshots(base, cur).map((x) => `${x.kind}:${x.text}`);
    expect(c).toEqual([
      "down:Mood: Mixed signals → Risk-off",
      "info:New on today's list: MU",
      "info:Dropped off: TSLA",
      "up:AMD: watch → bullish",
      "down:S&P 500: Mixed → Downtrend",
      "info:New on the calendar: Fed (FOMC) rate decision (Wed 9 Dec)",
    ]);
  });

  it("no changes = empty list", () => {
    expect(diffSnapshots(base, { ...base, date: "2026-12-01" })).toEqual([]);
  });

  it("compares with the most recent earlier day (e.g. Friday on a Monday)", () => {
    const list = [{ ...base, date: "2026-11-26" }, { ...base, date: "2026-11-27" }, { ...base, date: "2026-11-30" }];
    expect(previousSnapshot(list, "2026-11-30")!.date).toBe("2026-11-27");
    expect(previousSnapshot([{ ...base, date: "2026-11-30" }], "2026-11-30")).toBeUndefined();
  });

  it("snapshot uses the briefing's own UK date and keeps only high-impact events", () => {
    const s = snapshotOf(brief({ generatedAt: "2026-12-01T23:30:00Z" }));
    expect(s.date).toBe("2026-12-01");
    expect(s.events.every((e) => e.includes("|"))).toBe(true);
    expect(s.events.some((e) => e.includes("Jobless"))).toBe(false); // Medium impact excluded
  });
});
