"use client";

/** Building blocks for the Today dashboard. */
import Link from "next/link";
import { LongScoreLine, TickerLink } from "./Ticker";
import { useEffect, useState } from "react";
import type { Briefing, CalendarEvent, DetailItem, EtfSection, StockIdea } from "@/lib/types";
import { biasPill, impactPill, toneWord } from "@/lib/theme";
import { diffSnapshots, loadSnapshots, previousSnapshot, quickLines, saveSnapshot, shortDay, snapshotOf, type Change, type DaySnapshot } from "@/lib/quickBrief";
import { eventWeek, moodCounts } from "./Widgets";
import { NewsList, ResultsList } from "./News";
import { HiddenNote } from "./ViewSwitch";
import { filterEvents } from "@/lib/prefs";
import WatchlistEditor from "./WatchlistEditor";
import { useBrief } from "./BriefProvider";
import { SETTINGS } from "@/config/settings";
import { formatUkDay } from "@/lib/time";

// ---------------- Number cards ----------------

const SHORT: Record<string, string> = { "US 10-year yield": "US 10-year yield", "VIX (fear gauge)": "VIX · fear gauge", "Dollar index": "Dollar" };

function changePill(item: DetailItem) {
  const t = item.tone ?? "neutral";
  return t === "positive" ? "bg-sea-500/20 text-sea-300 ring-sea-400/30" : t === "negative" ? "bg-wine-500/30 text-wine-300 ring-wine-400/30" : "bg-white/5 text-slate-300 ring-white/10";
}

function caption(item: DetailItem) {
  const n = item.note ?? "";
  const dir = /^\+/.test(n) && !/^\+0(\.0+)?\b/.test(n) ? "Up" : /^-/.test(n) ? "Down" : "Flat";
  return `${dir} today`;
}

