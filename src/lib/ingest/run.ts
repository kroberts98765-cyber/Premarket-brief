/**
 * Stage 2 loader: runs one batch, reports progress, and handles Refresh. SERVER SIDE ONLY.
 *
 * The Setup & status page calls `runBatch` about once a minute while it's open. Each batch:
 * 1. refuses to start if the previous one began less than a minute ago (protects Finnhub's 60/min);
 * 2. takes the next tickers from the queue (watchlist first, then largest companies);
 * 3. loads each one's price (Finnhub), key ratios (Finnhub, weekly) and price history (FMP, weekly,
 *    only while today's FMP allowance lasts);
 * 4. saves the results in Supabase with a "data as of" date, and counts the FMP calls used today.
 */
import { SETTINGS } from "@/config/settings";
import { dbReason, getDb } from "@/lib/db/client";
import { readKeys } from "@/lib/system";
import { buildUniverse } from "@/lib/universe";
import { fetchFundamentals, fetchHistory, fetchQuote, type StoredHistory } from "./fetchers";
import { buildQueue, historyBackfill, mergeClose, isDue, isUpToDate, nyDate, pickBatch, rowStatus, staleCutoff, usageDay, type LoadedRow, type QueueItem, type TickerRow } from "./queue";

type Db = NonNullable<ReturnType<typeof getDb>>;

export interface Progress {
  total: number;
  loaded: number;
  waiting: number;
  failed: number;
  /** Loaded tickers still waiting for their price history (filled from leftover FMP allowance). */
  historyMissing?: number;
}

export interface WatchlistRow {
  symbol: string;
  status: LoadedRow["status"] | "not_tracked";
  dataAsOf: string | null;
  fetchedAt: string | null;
  error: string | null;
}

export interface IngestStatus {
  ok: boolean;
  problem?: string;
  progress?: Progress;
  fmp?: { used: number; limit: number; hasKey: boolean };
  hasFinnhubKey?: boolean;
  watchlist?: WatchlistRow[];
  lastBatchAt?: string | null;
  refreshRequestedAt?: string | null;
  /** Seconds until the next batch is allowed. */
  nextInSeconds?: number;
}

export interface BatchResult extends IngestStatus {
  /** What this batch did, e.g. [{symbol:"AAPL", status:"ok"}]. */
  done?: { symbol: string; status: LoadedRow["status"]; error?: string }[];
  /** True when nothing is left to load. */
  finished?: boolean;
  rateLimited?: boolean;
  /** True when the batch was skipped because the last one was too recent. */
  waited?: boolean;
}

const META_COLS = "symbol, status, fetched_at, fundamentals_at, history_at, market_cap, data_as_of, error";
const SYMBOL_RE = /^[A-Z0-9][A-Z0-9.\-]{0,9}$/;

export function cleanWatchlist(raw: string | null | undefined): string[] {
  return [...new Set((raw ?? "").split(",").map((s) => s.trim().toUpperCase()).filter((s) => SYMBOL_RE.test(s)))].slice(0, 30);
}

function stageTwoProblem(err: unknown): string {
  const r = dbReason(err);
  return r.startsWith("tables not created") ? "Stage 2 tables not created yet: run supabase/schema.sql again in the Supabase SQL Editor" : r;
}

async function loadState(db: Db) {
  const { data, error } = await db.from("ingest_state").select("refresh_requested_at, last_batch_at").eq("id", 1).maybeSingle();
  if (error) throw error;
  return { refreshRequestedAt: (data?.refresh_requested_at as string | null) ?? null, lastBatchAt: (data?.last_batch_at as string | null) ?? null };
}

async function loadAll(db: Db) {
  const { data: t, error: e1 } = await db.from("tickers").select("symbol, priority").eq("active", true).limit(5000);
  if (e1) throw e1;
  const { data: d, error: e2 } = await db.from("ticker_data").select(META_COLS).limit(5000);
  if (e2) throw e2;
  // Use today's priorities from the code, so changes apply without re-saving the universe.
  const current = new Map(buildUniverse().map((u) => [u.symbol, u.priority]));
  const tickers: TickerRow[] = (t ?? []).map((r) => ({ symbol: String(r.symbol), priority: current.get(String(r.symbol)) ?? Number(r.priority) }));
  const loaded = new Map<string, LoadedRow & { error?: string | null }>();
  for (const r of d ?? []) loaded.set(String(r.symbol), r as LoadedRow & { error?: string | null });
  return { tickers, loaded };
}

