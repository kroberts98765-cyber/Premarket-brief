import { describe, expect, it } from "vitest";
import { buildMacro, buildMarkets } from "@/lib/rules";
import type { MarketSnapshot } from "@/lib/market";
import type { Quote } from "@/lib/sources/quotes";

const q = (price: number, change: number, changePct: number, provider: Quote["provider"] = "fred"): Quote => ({ price, change, changePct, provider, asOf: "2026-11-27" });

describe("Macro headline rules", () => {
  it("yields up + dollar up + VIX elevated = risk-off", () => {
    const snap: MarketSnapshot = { quotes: { us10y: q(4.4, 0.06, 1.4), dxy: q(105, 0.5, 0.5, "finnhub"), vix: q(22, 1.5, 7) }, sectors: [] };
    const m = buildMacro(snap)!;
    expect(m.headline).toBe("Yields rising, dollar strong: risk-off tone");
    expect(m.tone).toBe("negative");
    expect(m.items.find((i) => i.label === "US 10-year yield")?.note).toBe("+6 bp");
    expect(m.notes!.some((n) => n.includes("elevated"))).toBe(true);
  });

  it("yields down + dollar weak + VIX falling = risk-on", () => {
    const snap: MarketSnapshot = { quotes: { us10y: q(4.1, -0.05, -1.2), dxy: q(103, -0.4, -0.4), vix: q(14, -1.2, -8) }, sectors: [] };
    const m = buildMacro(snap)!;
    expect(m.headline).toBe("Yields falling, dollar weak: risk-on tone");
    expect(m.tone).toBe("positive");
  });

  it("small moves = steady/flat, mixed tone", () => {
    const snap: MarketSnapshot = { quotes: { us10y: q(4.2, 0.01, 0.2), dxy: q(104, 0.1, 0.1), vix: q(16, 0.2, 1) }, sectors: [] };
    expect(buildMacro(snap)!.headline).toBe("Yields steady, dollar flat: mixed tone");
  });

  it("returns null when no macro data at all", () => {
    expect(buildMacro({ quotes: {}, sectors: [] })).toBeNull();
  });

  it("missing tiles show n/a rather than crashing", () => {
    const m = buildMacro({ quotes: { us10y: q(4.2, 0.05, 1) }, sectors: [] })!;
    expect(m.items.find((i) => i.label === "Gold")?.value).toBe("n/a");
  });
});

describe("Markets headline rules", () => {
  it("names leader and laggard and spots defensive rotation", () => {
    const snap: MarketSnapshot = {
      quotes: { spx: q(5400, -30, -0.6, "finnhub"), ftse: q(8200, 10, 0.1, "fmp") },
      sectors: [
        { symbol: "XLU", name: "Utilities", changePct: 0.8 },
        { symbol: "XLP", name: "Consumer Staples", changePct: 0.5 },
        { symbol: "XLK", name: "Technology", changePct: 0.1 },
        { symbol: "XLE", name: "Energy", changePct: -1.2 },
      ],
    };
    const m = buildMarkets(snap)!;
    expect(m.headline).toBe("US stocks down (S&P -0.6%), FTSE flat; Utilities leading, Energy lagging");
    expect(m.tone).toBe("negative");
    expect(m.notes!.some((n) => n.startsWith("Defensive sectors"))).toBe(true);
  });
});

describe("Tile formatting", () => {
  it("shows two decimals for GBP/USD moves", () => {
    const m = buildMacro({ quotes: { us10y: q(4.2, 0, 0), gbpusd: q(1.3099, -0.0004, -0.03, "fmp") }, sectors: [] })!;
    expect(m.items.find((i) => i.label === "GBP/USD")!.note).toBe("-0.03%");
  });
  it("labels ETF stand-in prices with their ticker", () => {
    const m = buildMacro({ quotes: { dxy: { price: 29.72, change: 0.12, changePct: 0.4, provider: "finnhub", via: "UUP dollar proxy", proxySymbol: "UUP" } }, sectors: [] })!;
    expect(m.items.find((i) => i.label === "Dollar index")!.value).toBe("UUP $29.72");
  });
});