function Kpi({ item, href }: { item?: DetailItem; href: string }) {
  if (!item) return null;
  return (
    <Link href={href} className="glass-panel flex flex-col rounded-3xl p-4 transition active:scale-[0.98]">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs text-slate-400">{SHORT[item.label] ?? item.label}</p>
        {item.note && <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] tabular-nums ring-1 ${changePill(item)}`}>{item.note}</span>}
      </div>
      <p className="mt-2 font-display text-2xl font-medium tabular-nums tracking-tight text-white sm:text-[1.7rem]">{item.value}</p>
      <p className="mt-auto pt-2 text-xs text-slate-300">{caption(item)}</p>
      {item.source && <p className="truncate text-[10px] text-slate-500">{item.source}</p>}
    </Link>
  );
}

export function KpiRow({ brief }: { brief: Briefing }) {
  const find = (items: DetailItem[], p: string) => items.find((i) => i.label.startsWith(p));
  // Index cards open Markets; yield and VIX open Macro.
  const picks = [
    { item: find(brief.markets.items, "S&P"), href: "/markets" },
    { item: find(brief.markets.items, "FTSE"), href: "/markets" },
    { item: find(brief.macro.items, "US 10-year"), href: "/macro" },
    { item: find(brief.macro.items, "VIX"), href: "/macro" },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {picks.map((p, i) => (
        <Kpi key={p.item?.label ?? i} item={p.item} href={p.href} />
      ))}
    </div>
  );
}

// ---------------- Stat stack (beside the chart) ----------------

export function StatStack({ brief }: { brief: Briefing }) {
  const lines = quickLines(brief);
  const sectors = brief.markets.sectors ?? [];
  const c = moodCounts(sectors);
  const top = brief.stocks.today[0];
  const seg = (n: number) => `${c.total ? (n / c.total) * 100 : 0}%`;
  return (
    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
      <Link href="/macro" className="glass-panel block rounded-3xl p-4">
        <p className="text-xs text-slate-400">Today&apos;s tone</p>
        <p className="mt-1 font-display text-2xl font-medium text-white">{toneWord[brief.macro.tone]}</p>
        <p className="mt-1 text-xs leading-snug text-slate-400">{lines[0].text}</p>
      </Link>
      <Link href="/sectors" className="glass-panel block rounded-3xl p-4">
        <p className="text-xs text-slate-400">Sectors</p>
        <p className="mt-1 font-display text-2xl font-medium text-white">
          {c.up} <span className="text-base text-slate-400">of {c.total || 11} up</span>
        </p>
        <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-white/5" aria-label={`${c.up} up, ${c.flat} flat, ${c.down} down`}>
          <span className="bg-sea-400" style={{ width: seg(c.up) }} />
          <span className="bg-slate-500" style={{ width: seg(c.flat) }} />
          <span className="bg-wine-400" style={{ width: seg(c.down) }} />
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          <span className="text-sea-300">{c.up} up</span> · {c.flat} flat · <span className="text-wine-300">{c.down} down</span>
        </p>
      </Link>
      <div className="glass-panel rounded-3xl p-4">
        <p className="text-xs text-slate-400">Top name to monitor</p>
        {top ? (
          <>
            <p className="mt-1 flex items-center gap-2">
              <TickerLink symbol={top.ticker} className="font-display text-2xl font-medium text-white">{top.ticker}</TickerLink>
              <span className={`rounded-full px-2 py-0.5 text-[11px] capitalize ${biasPill[top.bias]}`}>{top.bias}</span>
              <span className="ml-auto rounded-full bg-accent-500/40 px-2 py-0.5 text-xs tabular-nums text-accent-200 ring-1 ring-accent-400/40">{top.score}</span>
            </p>
            <p className="mt-1 line-clamp-2 text-xs leading-snug text-slate-400">{top.reason}</p>
          </>
        ) : (
          <p className="mt-1 text-sm text-slate-500">Nothing notable right now.</p>
        )}
      </div>
    </div>
  );
}

// ---------------- Worth your attention ----------------

function useSinceYesterday(brief: Briefing, etfs: EtfSection | null) {
  const [state, setState] = useState<{ prev?: DaySnapshot; changes: Change[] }>({ changes: [] });
  useEffect(() => {
    const snap = snapshotOf(brief, etfs);
    const list = brief.sampleMode ? loadSnapshots() : saveSnapshot(snap);
    const prev = previousSnapshot(list, snap.date);
    const cur = list.find((s) => s.date === snap.date) ?? snap;
    setState({ prev, changes: prev ? diffSnapshots(prev, cur) : [] });
  }, [brief, etfs]);
  return state;
}

const changeIcon: Record<Change["kind"], string> = { up: "▲", down: "▼", info: "•" };
const changeStyle: Record<Change["kind"], string> = { up: "text-sea-300", down: "text-wine-300", info: "text-white/60" };

export function AttentionCard({ brief, etfs }: { brief: Briefing; etfs: EtfSection | null }) {
  const { prev, changes } = useSinceYesterday(brief, etfs);
  const upcoming = [...brief.calendar.today, ...brief.calendar.thisWeek, ...brief.calendar.next2Weeks];
  const next = upcoming.find((e) => e.impact === "High");
  return (
    <section className="glass-accent flex h-full flex-col rounded-3xl p-5" aria-label="Worth your attention">
      <p className="text-sm font-medium text-white">Worth your attention</p>
      {next ? (
        <div className="mt-3">
          <p className="text-xs text-white/70">Next big event</p>
          <p className="mt-0.5 font-display text-xl font-medium leading-snug text-white">{next.title}</p>
          <p className="text-sm text-white/80">
            {formatUkDay(next.date)}
            {next.time ? ` · ${/^\d\d:\d\d$/.test(next.time) ? `${next.time} UK` : next.time}` : ""}
          </p>
        </div>
      ) : (
        <p className="mt-3 text-sm text-white/80">No high-impact events in the next 3 weeks.</p>
      )}
      <div className="mt-4 border-t border-white/15 pt-3">
        <p className="text-xs text-white/70">{prev ? `Since ${shortDay(prev.date)}` : "Since yesterday"}</p>
        {brief.sampleMode ? (
          <p className="mt-1 text-sm text-white/70">Changes appear once live data is on.</p>
        ) : !prev ? (
          <p className="mt-1 text-sm text-white/70">Saved today on this device. Changes show from your next day&apos;s visit.</p>
        ) : changes.length === 0 ? (
          <p className="mt-1 text-sm text-white/80">No major changes.</p>
        ) : (
          <ul className="mt-1 space-y-1">
            {changes.slice(0, 5).map((c) => (
              <li key={c.text} className="flex gap-2 text-sm leading-snug text-white">
                <span className={`w-3 shrink-0 text-[9px] leading-[1.35rem] ${changeStyle[c.kind]}`} aria-hidden>
                  {changeIcon[c.kind]}
                </span>
                {c.text}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

// ---------------- Week schedule ----------------

const loadDot = { High: "bg-wine-400", Medium: "bg-slate-300", Low: "bg-slate-600" } as const;

export function WeekSchedule({ brief }: { brief: Briefing }) {
  const { days, load } = eventWeek(brief);
  const [sel, setSel] = useState(days[0]);
  const [showAll, setShowAll] = useState(false);
  const { prefs } = useBrief();
  const all = [...brief.calendar.today, ...brief.calendar.thisWeek];
  const dayEvents: CalendarEvent[] = all.filter((e) => e.date === sel);
  const filtered = filterEvents(dayEvents, prefs.noise);
  const events = showAll ? dayEvents : filtered.shown;
  const dt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...o }).format(new Date(`${d}T12:00:00Z`));
  return (
    <section className="glass-panel flex h-full flex-col rounded-3xl p-4 sm:p-5" aria-label="This week">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-100">This week</p>
        <Link href="/calendar" className="text-xs text-accent-300">
          Full calendar →
        </Link>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1" role="tablist" aria-label="Pick a day">
        {days.map((d, i) => (
          <button
            key={d}
            type="button"
            role="tab"
            aria-selected={sel === d}
            onClick={() => setSel(d)}
            className={`flex flex-col items-center rounded-2xl py-2 text-center transition ${sel === d ? "bg-accent-500/60 text-white shadow-[0_0_20px_-6px_rgb(var(--accent-400)/0.9)] ring-1 ring-accent-300/40" : "text-slate-400 hover:bg-white/[0.04]"}`}
          >
            <span className="text-[10px]">{i === 0 ? "Today" : dt(d, { weekday: "short" })}</span>
            <span className="font-display text-lg leading-tight text-slate-100">{dt(d, { day: "numeric" })}</span>
            <span className={`mt-1 h-1.5 w-1.5 rounded-full ${loadDot[load[i]]}`} title={`${load[i]} event load`} />
          </button>
        ))}
      </div>
      <ul className="mt-3 flex-1 divide-y divide-white/5">
        {events.length === 0 && <li className="py-3 text-sm text-slate-500">No major events this day.</li>}
        {events.map((e) => (
          <li key={`${e.date}-${e.title}`} className="flex items-center gap-3 py-2.5">
            <span className="w-16 shrink-0 text-xs tabular-nums text-slate-400">{e.time ? (/^\d\d:\d\d$/.test(e.time) ? e.time : e.time.replace("US ", "")) : "TBC"}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm text-slate-100">{e.title}</span>
              {e.detail && <span className="block truncate text-[11px] text-slate-500">{e.detail}</span>}
            </span>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${impactPill[e.impact]}`}>{e.impact}</span>
          </li>
        ))}
      </ul>
      <HiddenNote n={filtered.hidden} open={showAll} onToggle={() => setShowAll((x) => !x)} />
      <p className="mt-2 text-[10px] text-slate-500">
        Day load: <span className="text-wine-300">●</span> High <span className="text-slate-300">●</span> Medium <span className="text-slate-600">●</span> Low · UK times
      </p>
    </section>
  );
}