async function fmpUsedToday(db: Db, now: Date): Promise<number> {
  const { data, error } = await db.from("api_usage").select("calls").eq("day", usageDay(now)).eq("provider", "fmp").maybeSingle();
  if (error) throw error;
  return Number(data?.calls ?? 0);
}

async function addUsage(db: Db, now: Date, provider: "fmp" | "finnhub", calls: number) {
  if (calls <= 0) return;
  const day = usageDay(now);
  const { data } = await db.from("api_usage").select("calls").eq("day", day).eq("provider", provider).maybeSingle();
  await db.from("api_usage").upsert({ day, provider, calls: Number(data?.calls ?? 0) + calls }, { onConflict: "day,provider" });
}

function progressOf(tickers: TickerRow[], loaded: Map<string, LoadedRow>, cutoff: Date): Progress {
  let up = 0;
  let waiting = 0;
  let failed = 0;
  for (const t of tickers) {
    const row = loaded.get(t.symbol);
    if (isUpToDate(row, cutoff)) up++;
    else if (row?.status === "failed" && !isDue(row, cutoff)) failed++;
    else waiting++;
  }
  return { total: tickers.length, loaded: up, waiting, failed };
}

function waitLeft(lastBatchAt: string | null, now: Date): number {
  if (!lastBatchAt) return 0;
  const ms = SETTINGS.ingest.secondsBetweenBatches * 1000 - (now.getTime() - new Date(lastBatchAt).getTime());
  return Math.max(0, Math.ceil(ms / 1000));
}

function watchlistRows(watchlist: string[], tickers: TickerRow[], loaded: Map<string, LoadedRow & { error?: string | null }>): WatchlistRow[] {
  const tracked = new Set(tickers.map((t) => t.symbol));
  return watchlist.map((symbol) => {
    const r = loaded.get(symbol);
    if (!tracked.has(symbol)) return { symbol, status: "not_tracked", dataAsOf: r?.data_as_of ?? null, fetchedAt: r?.fetched_at ?? null, error: null };
    return { symbol, status: r?.status ?? "pending", dataAsOf: r?.data_as_of ?? null, fetchedAt: r?.fetched_at ?? null, error: r?.error ?? null };
  });
}

/** Progress for the Setup page (no provider calls). */
export async function ingestStatus(watchlist: string[], now = new Date()): Promise<IngestStatus> {
  const db = getDb();
  if (!db) return { ok: false, problem: "database not set up yet" };
  const keys = readKeys();
  try {
    const state = await loadState(db);
    const { tickers, loaded } = await loadAll(db);
    const cutoff = staleCutoff(now, state.refreshRequestedAt);
    return {
      ok: true,
      progress: { ...progressOf(tickers, loaded, cutoff), historyMissing: historyBackfill(tickers, loaded, now, state.refreshRequestedAt).length },
      fmp: { used: await fmpUsedToday(db, now), limit: SETTINGS.ingest.fmpCallsPerDay, hasKey: !!keys.fmp },
      hasFinnhubKey: !!keys.finnhub,
      watchlist: watchlistRows(watchlist, tickers, loaded),
      lastBatchAt: state.lastBatchAt,
      refreshRequestedAt: state.refreshRequestedAt,
      nextInSeconds: waitLeft(state.lastBatchAt, now),
    };
  } catch (err) {
    return { ok: false, problem: stageTwoProblem(err) };
  }
}

/** Refresh: everything loaded before now becomes due again. */
export async function requestRefresh(now = new Date()): Promise<{ ok: boolean; problem?: string }> {
  const db = getDb();
  if (!db) return { ok: false, problem: "database not set up yet" };
  const { error } = await db.from("ingest_state").upsert({ id: 1, refresh_requested_at: now.toISOString() }, { onConflict: "id" });
  return error ? { ok: false, problem: stageTwoProblem(error) } : { ok: true };
}

