"use client";

import { useCallback, useEffect, useState } from "react";
import type { Briefing, DetailItem } from "@/lib/types";
import { formatUkDateTime, formatUkDay } from "@/lib/time";
import { bar, glass, toneText, toneWord } from "@/lib/theme";
import Card from "./Card";
import { EventList, ItemList, SectorBars, StockTabs } from "./Details";
import { NewsList, ResultsList } from "./News";
import WatchlistEditor from "./WatchlistEditor";
import { DEFAULT_WATCHLIST } from "@/config/calendar";
import { SETTINGS } from "@/config/settings";

const STORAGE_KEY = "pmb:lastBriefing:v2";
const WATCHLIST_KEY = "pmb:watchlist:v1";

function loadWatchlist(): string[] {
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : null;
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : DEFAULT_WATCHLIST;
  } catch {
    return DEFAULT_WATCHLIST;
  }
}

function saveWatchlist(list: string[]) {
  try {
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(list));
  } catch {
    /* not important */
  }
}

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

type SectionId = "macro" | "markets" | "stocks" | "calendar";

const NAV: { id: SectionId; label: string; icon: React.ReactNode }[] = [
  { id: "macro", label: "Macro", icon: <path d="M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c2.5 2.8 2.5 15.2 0 18M12 3c-2.5 2.8-2.5 15.2 0 18" /> },
  { id: "markets", label: "Markets", icon: <path d="M5 20V10M12 20V4M19 20v-7" /> },
  { id: "stocks", label: "Stocks", icon: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" /> },
  { id: "calendar", label: "Calendar", icon: <path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" /> },
];

/** Headline numbers shown in the top banner, picked from the briefing by label. */
const HERO_PICKS = ["S&P 500", "FTSE 100", "VIX", "US 10-year"];

export default function Dashboard() {
  const [brief, setBrief] = useState<Briefing | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [watchlist, setWatchlist] = useState<string[] | null>(null);
  const [open, setOpen] = useState<Record<SectionId, boolean>>({ macro: false, markets: false, stocks: false, calendar: false });

  const refresh = useCallback(async (list?: string[]) => {
    setLoading(true);
    setError(null);
    try {
      const wl = list ?? loadWatchlist();
      const res = await fetch(`/api/brief?watchlist=${encodeURIComponent(wl.join(","))}`, { cache: "no-store" });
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
    const wl = loadWatchlist();
    setWatchlist(wl);
    refresh(wl); // then fetch fresh data
  }, [refresh]);

  const toggle = (id: SectionId) => setOpen((o) => ({ ...o, [id]: !o[id] }));
  const jumpTo = (id: SectionId) => {
    setOpen((o) => ({ ...o, [id]: true }));
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const failed = brief?.sources.filter((s) => s.state === "failed") ?? [];
  const partlySample =
    !!brief && !brief.sampleMode && [brief.macro.sample, brief.markets.sample, brief.stocks.sample, brief.calendar.sample].some(Boolean);
  const allItems = brief ? [...brief.markets.items, ...brief.macro.items] : [];
  const upcoming = brief ? [...brief.calendar.today, ...brief.calendar.thisWeek, ...brief.calendar.next2Weeks] : [];
  const nextBig = upcoming.find((e) => e.impact === "High");
  const ukLongDate = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "long", day: "numeric", month: "long" }).format(
    brief ? new Date(brief.generatedAt) : new Date(),
  );
  const heroStats = HERO_PICKS.map((p) => allItems.find((i) => i.label.startsWith(p))).filter(Boolean) as DetailItem[];

  return (
    <div className="mx-auto max-w-3xl pb-32">
      <header className="sticky top-0 z-20 bg-gradient-to-b from-ink via-ink/90 to-transparent px-4 pb-4 pt-[max(0.9rem,env(safe-area-inset-top))]">
        <div className={`flex items-center gap-3 rounded-full py-2 pl-5 pr-2 ${bar}`}>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate font-display text-lg font-semibold leading-none tracking-tight">Pre-Market Brief</h1>
              {(brief?.sampleMode || partlySample) && (
                <span className="shrink-0 whitespace-nowrap rounded-full bg-copper-500/20 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-copper-300 ring-1 ring-copper-400/30">
                  {brief?.sampleMode ? "Sample data" : "Partly sample"}
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-[11px] text-slate-400">
              Updated {brief ? `${formatUkDateTime(brief.generatedAt)} UK` : "…"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => refresh()}
            disabled={loading}
            aria-label="Refresh"
            className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-gradient-to-r from-copper-500 to-wine-500 px-4 text-sm font-medium text-white shadow-lg shadow-wine-900/40 active:opacity-80 disabled:opacity-60"
          >
            <svg className={loading ? "animate-spin" : ""} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M20 12a8 8 0 11-2.3-5.7M20 4v5h-5" /></svg>
            <span className="hidden sm:inline">{loading ? "Refreshing" : "Refresh"}</span>
          </button>
        </div>
      </header>

      <main className="space-y-4 px-4 pt-2">
        {error && <p className="rounded-2xl bg-wine-500/15 p-3 text-sm text-wine-300 ring-1 ring-wine-400/30">{error}</p>}
        {failed.length > 0 && (
          <p className="rounded-2xl bg-copper-500/10 p-3 text-sm text-copper-300 ring-1 ring-copper-400/30">
            Some sources failed: {failed.map((s) => `${s.name.split(" (")[0]}${s.detail ? ` (${s.detail})` : ""}`).join(", ")}. Everything else is shown.
          </p>
        )}

        {!brief ? (
          <p className="py-16 text-center text-lg text-slate-500">Loading briefing…</p>
        ) : (
          <>
            {/* Hero banner: today's tone at a glance */}
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sea-700 via-ink-700 to-copper-700 p-5 ring-1 ring-white/10 sm:p-6">
              <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-copper-500/40 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-20 left-10 h-48 w-48 rounded-full bg-wine-500/30 blur-3xl" />
              <p className="relative text-[11px] font-medium uppercase tracking-[0.2em] text-copper-200">{ukLongDate} · Today&apos;s tone</p>
              <h2 className="relative mt-2 font-display text-4xl font-medium leading-none tracking-tight text-white sm:text-5xl">{toneWord[brief.macro.tone]}</h2>
              {nextBig && (
                <p className="relative mt-3 text-sm text-slate-200">
                  Next big event: <span className="text-white">{nextBig.title}</span>
                  <span className="text-slate-300"> · {formatUkDay(nextBig.date)}{nextBig.time && ` ${nextBig.time}`}</span>
                </p>
              )}
              {heroStats.length > 0 && (
                <div className="no-scrollbar relative -mx-1 mt-5 flex gap-2 overflow-x-auto px-1">
                  {heroStats.map((s) => (
                    <span key={s.label} className="shrink-0 rounded-full bg-black/25 px-3.5 py-2 text-xs ring-1 ring-white/10 backdrop-blur">
                      <span className="text-slate-300">{s.label}</span>
                      {s.value && <span className="ml-2 tabular-nums text-white">{s.value}</span>}
                      {s.note && <span className={`ml-1.5 tabular-nums ${toneText[s.tone ?? "neutral"]}`}>{s.note}</span>}
                    </span>
                  ))}
                </div>
              )}
            </section>

            <Card id="macro" label="1 · Macro" headline={brief.macro.headline} tone={brief.macro.tone} sample={brief.macro.sample} open={open.macro} onToggle={() => toggle("macro")}>
              <ItemList items={brief.macro.items} notes={brief.macro.notes} />
              <NewsList title="Macro headlines" items={brief.macro.news} />
            </Card>
            <Card id="markets" label="2 · Markets & Sectors" headline={brief.markets.headline} tone={brief.markets.tone} sample={brief.markets.sample} open={open.markets} onToggle={() => toggle("markets")}>
              <ItemList items={brief.markets.items} notes={brief.markets.notes} />
              <SectorBars sectors={brief.markets.sectors ?? []} />
              <NewsList title="Market headlines" items={brief.markets.news} />
            </Card>
            <Card id="stocks" label="3 · Stocks to Watch" headline={brief.stocks.headline} sample={brief.stocks.sample && (brief.sampleMode || (!brief.stocks.news && !brief.stocks.results))} open={open.stocks} onToggle={() => toggle("stocks")}>
              <p className="mb-3 text-xs text-slate-500">
                Stocks with notable activity to monitor. Not recommendations.
                {brief.stocks.sample && !brief.sampleMode && (brief.stocks.news || brief.stocks.results) && (
                  <span className="ml-1 text-copper-300">Shortlist is sample data (stock prices unavailable); news and results below are live.</span>
                )}
              </p>
              <StockTabs today={brief.stocks.today} week={brief.stocks.week} />
              {watchlist && (
                <WatchlistEditor
                  list={watchlist}
                  max={SETTINGS.scoring.watchlistMax}
                  onChange={(next) => {
                    setWatchlist(next);
                    saveWatchlist(next);
                    refresh(next);
                  }}
                />
              )}
              <NewsList title="Company news" items={brief.stocks.news} />
              <ResultsList items={brief.stocks.results} />
            </Card>
            <Card id="calendar" label="4 · Calendar" headline={brief.calendar.headline} sample={brief.calendar.sample} open={open.calendar} onToggle={() => toggle("calendar")}>
              <EventList title="Today" events={brief.calendar.today} />
              <EventList title="This Week (next 7 days)" events={brief.calendar.thisWeek} />
              <EventList title="Next 2 Weeks" events={brief.calendar.next2Weeks} />
              {brief.calendar.notes?.map((n) => (
                <p key={n} className="mt-2 text-xs text-slate-500">{n}</p>
              ))}
            </Card>

            <section className={`rounded-3xl p-5 text-xs text-slate-400 ${glass}`}>
              <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em]">Data sources & delays</h2>
              <ul className="space-y-1.5">
                {brief.sources.map((s) => (
                  <li key={s.name} className="flex flex-col gap-0.5 border-b border-white/5 pb-1.5 last:border-0 sm:flex-row sm:justify-between sm:gap-3">
                    <span>
                      <span className={s.state === "ok" ? "text-sea-400" : s.state === "failed" ? "text-wine-400" : "text-slate-500"}>
                        {s.state === "ok" ? "●" : s.state === "failed" ? "✕" : "○"}
                      </span>{" "}
                      {s.name}
                      {s.detail && <span className={s.state === "failed" ? "text-wine-300" : "text-slate-500"}> ({s.detail})</span>}
                    </span>
                    <span className="pl-4 text-slate-500 sm:pl-0 sm:text-right">{s.delay}</span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </main>

      <footer className="mt-10 flex flex-col items-center gap-3 px-4 text-center text-xs text-slate-500">
        <p>Personal research tool only, not financial advice.</p>
        <form method="POST" action="/api/logout">
          <button type="submit" className="underline underline-offset-4">Lock app</button>
        </form>
      </footer>

      {/* Bottom tab bar: jumps to (and opens) each section */}
      <nav className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-ink via-ink/80 to-transparent px-4 pt-6 pb-[max(0.9rem,env(safe-area-inset-bottom))]">
        <div className={`mx-auto flex max-w-md justify-around rounded-full px-2 py-2 ${bar}`}>
          {NAV.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => jumpTo(n.id)}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-full py-1.5 text-[10px] ${open[n.id] ? "text-copper-300" : "text-slate-400"}`}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{n.icon}</svg>
              {n.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