// ---------------- Names to monitor table ----------------

function NameRow({ s }: { s: StockIdea }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="border-t border-white/5 first:border-0">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-4 py-3 text-left hover:bg-white/[0.03] md:grid-cols-[minmax(0,1.3fr)_4rem_6rem_minmax(0,1.6fr)_1rem]">
        <span className="min-w-0">
          <span className="flex items-center gap-2">
            <span className="font-display text-base font-medium tracking-wide text-white">{s.ticker}</span>
            {s.watchlist && <span className="rounded-full bg-white/10 px-1.5 py-px text-[9px] uppercase tracking-wider text-slate-200 ring-1 ring-white/15">Watchlist</span>}
          </span>
          <span className="block truncate text-[11px] text-slate-500">{s.name}</span>
        </span>
        <span className="justify-self-start rounded-full bg-accent-500/40 px-2.5 py-0.5 text-sm tabular-nums text-accent-200 ring-1 ring-accent-400/40">{s.score}</span>
        <span className={`justify-self-start rounded-full px-2.5 py-0.5 text-xs capitalize ${biasPill[s.bias]}`}>{s.bias}</span>
        <span className="hidden truncate text-sm text-slate-300 md:block">{s.catalyst}</span>
        <span className={`hidden text-slate-500 transition-transform md:block ${open ? "rotate-180" : ""}`} aria-hidden>
          ▾
        </span>
      </button>
      {open && (
        <div className="px-4 pb-4 text-sm text-slate-300">
          <p className="md:hidden text-xs text-slate-500">Catalyst: {s.catalyst}</p>
          <p className="mt-1">{s.reason}</p>
          {s.breakdown && <p className="mt-2 text-[11px] text-slate-500">Score: {s.breakdown.map((b) => `${b.label} ${b.label === "Watchlist" ? "+" : ""}${b.points}`).join(" · ")}</p>}
          <LongScoreLine symbol={s.ticker} />
          <TickerLink symbol={s.ticker} className="mt-3 inline-flex items-center gap-1 rounded-full bg-white/5 px-3 py-1.5 text-xs text-accent-300 ring-1 ring-white/10">
            Full details for {s.ticker} <span aria-hidden>→</span>
          </TickerLink>
        </div>
      )}
    </li>
  );
}

