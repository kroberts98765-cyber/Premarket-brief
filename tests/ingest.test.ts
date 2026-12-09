import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildQueue, isUpToDate, nyDate, pickBatch, rowStatus, staleCutoff, type LoadedRow } from "@/lib/ingest/queue";
import { SETTINGS } from "@/config/settings";

// ---------- A tiny in-memory stand-in for the Supabase client ----------
type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = {};
const keyOf: Record<string, string[]> = { tickers: ["symbol"], ticker_data: ["symbol"], api_usage: ["day", "provider"], ingest_state: ["id"] };

function query(table: string) {
  const filters: ((r: Row) => boolean)[] = [];
  let action: { kind: "select" } | { kind: "update"; values: Row } = { kind: "select" };
  const rows = () => (tables[table] ??= []).filter((r) => filters.every((f) => f(r)));
  const q = {
    select: () => q,
    eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), q),
    in: (c: string, v: unknown[]) => (filters.push((r) => v.includes(r[c])), q),
    limit: () => q,
    order: () => q,
    maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
    update: (values: Row) => ((action = { kind: "update", values }), q),
    upsert: async (input: Row | Row[]) => {
      const list = (tables[table] ??= []);
      for (const r of Array.isArray(input) ? input : [input]) {
        const i = list.findIndex((x) => keyOf[table].every((k) => x[k] === r[k]));
        if (i >= 0) list[i] = { ...list[i], ...r };
        else list.push({ ...r });
      }
      return { error: null };
    },
    then: (resolve: (v: unknown) => void) => {
      if (action.kind === "update") {
        for (const r of rows()) Object.assign(r, action.values);
        return resolve({ error: null });
      }
      return resolve({ data: rows(), error: null });
    },
  };
  return q;
}
vi.mock("@/lib/db/client", () => ({ getDb: () => ({ from: query }), dbReason: (e: unknown) => String(e) }));

const { runBatch, ingestStatus, requestRefresh, cleanWatchlist } = await import("@/lib/ingest/run");

const T0 = new Date("2026-12-07T09:00:00Z");
const row = (symbol: string, over: Partial<LoadedRow> = {}): LoadedRow => ({
  symbol, status: "ok", fetched_at: T0.toISOString(), fundamentals_at: T0.toISOString(), history_at: T0.toISOString(), market_cap: null, data_as_of: "2026-12-04", ...over,
});

describe("Loader queue rules", () => {
  const tickers = [
    { symbol: "ZZZ", priority: 40 },
    { symbol: "AAA", priority: 40 },
    { symbol: "BIG", priority: 40 },
    { symbol: "SPY", priority: 15 },
    { symbol: "AAPL", priority: 10 },
    { symbol: "AMD", priority: 20 },
  ];

  it("puts the watchlist first, then priority, then the largest companies", () => {
    const loaded = new Map([["BIG", row("BIG", { status: "pending", fetched_at: null, market_cap: 900000 })]]);
    const q = buildQueue(tickers, loaded, ["AMD", "zzz"], T0, null).map((x) => x.symbol);
    expect(q).toEqual(["AMD", "ZZZ", "AAPL", "SPY", "BIG", "AAA"]);
  });

  it("skips tickers loaded recently; Refresh makes them due again", () => {
    const loaded = new Map(tickers.map((t) => [t.symbol, row(t.symbol)]));
    const later = new Date(T0.getTime() + 3600_000);
    expect(buildQueue(tickers, loaded, [], later, null)).toHaveLength(0);
    expect(buildQueue(tickers, loaded, [], later, later.toISOString())).toHaveLength(tickers.length);
    // ...and after 20 hours everything is due anyway
    expect(buildQueue(tickers, loaded, [], new Date(T0.getTime() + 21 * 3600_000), null)).toHaveLength(tickers.length);
  });

  it("only reloads ratios and history when they are a week old", () => {
    const loaded = new Map([["AAPL", row("AAPL", { fetched_at: "2026-12-05T09:00:00Z", fundamentals_at: "2026-12-05T09:00:00Z", history_at: "2026-11-20T09:00:00Z" })]]);
    const [aapl] = buildQueue([{ symbol: "AAPL", priority: 10 }], loaded, [], T0, null);
    expect(aapl.needsFundamentals).toBe(false);
    expect(aapl.needsHistory).toBe(true);
  });

  it("a batch fits the Finnhub allowance (2 calls for new tickers, 1 for price-only)", () => {
    const fresh = Array.from({ length: 50 }, (_, i) => ({ symbol: `T${i}`, needsFundamentals: true, needsHistory: true, onWatchlist: false }));
    expect(pickBatch(fresh, 40)).toHaveLength(20);
    expect(pickBatch(fresh.map((f) => ({ ...f, needsFundamentals: false })), 40)).toHaveLength(40);
  });

  it("dates, statuses and the up-to-date test", () => {
    expect(nyDate(Date.UTC(2026, 11, 5, 2, 0) / 1000)).toBe("2026-12-04"); // 9 pm Friday in New York
    expect(rowStatus(true, true, true)).toBe("ok");
    expect(rowStatus(true, true, false)).toBe("partial");
    expect(rowStatus(false, true, true)).toBe("failed");
    const cutoff = staleCutoff(T0, null);
    expect(isUpToDate(row("X"), cutoff)).toBe(true);
    expect(isUpToDate(row("X", { status: "failed" }), cutoff)).toBe(false);
    expect(cleanWatchlist("nvda, aapl,,bad symbol!,NVDA")).toEqual(["NVDA", "AAPL"]);
  });
});

