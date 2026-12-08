"use client";

/**
 * Setup & status → "Market data": loads every tracked ticker into the database in small batches
 * (about one a minute) while this page is open, with a "Loaded X of 567" bar and a Refresh button.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useBrief } from "./BriefProvider";
import { glass } from "@/lib/theme";
import type { BatchResult, IngestStatus } from "@/lib/ingest/run";

const button =
  "rounded-2xl bg-gradient-to-br from-accent-500 to-accent-800 px-4 py-2 text-sm text-white ring-1 ring-accent-400/40 disabled:opacity-40";
const quiet = "rounded-2xl bg-white/5 px-4 py-2 text-sm text-slate-200 ring-1 ring-white/10 disabled:opacity-40";

function fmtDate(d: string | null) {
  if (!d) return "not loaded yet";
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

const statusWord: Record<string, string> = {
  ok: "complete",
  partial: "price only so far",
  failed: "failed",
  pending: "waiting",
  not_tracked: "not in the tracked list",
};

export default function IngestPanel() {
  const { watchlist } = useBrief();
  const [status, setStatus] = useState<IngestStatus | null>(null);
  const [running, setRunning] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const runningRef = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const wl = (watchlist ?? []).join(",");

  const load = useCallback(async () => {
    const res = await fetch(`/api/ingest/status?watchlist=${encodeURIComponent(wl)}`, { cache: "no-store" });
    if (res.ok) setStatus((await res.json()) as IngestStatus);
  }, [wl]);

  useEffect(() => {
    void load();
  }, [load]);

  const stopTimer = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };

  const stop = useCallback((why?: string) => {
    runningRef.current = false;
    setRunning(false);
    setCountdown(0);
    stopTimer();
    if (why) setNote(why);
  }, []);

  useEffect(() => () => stopTimer(), []);

  const step = useCallback(async () => {
    if (!runningRef.current) return;
    setCountdown(0);
    let r: BatchResult;
    try {
      const res = await fetch(`/api/ingest/batch?watchlist=${encodeURIComponent(wl)}`, { method: "POST", cache: "no-store" });
      r = (await res.json()) as BatchResult;
    } catch {
      r = { ok: false, problem: "couldn't reach the app (check your connection)" };
    }
    setStatus((s) => ({ ...s, ...r }));
    if (!r.ok) return stop(`Paused: ${r.problem}`);
    if (r.finished) return stop("All tickers are up to date.");
    if (r.rateLimited) setNote("A provider asked the app to slow down. Waiting a minute, then carrying on.");
    else if (r.done?.length) setNote(`Last batch: ${r.done.length} tickers (${r.done.slice(0, 6).map((d) => d.symbol).join(", ")}${r.done.length > 6 ? "…" : ""}).`);
    // Wait for the next allowed minute, showing a countdown.
    let left = Math.max(1, (r.nextInSeconds ?? 60) + 1);
    setCountdown(left);
    stopTimer();
    timer.current = setInterval(() => {
      left -= 1;
      setCountdown(left);
      if (left <= 0) {
        stopTimer();
        void step();
      }
    }, 1000);
  }, [wl, stop]);

  const start = () => {
    setNote(null);
    runningRef.current = true;
    setRunning(true);
    void step();
  };

  const refreshAll = async () => {
    setNote(null);
    const r = await (await fetch("/api/ingest/refresh", { method: "POST" })).json();
    if (!r.ok) return setNote(`Couldn't refresh: ${r.problem}`);
    await load();
    start();
  };

  if (!status) return null;
  const p = status.progress;
  const pct = p && p.total ? Math.round((p.loaded / p.total) * 100) : 0;
  // About 20 tickers a minute on a first load (fewer Finnhub calls once ratios are saved).
  const minutesLeft = p ? Math.ceil(p.waiting / 20) : 0;

  return (
    <section className={`mt-4 rounded-3xl p-4 sm:p-5 ${glass}`}>
      <h2 className="mb-3 text-sm font-medium text-slate-200">Market data for every ticker</h2>
      {!status.ok ? (
        <p className="text-sm text-slate-400">Not available yet: {status.problem}.</p>
      ) : (
        <>
          <p className="text-sm text-slate-100">
            Loaded <span className="font-semibold">{p?.loaded ?? 0}</span> of {p?.total ?? 0}
            {p && p.failed > 0 && <span className="text-slate-500"> · {p.failed} failed</span>}
            {p && p.waiting > 0 && <span className="text-slate-500"> · {p.waiting} waiting (about {minutesLeft} min)</span>}
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-sea-400 transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Price history (FMP) used today: {status.fmp?.used ?? 0} of {status.fmp?.limit ?? 0} calls
            {status.fmp && !status.fmp.hasKey && " (no FMP key, so no history)"}. Resets at midnight UTC (midnight UK time in winter, 1 am in summer).
          </p>
          {p && (p.historyMissing ?? 0) > 0 && (
            <p className="mt-1 text-xs text-slate-500">
              {p.historyMissing} tickers still need their price history (used for 1W, 1M and 1Y changes and trend lines). Spare FMP calls fill these in, most-used ETFs first.
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {running ? (
              <button type="button" onClick={() => stop("Paused. Tap Start loading to carry on.")} className={quiet}>
                Pause
              </button>
            ) : (
              <button type="button" onClick={start} disabled={!status.hasFinnhubKey} className={button}>
                {p && p.waiting === 0 ? "Check again" : p && p.loaded > 0 ? "Carry on loading" : "Start loading"}
              </button>
            )}
            <button type="button" onClick={refreshAll} disabled={running || !status.hasFinnhubKey} className={quiet}>
              Refresh all
            </button>
            {running && <span className="text-xs text-slate-400">{countdown > 0 ? `Next batch in ${countdown}s` : "Loading a batch…"}</span>}
          </div>
          {note && <p className="mt-2 text-xs text-slate-300">{note}</p>}
          <p className="mt-2 text-xs text-slate-500">
            Keep this page open while it loads (about one batch a minute, to stay inside the free limits). You can leave and come back:
            it carries on from where it stopped. <span className="text-slate-400">Refresh all</span> reloads every ticker from the start.
          </p>

          {status.watchlist && status.watchlist.length > 0 && (
            <div className="mt-4">
              <p className="mb-1 text-xs text-slate-400">Your watchlist (loaded first)</p>
              <ul className="divide-y divide-white/5 text-sm">
                {status.watchlist.map((w) => (
                  <li key={w.symbol} className="flex items-baseline gap-2 py-1.5">
                    <span className="w-16 shrink-0 font-medium text-slate-100">{w.symbol}</span>
                    <span className="text-slate-300">{w.dataAsOf ? `data as of ${fmtDate(w.dataAsOf)}` : "not loaded yet"}</span>
                    <span className="ml-auto shrink-0 text-xs text-slate-500" title={w.error ?? undefined}>
                      {statusWord[w.status] ?? w.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