function More({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-t border-white/10">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between px-4 py-3 text-sm text-slate-200">
        {title}
        <span className={`text-slate-500 transition-transform ${open ? "rotate-180" : ""}`}>▾</span>
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

export function NamesTable({ brief, defaultTab = "today" }: { brief: Briefing; defaultTab?: "today" | "week" }) {
  const [tab, setTab] = useState<"today" | "week">(defaultTab);
  const { watchlist, setWatchlist } = useBrief();
  const rows = tab === "today" ? brief.stocks.today : brief.stocks.week;
  const sample = brief.stocks.sample && brief.sampleMode;
  return (
    <section className="glass-panel overflow-hidden rounded-3xl" aria-label="Names to monitor">
      <div className="flex flex-wrap items-center gap-3 p-4 sm:p-5">
        <div className="min-w-0 flex-1 basis-64">
          <p className="text-sm font-medium text-slate-100">
            Names to monitor {sample && <span className="ml-1 rounded-full bg-white/5 px-1.5 py-px text-[9px] uppercase tracking-wider text-slate-400 ring-1 ring-white/10">Sample</span>}
          </p>
          <p className="text-xs text-slate-500">Stocks with notable activity to monitor. Not recommendations. Tap a row for the reason.</p>
        </div>
        <div className="glass-pill flex w-full rounded-full p-1 sm:w-auto" role="tablist">
          {(["today", "week"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`flex-1 rounded-full px-3 py-1 text-xs sm:flex-none ${tab === t ? "bg-accent-500/60 text-white" : "text-slate-400"}`}>
              {t === "today" ? `Today (${brief.stocks.today.length})` : `This week (${brief.stocks.week.length})`}
            </button>
          ))}
        </div>
      </div>
      <div className="hidden grid-cols-[minmax(0,1.3fr)_4rem_6rem_minmax(0,1.6fr)_1rem] gap-3 bg-white/[0.04] px-4 py-2 text-[11px] text-slate-400 md:grid">
        <span>Name</span>
        <span>Score</span>
        <span>Bias</span>
        <span>Catalyst</span>
        <span />
      </div>
      <ul>
        {rows.length === 0 && <li className="px-4 py-4 text-sm text-slate-500">Nothing notable right now.</li>}
        {rows.map((s) => (
          <NameRow key={`${tab}-${s.ticker}`} s={s} />
        ))}
      </ul>
      <More title={`Your watchlist (${watchlist?.length ?? 0})`}>{watchlist && <WatchlistEditor list={watchlist} max={SETTINGS.scoring.watchlistMax} onChange={setWatchlist} />}</More>
      {brief.stocks.news && (
        <More title={`Company news (${brief.stocks.news.length})`}>
          <NewsList title="Company news" items={brief.stocks.news} />
        </More>
      )}
      {brief.stocks.results && (
        <More title={`Recent earnings results (${brief.stocks.results.length})`}>
          <ResultsList items={brief.stocks.results} />
        </More>
      )}
    </section>
  );
}
