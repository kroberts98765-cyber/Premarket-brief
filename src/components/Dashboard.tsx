"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Briefing, EtfSection } from "@/lib/types";
import { formatUkDateTime } from "@/lib/time";
import { bar, glass } from "@/lib/theme";
import Card from "./Card";
import { EventList, ItemList, SectorBars, StockTabs } from "./Details";
import { NewsList, ResultsList } from "./News";
import { CalendarPreview, MacroPreview, MarketsPreview, StocksPreview } from "./Previews";
import WatchlistEditor from "./WatchlistEditor";
import { LogoMark, WordmarkText } from "./Wordmark";
import { EtfDetail, EtfPreview } from "./Etfs";
import QuickBrief from "./QuickBrief";
import PullToRefresh from "./PullToRefresh";
import { ETF_SETTINGS } from "@/config/etfs";
import { DEFAULT_WATCHLIST } from "@/config/calendar";
import { SETTINGS } from "@/config/settings";
import { APP, APP_FULL_NAME } from "@/config/app";

const STORAGE_KEY = "pmb:lastBriefing:v2";
const WATCHLIST_KEY = "pmb:watchlist:v1";

const MY_ETFS_KEY = "pmb:myEtfs:v1";
const LAST_ETFS_KEY = "pmb:lastEtfs:v1";

function loadList(key: string, fallback: string[]): string[] {
  try {
    const raw = localStorage.getItem(key);
    const list = raw ? (JSON.parse(raw) as unknown) : null;
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : fallback;
  } catch {
    return fallback;
  }
}

function saveList(key: string, list: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    /* not important */
  }
}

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

type SectionId = "macro" | "markets" | "stocks" | "calendar" | "etfs";

