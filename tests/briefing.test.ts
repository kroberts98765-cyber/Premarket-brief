import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildBriefing } from "@/lib/briefing";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function fakeProviders(url: string): Response {
  const u = new URL(url);
  if (u.hostname === "financialmodelingprep.com") return new Response("Premium endpoint", { status: 402 });
  if (u.hostname === "finnhub.io") {
    const sym = u.searchParams.get("symbol")!;
    if (sym.startsWith("OANDA")) return json({ c: 0, d: null, dp: null, pc: 0, t: 0 });
    const dp = sym === "XLK" ? 1.2 : sym === "XLU" ? -0.8 : 0.4;
    return json({ c: 100, d: dp, dp, pc: 100 - dp, t: 1764374400 });
  }
  if (u.hostname === "api.stlouisfed.org") {
    const s = u.searchParams.get("series_id");
    const vals: Record<string, [string, string]> = { DGS10: ["4.36", "4.31"], VIXCLS: ["17.2", "16.5"], DEXUSUK: ["1.2650", "1.2700"] };
    const [a, b] = vals[s!] ?? ["100", "99"];
    return json({ observations: [{ date: "2026-11-27", value: a }, { date: "2026-11-26", value: "." }, { date: "2026-11-25", value: b }] });
  }
  return new Response("not found", { status: 404 });
}

describe("buildBriefing", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("uses sample data when no keys are set", async () => {
    vi.stubEnv("FINNHUB_API_KEY", "");
    vi.stubEnv("FMP_API_KEY", "");
    vi.stubEnv("FRED_API_KEY", "");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const b = await buildBriefing();
    expect(b.sampleMode).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("falls back FMP -> Finnhub -> FRED and labels each source", async () => {
    vi.stubEnv("FINNHUB_API_KEY", "fh");
    vi.stubEnv("FMP_API_KEY", "fmp");
    vi.stubEnv("FRED_API_KEY", "fred");
    vi.stubGlobal("fetch", vi.fn(async (url: string) => fakeProviders(url)));
    const b = await buildBriefing();

    expect(b.sampleMode).toBe(false);
    expect(b.macro.sample).toBeUndefined();
    // Shortlist is now live (scored from Finnhub quotes in this fake)
    expect(b.stocks.sample).toBeUndefined();
    expect(b.stocks.today.length).toBeGreaterThan(0);
    // FMP failed (402) so S&P came from the SPY proxy on Finnhub
    const spx = b.markets.items.find((i) => i.label === "S&P 500")!;
    expect(spx.source).toContain("SPY proxy");
    expect(spx.value).toBe("SPY $100.00");
    // 10-year from FRED, 5 bp rise, skipping the "." missing value
    const ten = b.macro.items.find((i) => i.label === "US 10-year yield")!;
    expect(ten.value).toBe("4.36%");
    expect(ten.note).toBe("+5 bp");
    // GBP/USD: FMP 402, Finnhub no data, FRED works
    expect(b.macro.items.find((i) => i.label === "GBP/USD")!.source).toContain("FRED");
    // Sectors sorted best first
    expect(b.markets.sectors![0].symbol).toBe("XLK");
    expect(b.markets.headline).toContain("Tech leading, Utilities lagging");
    // Status panel: FMP marked failed with a plain reason, others ok
    const fmp = b.sources.find((s) => s.name.startsWith("Financial Modeling Prep"))!;
    expect(fmp.state).toBe("failed");
    expect(fmp.detail).toMatch(/^not available with this key: /);
    expect(fmp.detail).toMatch(/\+\d+ more$/);
    expect(b.sources.find((s) => s.name.startsWith("Finnhub"))!.state).toBe("ok");
    // API keys never leak into the output
    expect(JSON.stringify(b)).not.toMatch(/token=|apikey=|api_key=/);
  });

  it("never breaks when every provider is down", async () => {
    vi.stubEnv("FINNHUB_API_KEY", "fh");
    vi.stubEnv("FRED_API_KEY", "fred");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("network down"); }));
    const b = await buildBriefing();
    // Market data falls back to sample, but the calendar still has real central bank dates
    expect(b.sampleMode).toBe(false);
    expect(b.macro.sample).toBe(true);
    expect(b.markets.sample).toBe(true);
    expect(b.calendar.sample).toBeUndefined();
    expect([...b.calendar.thisWeek, ...b.calendar.next2Weeks].some((e) => e.kind === "central-bank")).toBe(true);
    const fh = b.sources.find((s) => s.name.startsWith("Finnhub"))!;
    expect(fh.state).toBe("failed");
    expect(fh.detail).toMatch(/^couldn't connect: SPY/);
    expect(b.sources.find((s) => s.name.startsWith("Financial Modeling Prep"))!.state).toBe("off");
  });

  it("works with only a FRED key (partial live data)", async () => {
    vi.stubEnv("FRED_API_KEY", "fred");
    vi.stubGlobal("fetch", vi.fn(async (url: string) => fakeProviders(url)));
    const b = await buildBriefing();
    expect(b.sampleMode).toBe(false);
    expect(b.macro.items.find((i) => i.label === "Gold")!.value).toBe("n/a");
    expect(b.markets.items.find((i) => i.label === "S&P 500")!.source).toContain("FRED");
  });
});

describe("FMP treasury rates for the 10-year", () => {
  it("prefers FMP treasury rates when available", async () => {
    vi.stubEnv("FMP_API_KEY", "fmp");
    vi.stubEnv("FRED_API_KEY", "fred");
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("treasury-rates")) return json([{ date: "2026-11-27", year10: 4.8 }, { date: "2026-11-25", year10: 4.85 }]);
      return fakeProviders(url);
    }));
    const b = await buildBriefing();
    const ten = b.macro.items.find((i) => i.label === "US 10-year yield")!;
    expect(ten.value).toBe("4.80%");
    expect(ten.note).toBe("-5 bp");
    expect(ten.source).toBe("FMP · close 27 Nov");
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
});

describe("Standby sources", () => {
  it("a keyed provider that was never needed shows as standby, not failed", async () => {
    vi.stubEnv("FINNHUB_API_KEY", "fh");
    vi.stubEnv("FRED_API_KEY", "fred");
    vi.stubEnv("FMP_API_KEY", "fmp");
    // FMP answers everything (incl. treasury), so FRED is never asked
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("treasury-rates")) return json([{ date: "2026-11-27", year10: 4.9 }, { date: "2026-11-26", year10: 4.85 }]);
      if (url.includes("financialmodelingprep")) return json([{ price: 100, change: 1, changePercentage: 1 }]);
      return fakeProviders(url);
    }));
    const b = await buildBriefing();
    const fred = b.sources.find((s) => s.name.startsWith("FRED"))!;
    expect(fred.state).toBe("off");
    expect(fred.detail).toContain("standby");
    expect(b.sources.filter((s) => s.state === "failed")).toHaveLength(0);
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
});