/** Run one batch. Safe to call often: it waits its turn and never exceeds the limits in settings.ts. */
export async function runBatch(watchlist: string[], now = new Date()): Promise<BatchResult> {
  const cfg = SETTINGS.ingest;
  const db = getDb();
  if (!db) return { ok: false, problem: "database not set up yet" };
  const keys = readKeys();
  if (!keys.finnhub) return { ok: false, problem: "add FINNHUB_API_KEY in Vercel first (prices come from Finnhub)" };

  try {
    const state = await loadState(db);
    const wait = waitLeft(state.lastBatchAt, now);
    if (wait > 0) return { ...(await ingestStatus(watchlist, now)), waited: true, nextInSeconds: wait };

    // Claim this minute's slot before doing anything else.
    const { error: claimErr } = await db.from("ingest_state").upsert({ id: 1, last_batch_at: now.toISOString() }, { onConflict: "id" });
    if (claimErr) throw claimErr;

    const { tickers, loaded } = await loadAll(db);
    if (tickers.length === 0) return { ok: false, problem: "no tickers in the database yet: tap \"Save universe to database\" first" };

    const queue = buildQueue(tickers, loaded, watchlist, now, state.refreshRequestedAt);
    const batch = pickBatch(queue);
    let fmpLeft = keys.fmp ? Math.max(0, cfg.fmpCallsPerDay - (await fmpUsedToday(db, now))) : 0;

    // Existing saved data for this batch, so a failed call never wipes good data.
    const existing = new Map<string, Record<string, unknown>>();
    if (batch.length) {
      const { data, error } = await db.from("ticker_data").select("symbol, quote, fundamentals, history, data_as_of").in("symbol", batch.map((b) => b.symbol));
      if (error) throw error;
      for (const r of data ?? []) existing.set(String(r.symbol), r);
    }

    const started = Date.now();
    let rateLimited = false;
    let fmpUsed = 0;
    let finnhubUsed = 0;
    const rows: Record<string, unknown>[] = [];
    const done: NonNullable<BatchResult["done"]> = [];
    const nowIso = now.toISOString();
    let next = 0;

    const work = async (item: QueueItem) => {
      const old = existing.get(item.symbol) ?? {};
      finnhubUsed++;
      const q = await fetchQuote(item.symbol, keys.finnhub!);
      if (q.rateLimited) {
        rateLimited = true;
        return; // leave it in the queue for the next batch
      }
      let fundamentals = old.fundamentals ?? null;
      let marketCap: number | null = (loaded.get(item.symbol)?.market_cap as number | null) ?? null;
      let fundamentalsAt = loaded.get(item.symbol)?.fundamentals_at ?? null;
      if (item.needsFundamentals && !rateLimited) {
        finnhubUsed++;
        const f = await fetchFundamentals(item.symbol, keys.finnhub!);
        if (f.rateLimited) rateLimited = true;
        else {
          fundamentalsAt = nowIso; // tried: don't retry until next week even if this ticker has none
          if (f.data) {
            fundamentals = f.data;
            marketCap = f.data.marketCap;
          }
        }
      }
      let history = (old.history ?? null) as StoredHistory | null;
      let historyAt = loaded.get(item.symbol)?.history_at ?? null;
      const historySkipped = item.needsHistory && fmpLeft <= 0;
      if (item.needsHistory && fmpLeft > 0) {
        fmpLeft--;
        fmpUsed++;
        const h = await fetchHistory(item.symbol, keys.fmp!, now);
        if (h.rateLimited) fmpLeft = 0; // FMP says today's allowance is gone
        else {
          historyAt = nowIso;
          if (h.data) history = h.data;
        }
      }
      // Always add today's close, so history builds up even for tickers FMP won't supply.
      if (q.data) history = mergeClose(history, q.data.t ? nyDate(q.data.t) : nyDate(now.getTime() / 1000), q.data.price);
      const hasHistory = !!history && history.length >= 20;
      const status = rowStatus(!!q.data, !!fundamentals, hasHistory);
      const missing = [!fundamentals && "ratios", !hasHistory && (historySkipped ? "history (waits for tomorrow's FMP allowance)" : "history")].filter(Boolean);
      const error = q.data ? (missing.length ? `missing: ${missing.join(", ")}` : null) : (q.error ?? "no price");
      rows.push({
        symbol: item.symbol,
        quote: q.data ?? old.quote ?? null,
        data_as_of: q.data ? (q.data.t ? nyDate(q.data.t) : nyDate(now.getTime() / 1000)) : (old.data_as_of ?? null),
        fundamentals,
        market_cap: marketCap,
        fundamentals_at: fundamentalsAt,
        history,
        history_at: historyAt,
        status,
        error,
        fetched_at: nowIso,
      });
      done.push({ symbol: item.symbol, status, error: error ?? undefined });
    };

    const worker = async () => {
      while (!rateLimited && next < batch.length && Date.now() - started < cfg.batchTimeBudgetSeconds * 1000) {
        await work(batch[next++]);
      }
    };
    await Promise.all(Array.from({ length: Math.min(cfg.concurrency, batch.length) }, worker));

    if (rows.length) {
      const { error } = await db.from("ticker_data").upsert(rows, { onConflict: "symbol" });
      if (error) throw error;
    }
    for (const r of rows) loaded.set(String(r.symbol), r as unknown as LoadedRow & { error?: string | null });

    // History catch-up: spend leftover FMP allowance on loaded tickers that still have no price history.
    const inBatch = new Set(batch.map((b) => b.symbol));
    const catchUp = keys.fmp
      ? historyBackfill(tickers, loaded, now, state.refreshRequestedAt).filter((s) => !inBatch.has(s)).slice(0, Math.min(fmpLeft, cfg.backfillPerBatch))
      : [];
    for (const symbol of catchUp) {
      if (fmpLeft <= 0 || Date.now() - started > cfg.batchTimeBudgetSeconds * 1000) break;
      fmpLeft--;
      fmpUsed++;
      const h = await fetchHistory(symbol, keys.fmp!, now);
      if (h.rateLimited) {
        fmpLeft = 0;
        break;
      }
      const prev = loaded.get(symbol)!;
      const missingRatios = (prev.error ?? "").includes("ratios");
      const patch: Record<string, unknown> = { history_at: nowIso };
      if (h.data) {
        patch.history = h.data;
        patch.status = missingRatios ? "partial" : "ok";
        patch.error = missingRatios ? "missing: ratios" : null;
      }
      const { error } = await db.from("ticker_data").update(patch).eq("symbol", symbol);
      if (error) throw error;
      loaded.set(symbol, { ...prev, ...(patch as Partial<LoadedRow>) });
      done.push({ symbol, status: (patch.status as LoadedRow["status"]) ?? prev.status, error: h.data ? undefined : `no price history from FMP (${h.error ?? "empty reply"})` });
    }
    await addUsage(db, now, "fmp", fmpUsed);
    await addUsage(db, now, "finnhub", finnhubUsed);
    await db.from("ingest_state").update({ last_batch_summary: { at: nowIso, loaded: done.length, rateLimited, fmpUsed, finnhubUsed } }).eq("id", 1);

    const cutoff = staleCutoff(now, state.refreshRequestedAt);
    const historyMissing = historyBackfill(tickers, loaded, now, state.refreshRequestedAt).length;
    const progress = { ...progressOf(tickers, loaded, cutoff), historyMissing };
    return {
      ok: true,
      done,
      rateLimited,
      // Done when every price is fresh and either all history is in or today's FMP allowance is used up.
      finished: progress.waiting === 0 && (historyMissing === 0 || fmpLeft <= 0 || !keys.fmp),
      progress,
      fmp: { used: keys.fmp ? cfg.fmpCallsPerDay - fmpLeft : 0, limit: cfg.fmpCallsPerDay, hasKey: !!keys.fmp },
      hasFinnhubKey: true,
      watchlist: watchlistRows(watchlist, tickers, loaded),
      lastBatchAt: nowIso,
      refreshRequestedAt: state.refreshRequestedAt,
      nextInSeconds: Math.max(1, cfg.secondsBetweenBatches - Math.floor((Date.now() - now.getTime()) / 1000)),
    };
  } catch (err) {
    return { ok: false, problem: stageTwoProblem(err) };
  }
}
