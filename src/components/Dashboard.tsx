"use client";

import { useCallback, useEffect, useState } from "react";
import type { Briefing } from "@/lib/types";
import { formatUkDateTime } from "@/lib/time";
import Card from "./Card";
import { EventList, ItemList, StockList } from "./Details";

const STORAGE_KEY = "pmb:lastBriefing:v1";

function loadSaved(): Briefing | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Briefing) : null;
  } catch {
    return null;
  }
}

function save(b: Briefing) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(b));
  } catch {
    /* storage full or blocked: not important */
  }
}

export default function Dashboard() {
  const [brief, setBrief] = useState<Briefing | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/brief", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!res.ok) throw new Error(`Server replied ${res.status}`);
      const data = (await res.json()) as Briefing;
      setBrief(data);
      save(data);
    } catch (e) {
      setError(`Couldn't refresh (${e instanceof Error ? e.message : "unknown error"}). Showing last saved briefing.`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved = loadSaved();
    if (saved) setBrief(saved); // show instantly
    refresh(); // then fetch fresh data
  }, [refresh]);

  const failed = brief?.sources.filter((s) => !s.ok) ?? [];

  return (
    <div className="mx-auto max-w-3xl pb-10">
      <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/90 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-semibold sm:text-lg">Pre-Market Brief</h1>
              {brief?.sampleMode && (
                <span className="shrink-0 whitespace-nowrap rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                  SAMPLE DATA
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Last updated: {brief ? `${formatUkDateTime(brief.generatedAt)} UK` : "loading…"}
            </p>
          </div>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white active:bg-emerald-700 disabled:opacity-60"
          >
            <span className={loading ? "inline-block animate-spin" : "inline-block"} aria-hidden>↻</span>
            {loading ? "Refreshing" : "Refresh"}
          </button>
        </div>
      </header>

      <main className="space-y-3 px-4 pt-4">
        {error && <p className="rounded-xl bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}
        {failed.length > 0 && (
          <p className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-300">
            Some sources failed: {failed.map((s) => s.name).join(", ")}. Everything else is shown.
          </p>
        )}

        {!brief ? (
          <p className="py-10 text-center text-slate-500">Loading briefing…</p>
        ) : (
          <>
            <Card step={1} title="Macro" headline={brief.macro.headline} tone={brief.macro.tone}>
              <ItemList items={brief.macro.items} notes={brief.macro.notes} />
            </Card>
            <Card step={2} title="Markets & Sectors" headline={brief.markets.headline} tone={brief.markets.tone}>
              <ItemList items={brief.markets.items} notes={brief.markets.notes} />
            </Card>
            <Card step={3} title="Stocks to Watch" headline={brief.stocks.headline}>
              <p className="mb-3 text-xs text-slate-500">
                Stocks with notable activity to monitor. Not recommendations.
              </p>
              <StockList title="Today" stocks={brief.stocks.today} />
              <StockList title="This Week" stocks={brief.stocks.week} />
            </Card>
            <Card step={4} title="Calendar" headline={brief.calendar.headline}>
              <EventList title="Today" events={brief.calendar.today} />
              <EventList title="This Week" events={brief.calendar.thisWeek} />
              <EventList title="Next 2 Weeks" events={brief.calendar.next2Weeks} />
            </Card>

            <section className="rounded-2xl border border-slate-800 p-4 text-xs text-slate-400">
              <h2 className="mb-2 font-semibold uppercase tracking-wider">Data sources & delays</h2>
              <ul className="space-y-1">
                {brief.sources.map((s) => (
                  <li key={s.name} className="flex justify-between gap-3">
                    <span>
                      <span className={s.ok ? "text-emerald-400" : "text-rose-400"}>{s.ok ? "●" : "✕"}</span> {s.name}
                      {s.error && <span className="text-rose-400"> ({s.error})</span>}
                    </span>
                    <span className="text-right text-slate-500">{s.delay}</span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </main>

      <footer className="mt-8 flex flex-col items-center gap-3 px-4 text-center text-xs text-slate-500">
        <p>Personal research tool only, not financial advice.</p>
        <form method="POST" action="/api/logout">
          <button type="submit" className="underline">Lock app</button>
        </form>
      </footer>
    </div>
  );
}