const NAV: { id: SectionId; label: string; icon: React.ReactNode }[] = [
  { id: "macro", label: "Macro", icon: <path d="M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c2.5 2.8 2.5 15.2 0 18M12 3c-2.5 2.8-2.5 15.2 0 18" /> },
  { id: "markets", label: "Markets", icon: <path d="M5 20V10M12 20V4M19 20v-7" /> },
  { id: "stocks", label: "Stocks", icon: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" /> },
  { id: "calendar", label: "Calendar", icon: <path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" /> },
  { id: "etfs", label: "ETFs", icon: <path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5" /> },
];


export default function Dashboard() {
  const [brief, setBrief] = useState<Briefing | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [watchlist, setWatchlist] = useState<string[] | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const lastGenerated = useRef<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState<Record<SectionId, boolean>>({ macro: false, markets: false, stocks: false, calendar: false, etfs: false });

  const [etfs, setEtfs] = useState<EtfSection | null>(null);
  const [myEtfs, setMyEtfs] = useState<string[] | null>(null);

  /** The ETFs & Indices section loads separately, after the main briefing, to spread out data requests. */
  const loadEtfs = useCallback(async (list?: string[]) => {
    try {
      const mine = list ?? loadList(MY_ETFS_KEY, []);
      const res = await fetch(`/api/etfs?mine=${encodeURIComponent(mine.join(","))}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as EtfSection;
      setEtfs(data);
      try {
        localStorage.setItem(LAST_ETFS_KEY, JSON.stringify(data));
      } catch {
        /* not important */
      }
    } catch {
      /* keep showing the last saved ETF section */
    }
  }, []);

  const showToast = (text: string, ok: boolean) => {
    setToast({ text, ok });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  };

  const refresh = useCallback(async (list?: string[], quiet = false) => {
    setLoading(true);
    setError(null);
    setElapsed(0);
    const started = Date.now();
    const tick = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), 65_000);
    try {
      const wl = list ?? loadWatchlist();
      const res = await fetch(`/api/brief?watchlist=${encodeURIComponent(wl.join(","))}`, { cache: "no-store", signal: abort.signal });
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!res.ok) throw new Error(res.status === 504 ? "the server took too long" : `server replied ${res.status}`);
      const data = (await res.json()) as Briefing;
      const same = lastGenerated.current === data.generatedAt;
      lastGenerated.current = data.generatedAt;
      setBrief(data);
      save(data);
      void loadEtfs();
      if (!quiet) {
        const bad = data.sources.filter((s) => s.state === "failed").length;
        if (same) showToast("Already up to date (refreshed moments ago)", true);
        else if (bad) showToast(`Updated · ${bad} source${bad === 1 ? "" : "s"} had problems (details at the bottom)`, false);
        else showToast(`Updated in ${Math.max(1, Math.round((Date.now() - started) / 1000))}s · all sources working`, true);
      }
    } catch (e) {
      const msg =
        e instanceof Error && e.name === "AbortError"
          ? "it took too long"
          : e instanceof TypeError
            ? "couldn't reach the server, check your connection"
            : e instanceof Error
              ? e.message
              : "unknown error";
      setError(`Couldn't refresh (${msg}). Showing the last saved briefing. Try again in a minute.`);
    } finally {
      clearInterval(tick);
      clearTimeout(timeout);
      setLoading(false);
    }
  }, [loadEtfs]);

  useEffect(() => {
    const saved = loadSaved();
    if (saved) setBrief(saved); // show instantly
    const wl = loadWatchlist();
    setWatchlist(wl);
    setMyEtfs(loadList(MY_ETFS_KEY, []));
    try {
      const lastEtfs = localStorage.getItem(LAST_ETFS_KEY);
      if (lastEtfs) setEtfs(JSON.parse(lastEtfs) as EtfSection);
    } catch {
      /* not important */
    }
    refresh(wl, true); // then fetch fresh data (no "updated" message on first load)
  }, [refresh]);

  const pullRefresh = useCallback(() => {
    void refresh();
  }, [refresh]);

  const toggle = (id: SectionId) => setOpen((o) => ({ ...o, [id]: !o[id] }));
  const jumpTo = (id: SectionId) => {
    setOpen((o) => ({ ...o, [id]: true }));
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const failed = brief?.sources.filter((s) => s.state === "failed") ?? [];
  const partlySample =
    !!brief && !brief.sampleMode && [brief.macro.sample, brief.markets.sample, brief.stocks.sample, brief.calendar.sample].some(Boolean);
  const ageHours = brief ? (Date.now() - new Date(brief.generatedAt).getTime()) / 3_600_000 : 0;

  return (
    <div className="mx-auto max-w-6xl pb-32">
      <PullToRefresh onRefresh={pullRefresh} busy={loading} />
      <header className="sticky top-0 z-20 bg-gradient-to-b from-ink via-ink/90 to-transparent px-4 pb-4 pt-[max(0.9rem,env(safe-area-inset-top))]">
        <div className={`flex items-center gap-3 rounded-3xl py-2.5 pl-3 pr-2.5 ${bar}`}>
          <LogoMark size={40} />
          <div className="min-w-0 flex-1">
            <h1 className="min-w-0" aria-label={APP_FULL_NAME}>
              <WordmarkText />
            </h1>
            <div className="mt-1 flex min-w-0 items-center gap-2">
              <p className="truncate text-[11px] text-slate-400">Updated {brief ? `${formatUkDateTime(brief.generatedAt)} UK` : "…"}</p>
              {(brief?.sampleMode || partlySample) && (
                <span className="shrink-0 whitespace-nowrap rounded-full bg-white/5 px-1.5 py-px text-[9px] font-medium uppercase tracking-wider text-slate-400 ring-1 ring-white/10">
                  {brief?.sampleMode ? "Sample data" : "Partly sample"}
                </span>
              )}
            </div>
          </div>
        </div>
        {loading && (
          <div className="mx-6 mt-1.5 h-0.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Refreshing">
            <div className="h-full w-1/3 animate-indeterminate rounded-full bg-gradient-to-r from-wine-300 to-wine-500" />
          </div>
        )}
      </header>

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-30 flex justify-center px-4 pb-[env(safe-area-inset-bottom)]" role="status">
          <p className={`rounded-full px-4 py-2 text-sm shadow-xl ring-1 backdrop-blur-xl ${toast.ok ? "bg-ink-800/95 text-sea-300 ring-sea-400/30" : "bg-ink-800/95 text-copper-300 ring-copper-400/30"}`}>
            {toast.text}
          </p>
        </div>
      )}

      <main className={`space-y-4 px-4 pt-2 transition-opacity ${loading && brief ? "opacity-70" : ""}`} aria-busy={loading}>
        {loading && <p className="text-center text-xs text-slate-400">Fetching market data, calendar, news and scores…{elapsed >= 8 ? " (first refresh of the day can take up to 30s)" : ""}</p>}
        {!loading && brief && ageHours >= 6 && (
          <p className="rounded-2xl bg-white/5 p-3 text-sm text-slate-300 ring-1 ring-white/10">
            This briefing is from {formatUkDateTime(brief.generatedAt)} UK. Tap Refresh for the latest.
          </p>
        )}
        {error && <p className="rounded-2xl bg-wine-500/15 p-3 text-sm text-wine-300 ring-1 ring-wine-400/30">{error}</p>}
        {failed.length > 0 && (
          <p className="rounded-2xl bg-copper-500/10 p-3 text-sm text-copper-300 ring-1 ring-copper-400/30">
            Some sources failed: {failed.map((s) => `${s.name.split(" (")[0]}${s.detail ? ` (${s.detail})` : ""}`).join(", ")}. Everything else is shown.
          </p>
        )}

        {!brief ? (
          <div className="space-y-4" aria-hidden>
            <div className="h-28 animate-pulse rounded-3xl bg-white/[0.06]" />
            <div className="grid gap-4 md:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-40 animate-pulse rounded-3xl bg-white/[0.045]" />
              ))}
            </div>
          </div>
        ) : (
          <>
            <QuickBrief brief={brief} etfs={etfs} />


            <div className="grid items-stretch gap-4 md:grid-cols-2">

            <Card id="macro" label="1 · Macro" headline={brief.macro.headline} tone={brief.macro.tone} sample={brief.macro.sample} open={open.macro} wide={open.markets} onToggle={() => toggle("macro")} preview={<MacroPreview macro={brief.macro} />}>
              <ItemList items={brief.macro.items} notes={brief.macro.notes} />
              <NewsList title="Macro headlines" items={brief.macro.news} />
            </Card>
            <Card id="markets" label="2 · Markets & Sectors" headline={brief.markets.headline} tone={brief.markets.tone} sample={brief.markets.sample} open={open.markets} wide={open.macro} onToggle={() => toggle("markets")} preview={<MarketsPreview markets={brief.markets} />}>
              <ItemList items={brief.markets.items} notes={brief.markets.notes} />
              <SectorBars sectors={brief.markets.sectors ?? []} />
              <NewsList title="Market headlines" items={brief.markets.news} />
            </Card>
            <Card id="stocks" label="3 · Stocks to Watch" headline={brief.stocks.headline} sample={brief.stocks.sample && (brief.sampleMode || (!brief.stocks.news && !brief.stocks.results))} open={open.stocks} wide={open.calendar} onToggle={() => toggle("stocks")} preview={<StocksPreview stocks={brief.stocks} />}>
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
            <Card id="calendar" label="4 · Calendar" headline={brief.calendar.headline} sample={brief.calendar.sample} open={open.calendar} wide={open.stocks} onToggle={() => toggle("calendar")} preview={<CalendarPreview calendar={brief.calendar} />}>
              <EventList title="Today" events={brief.calendar.today} />
              <EventList title="This Week (next 7 days)" events={brief.calendar.thisWeek} />
              <EventList title="Next 2 Weeks" events={brief.calendar.next2Weeks} />
              {brief.calendar.notes?.map((n) => (
                <p key={n} className="mt-2 text-xs text-slate-500">{n}</p>
              ))}
            </Card>
            <Card
              id="etfs"
              label="5 · ETFs & Indices"
              headline={etfs?.headline ?? "Loading the long-term view…"}
              tone={etfs?.tone}
              sample={etfs?.sample}
              open={open.etfs}
              wide
              onToggle={() => toggle("etfs")}
              preview={<EtfPreview section={etfs} />}
            >
              {etfs ? (
                <EtfDetail
                  section={etfs}
                  editor={
                    myEtfs && (
                      <WatchlistEditor
                        list={myEtfs}
                        max={ETF_SETTINGS.myEtfsMax}
                        title="My ETFs"
                        help="Add US-listed ETFs you hold or are researching. They appear in a 'My ETFs' group above."
                        noun="ETFs"
                        example="VOO"
                        onChange={(next) => {
                          setMyEtfs(next);
                          saveList(MY_ETFS_KEY, next);
                          void loadEtfs(next);
                        }}
                      />
                    )
                  }
                />
              ) : (
                <p className="text-sm text-slate-500">Loading…</p>
              )}
            </Card>
            </div>

            <section className={`rounded-3xl p-5 text-xs text-slate-400 ${glass}`}>
              <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em]">Data sources & delays</h2>
              <p className="mb-3 text-slate-500">
                Refresh asks every source again. To stay within limits, each source&apos;s answer is reused for a short time: prices about 5 min, index
                levels 15 min, news 10 min, calendars 3 hours, 52-week data 1 day.
              </p>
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
        <p>{APP.footer}</p>
        <a href="/system" className="underline underline-offset-4">
          Setup & status
        </a>
        <form method="POST" action="/api/logout">
          <button type="submit" className="underline underline-offset-4">Lock app</button>
        </form>
      </footer>

      {/* Bottom tab bar: jumps to (and opens) each section */}
      <nav className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-ink via-ink/80 to-transparent px-4 pt-6 pb-[max(0.9rem,env(safe-area-inset-bottom))]">
        <div className={`mx-auto flex max-w-lg justify-around rounded-3xl px-2 py-2 ${bar}`}>
          {NAV.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => jumpTo(n.id)}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[10px] ${open[n.id] ? "text-wine-300" : "text-slate-400"}`}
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
