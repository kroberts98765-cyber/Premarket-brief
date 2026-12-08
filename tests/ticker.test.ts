import { describe, expect, it } from "vitest";
import { bigMoney, earningsFrom, keyFigures, tickerNote, volumeRatio } from "@/lib/tickerDetail";
import type { TickerStats } from "@/lib/store/stats";

const stats = (over: Partial<TickerStats> = {}): TickerStats => ({
  symbol: "AAA", name: "Aaa", kind: "stock", price: 100, changePct: 1.25, dataAsOf: "2026-12-07", marketCap: null,
  avg50: 95, avg200: 90, yearHigh: 101, yearLow: 70, ret1y: 25, ...over,
});

describe("Stock detail page", () => {
  it("explains key figures in plain English", () => {
    const f = keyFigures(
      { marketCapitalization: 3_500_000, peTTM: 35, currentDividendYieldTTM: 0, revenueGrowthTTMYoy: 18, netProfitMarginTTM: 24, "totalDebt/totalEquityQuarterly": 2.6, beta: 1.4 },
      "stock",
    );
    const by = Object.fromEntries(f.map((x) => [x.label, x]));
    expect(by["Company size"].value).toBe("$3.50tn");
    expect(by["P/E ratio"].read).toMatch(/Expensive-looking/);
    expect(by["Dividend yield"].value).toBe("None");
    expect(by["Sales growth"].read).toMatch(/fast/);
    expect(by["Profit margin"].read).toMatch(/24 cents.*very profitable/);
    expect(by["Debt to equity"].read).toMatch(/A lot of debt/);
    expect(by["Beta (swinginess)"].read).toMatch(/1.4×/);
    expect(keyFigures({ peTTM: -4 }, "stock")[0].read).toMatch(/loss/);
  });

  it("shows only fund-relevant figures for ETFs", () => {
    const f = keyFigures({ peTTM: 20, beta: 1, currentDividendYieldTTM: 1.3, marketCapitalization: 500000 }, "etf");
    expect(f.map((x) => x.label)).toEqual(["Dividend yield", "Beta (swinginess)"]);
    expect(keyFigures(null, "stock")).toEqual([]);
  });

  it("writes a 'what's happening' note from the data", () => {
    const lines = tickerNote(
      { kind: "stock", stats: stats(), benchmark: { ret1y: 12 }, volumeRatio: 1.8, nextEarnings: { date: "2026-12-15" } },
      new Date("2026-12-08T12:00:00Z"),
    );
    expect(lines[0]).toBe("Up 1.25% on the day.");
    expect(lines[1]).toMatch(/uptrend/);
    expect(lines[2]).toMatch(/near its highest/);
    expect(lines[3]).toMatch(/Up 25% over the past year, ahead of the S&P 500 \(\+12%\)/);
    expect(lines.join(" ")).toMatch(/busier than usual/);
    expect(lines.join(" ")).toMatch(/Reports results on Tue 15 Dec/);
    const down = tickerNote({ kind: "stock", stats: stats({ price: 80, avg50: 85, avg200: 92, changePct: -2 }) });
    expect(down[1]).toMatch(/downtrend/);
    expect(down[2]).toMatch(/21% below its highest/);
  });

  it("helpers: money, volume and earnings", () => {
    expect(bigMoney(850)).toBe("$850m");
    expect(bigMoney(42_000)).toBe("$42.0bn");
    expect(volumeRatio({ "10DayAverageTradingVolume": 30, "3MonthAverageTradingVolume": 20 })).toBe(1.5);
    const e = earningsFrom([
      { period: "2026-03-31", actual: 1, estimate: 1.1, surprisePercent: -9.1 },
      { period: "2026-09-30", actual: 1.4, estimate: 1.3, surprisePercent: 7.7 },
    ]);
    expect(e[0].period).toBe("2026-09-30");
    expect(earningsFrom("nope")).toEqual([]);
  });
});

describe("About box", () => {
  it("shortens a long description at a sentence end and keeps the full text", async () => {
    const { shortAbout, aboutFrom } = await import("@/lib/tickerDetail");
    const long = "Apple Inc. designs, manufactures, and markets smartphones, personal computers, tablets, wearables, and accessories worldwide. The company offers iPhone, a line of smartphones. It also offers Mac, a line of personal computers. It also provides AppleCare support and cloud services. The company serves consumers and businesses.";
    const a = shortAbout(long);
    expect(a.short.endsWith(".")).toBe(true);
    expect(a.short.length).toBeLessThanOrEqual(280);
    expect(a.full).toBe(long);
    expect(shortAbout("Short one.").full).toBeUndefined();
    const fromFmp = aboutFrom([{ description: long, industry: "Consumer Electronics", website: "https://www.apple.com", fullTimeEmployees: "164000" }], { name: "Apple", kind: "stock" });
    expect(fromFmp).toMatchObject({ industry: "Consumer Electronics", website: "https://www.apple.com", employees: 164000, source: "Financial Modeling Prep" });
    expect(aboutFrom(null, { name: "SPDR S&P 500", kind: "etf", assetClass: "US equity" }).short).toMatch(/exchange-traded fund.*US equity/);
    expect(aboutFrom({ error: "x" }, { name: "Apple", kind: "stock", sector: "Information Technology" }).short).toMatch(/Information Technology sector/);
  });
});