describe("Running a batch", () => {
  let calls: { finnhub: number; fmp: number };

  beforeEach(() => {
    for (const k of Object.keys(tables)) delete tables[k];
    vi.stubEnv("FINNHUB_API_KEY", "fh-test");
    vi.stubEnv("FMP_API_KEY", "fmp-test");
    calls = { finnhub: 0, fmp: 0 };
    tables.ingest_state = [{ id: 1, refresh_requested_at: null, last_batch_at: null }];
    tables.tickers = Array.from({ length: 30 }, (_, i) => ({ symbol: `S${String(i).padStart(2, "0")}`, priority: 40, active: true }));
    tables.tickers.push({ symbol: "NVDA", priority: 10, active: true }, { symbol: "GONE", priority: 10, active: true });
    vi.stubGlobal("fetch", async (url: string) => {
      const u = new URL(url);
      const sym = u.searchParams.get("symbol");
      const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
      if (u.host === "finnhub.io") {
        calls.finnhub++;
        if (sym === "GONE") return json({ c: 0, d: null, dp: null, pc: 0, t: 0 });
        if (u.pathname.endsWith("/quote")) return json({ c: 100, d: 1, dp: 1, o: 99, h: 101, l: 98, pc: 99, t: Date.UTC(2026, 11, 4, 21) / 1000 });
        return json({ metric: { marketCapitalization: sym === "NVDA" ? 4_000_000 : 1000, "52WeekHigh": 120 } });
      }
      calls.fmp++;
      return json(Array.from({ length: 30 }, (_, i) => ({ symbol: sym, date: `2026-11-${String(i + 1).padStart(2, "0")}`, price: 90 + i, volume: 1000 })));
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("loads the watchlist first, saves 'data as of', counts FMP calls and stays within limits", async () => {
    const r = await runBatch(["NVDA"], T0);
    expect(r.ok).toBe(true);
    expect(r.done![0].symbol).toBe("NVDA");
    expect(calls.finnhub).toBeLessThanOrEqual(SETTINGS.ingest.finnhubCallsPerBatch);
    expect(r.done).toHaveLength(SETTINGS.ingest.finnhubCallsPerBatch / 2);
    const nvda = tables.ticker_data.find((x) => x.symbol === "NVDA")!;
    expect(nvda.status).toBe("ok");
    expect(nvda.data_as_of).toBe("2026-12-04");
    expect(nvda.market_cap).toBe(4_000_000);
    expect(tables.api_usage.find((x) => x.provider === "fmp")!.calls).toBe(calls.fmp);
    expect(r.watchlist![0]).toMatchObject({ symbol: "NVDA", status: "ok", dataAsOf: "2026-12-04" });
    const gone = tables.ticker_data.find((x) => x.symbol === "GONE")!;
    expect(gone.status).toBe("failed");
  });

  it("refuses a second batch within the same minute, then carries on and finishes", async () => {
    await runBatch([], T0);
    const again = await runBatch([], new Date(T0.getTime() + 10_000));
    expect(again.waited).toBe(true);
    expect(again.nextInSeconds).toBe(50);
    const second = await runBatch([], new Date(T0.getTime() + 61_000));
    expect(second.finished).toBe(true);
    expect(second.progress).toEqual({ total: 32, loaded: 31, waiting: 0, failed: 1, historyMissing: 0 });
  });

  it("stops using FMP when today's allowance is used up, and keeps the price", async () => {
    tables.api_usage = [{ day: "2026-12-07", provider: "fmp", calls: SETTINGS.ingest.fmpCallsPerDay }];
    const r = await runBatch([], T0);
    expect(calls.fmp).toBe(0);
    expect(r.done!.filter((d) => d.symbol !== "GONE").every((d) => d.status === "partial")).toBe(true);
    expect(r.done!.find((d) => d.symbol === "NVDA")!.error).toMatch(/tomorrow/);
  });

  it("fills in missing price history from the next day's FMP allowance, most important first", async () => {
    tables.api_usage = [{ day: "2026-12-07", provider: "fmp", calls: SETTINGS.ingest.fmpCallsPerDay }];
    await runBatch([], T0);
    await runBatch([], new Date(T0.getTime() + 61_000));
    const before = await ingestStatus([], new Date(T0.getTime() + 120_000));
    expect(before.progress!.historyMissing).toBe(31);
    // Next day (UTC), prices still fresh: only history catch-ups, FMP only.
    calls = { finnhub: 0, fmp: 0 };
    const nextDay = new Date("2026-12-08T01:00:00Z");
    const r = await runBatch([], nextDay);
    expect(calls.finnhub).toBe(0);
    expect(calls.fmp).toBe(SETTINGS.ingest.backfillPerBatch);
    expect(r.done![0].symbol).toBe("NVDA");
    expect(r.progress!.historyMissing).toBe(31 - SETTINGS.ingest.backfillPerBatch);
    expect(r.finished).toBe(false);
    const nvda = tables.ticker_data.find((x) => x.symbol === "NVDA")!;
    expect(nvda).toMatchObject({ status: "ok", error: null });
    expect(Array.isArray(nvda.history)).toBe(true);
  });

  it("Refresh makes loaded tickers due again", async () => {
    await runBatch([], T0);
    await runBatch([], new Date(T0.getTime() + 61_000));
    const later = new Date(T0.getTime() + 5 * 60_000);
    expect((await ingestStatus([], later)).progress!.waiting).toBe(0);
    await requestRefresh(later);
    const s = await ingestStatus([], new Date(later.getTime() + 1000));
    expect(s.progress!.loaded).toBe(0);
    expect(s.progress!.waiting).toBe(32);
  });

  it("pauses when Finnhub says 'too many requests' without marking tickers as loaded", async () => {
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 429 }));
    const r = await runBatch([], T0);
    expect(r.rateLimited).toBe(true);
    expect(r.progress!.loaded).toBe(0);
    expect(tables.ticker_data ?? []).toHaveLength(0);
  });
});

describe("mergeClose", () => {
  it("adds, replaces and orders daily closes, and ignores missing prices", async () => {
    const { mergeClose } = await import("@/lib/ingest/queue");
    expect(mergeClose(null, "2026-12-08", 10)).toEqual([["2026-12-08", 10, null]]);
    const h: [string, number, number | null][] = [["2026-12-01", 9, 100], ["2026-12-08", 10, 200]];
    expect(mergeClose(h, "2026-12-08", 11)).toEqual([["2026-12-01", 9, 100], ["2026-12-08", 11, null]]);
    expect(mergeClose(h, "2026-12-05", 9.5)!.map((r) => r[0])).toEqual(["2026-12-01", "2026-12-05", "2026-12-08"]);
    expect(mergeClose(h, null, 10)).toBe(h);
    expect(mergeClose(h, "2026-12-09", 0)).toBe(h);
  });
});
