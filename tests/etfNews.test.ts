import { afterEach, describe, expect, it, vi } from "vitest";
import { buildEtfNews, keywordMatch, pickEtfNews } from "@/lib/etfNews";
import { Recorder } from "@/lib/sources/http";
import type { RawNews } from "@/lib/sources/news";

const NOW = new Date("2026-11-30T20:00:00Z");
const ago = (h: number) => Math.floor(NOW.getTime() / 1000 - h * 3600);
const n = (headline: string, h = 2, extra: Partial<RawNews> = {}): RawNews => ({ headline, source: "Reuters", datetime: ago(h), url: "https://x.com/a", ...extra });
const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200 });
afterEach(() => vi.unstubAllGlobals());

describe("Keyword matching", () => {
  it("matches whole words only", () => {
    expect(keywordMatch("Dow closes at record", ["Dow"])).toBe(true);
    expect(keywordMatch("Analyst downgrades Apple", ["Dow"])).toBe(false);
    expect(keywordMatch("Gold hits record high", ["gold"])).toBe(true);
    expect(keywordMatch("Goldman raises target", ["gold"])).toBe(false);
    expect(keywordMatch("Treasuries rally", ["Treasury", "Treasuries"])).toBe(true);
  });
  it("short capitalised keywords must match exactly", () => {
    expect(keywordMatch("UK inflation slows", ["UK"])).toBe(true);
    expect(keywordMatch("Ukraine talks resume", ["UK"])).toBe(false);
    expect(keywordMatch("S&P 500 edges higher", ["S&P"])).toBe(true);
  });
});

describe("Picking a tile's news", () => {
  it("index uses its stand-in ETF's news plus keyword-matched market headlines, newest first, max 5", () => {
    const company = [n("Japan ETF sees record inflows", 30, { symbol: "EWJ" })];
    const market = [
      n("Nikkei jumps as yen weakens", 1),
      n("BOJ signals patience on rate hikes", 5),
      n("Celebrity chef opens restaurant", 3),
      n("Is it time to buy Japan? Here's why", 4), // clickbait
      n("Nikkei hits 3-month high", 200), // older than 7 days
    ];
    const items = pickEtfNews("^N225", company, market, NOW);
    expect(items.map((i) => i.headline)).toEqual(["Nikkei jumps as yen weakens", "BOJ signals patience on rate hikes", "Japan ETF sees record inflows"]);
    expect(items[2].tags[0]).toBe("EWJ");
  });

  it("caps at 5 and removes duplicates", () => {
    const company = Array.from({ length: 8 }, (_, i) => n(`Gold story ${i}`, i + 1, { symbol: "GLD" }));
    company.push(n("Gold story 0", 1, { symbol: "GLD" }));
    expect(pickEtfNews("GLD", company, [], NOW)).toHaveLength(5);
  });

  it("custom ETFs use their own ticker's news", async () => {
    const spy = vi.fn(async (url: string) => (url.includes("company-news") && url.includes("symbol=VOO") ? json([{ headline: "Vanguard S&P fund passes $1tn", source: "FT", datetime: ago(3) }]) : json([])));
    vi.stubGlobal("fetch", spy);
    const r = await buildEtfNews("VOO", "k", new Recorder(), NOW);
    expect(r.ok).toBe(true);
    expect(r.items[0].headline).toBe("Vanguard S&P fund passes $1tn");
  });

  it("reports unavailable when Finnhub is down, and needs no call without a key", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("down"); }));
    expect((await buildEtfNews("SPY", "k", new Recorder(), NOW)).ok).toBe(false);
    expect((await buildEtfNews("SPY", undefined, new Recorder(), NOW)).ok).toBe(false);
  });
});
