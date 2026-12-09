"use client";

import { useState } from "react";
import { useBrief } from "./BriefProvider";
import { HiddenNote } from "./ViewSwitch";
import { filterEvents } from "@/lib/prefs";
import { TickerLink } from "./Ticker";
import type { CalendarEvent, DetailItem, SectorPerf, StockIdea } from "@/lib/types";
import { biasPill, impactPill, toneText } from "@/lib/theme";

/** Grid of small stat tiles, e.g. "US 10-YEAR YIELD / 4.32% / +5 bp". */
export function ItemList({ items, notes }: { items: DetailItem[]; notes?: string[] }) {
  return (
    <div>
      <ul className={`grid grid-cols-2 gap-2.5 ${items.length === 4 ? "lg:grid-cols-4" : "sm:grid-cols-3"}`}>
        {items.map((it) => (
          <li key={it.label} className="rounded-2xl bg-white/[0.03] p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">{it.label}</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2 tabular-nums">
              {it.value && <span className="text-lg font-medium text-slate-50">{it.value}</span>}
              {it.note && <span className={`text-sm ${toneText[it.tone ?? "neutral"]}`}>{it.note}</span>}
            </p>
            {it.source && <p className="mt-1 truncate text-[10px] text-slate-500">{it.source}</p>}
          </li>
        ))}
      </ul>
      {notes && notes.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {notes.map((n) => (
            <li key={n} className="flex gap-2 text-sm leading-snug text-slate-300">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-500" />
              <span>{n}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Diverging bar list: one row per sector, bars grow right (up) or left (down) from a centre line.
 * Name and value are always written as text, so colour is never the only signal.
 */
export function SectorBars({ sectors }: { sectors: SectorPerf[] }) {
  if (sectors.length === 0) return null;
  const max = Math.max(0.5, ...sectors.map((s) => Math.abs(s.changePct)));
  return (
    <div className="mt-5">
      <h3 className="mb-2 text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">US sector performance</h3>
      <ul className="space-y-1" role="list">
        {sectors.map((s) => {
          const w = (Math.abs(s.changePct) / max) * 100;
          const up = s.changePct >= 0;
          return (
            <li
              key={s.symbol}
              className="grid grid-cols-[minmax(0,8.5rem)_1fr_3.5rem] items-center gap-3 rounded-lg px-1 py-1 text-sm hover:bg-white/5 sm:grid-cols-[11rem_1fr_3.5rem]"
              title={`${s.name} (${s.symbol}): ${s.changePct >= 0 ? "+" : ""}${s.changePct.toFixed(2)}%`}
            >
              <span className="truncate text-slate-300">{s.name}</span>
              <span className="relative h-3">
                <span className="absolute inset-y-0 left-1/2 w-px bg-white/15" aria-hidden />
                <span
                  className={`absolute inset-y-0 ${up ? "left-1/2 rounded-r bg-up" : "right-1/2 rounded-l bg-down"}`}
                  style={{ width: `${w / 2}%` }}
                  aria-hidden
                />
              </span>
              <span className="text-right tabular-nums text-slate-200">
                {s.changePct >= 0 ? "+" : ""}
                {s.changePct.toFixed(1)}%
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[10px] text-slate-500">Sector ETFs (XLK, XLF, …) via Finnhub · latest US session</p>
    </div>
  );
}

/** Pill toggle between Today and This Week, then a tile grid of stocks. */
export function StockTabs({ today, week }: { today: StockIdea[]; week: StockIdea[] }) {
  const [tab, setTab] = useState<"today" | "week">("today");
  const stocks = tab === "today" ? today : week;
  return (
    <div>
      <div className="mb-4 inline-flex rounded-full bg-black/25 p-1 ring-1 ring-white/10">
        {(["today", "week"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-1.5 text-sm transition-colors ${tab === t ? "bg-white/15 text-white" : "text-slate-400"}`}
          >
            {t === "today" ? `Today (${today.length})` : `This Week (${week.length})`}
          </button>
        ))}
      </div>
      {stocks.length === 0 ? (
        <p className="text-sm text-slate-500">Nothing notable right now.</p>
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {stocks.map((s) => (
            <li key={s.ticker} className="rounded-2xl bg-white/[0.03] p-4">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-display text-xl font-medium leading-none tracking-wide text-slate-50">
                    <TickerLink symbol={s.ticker}>{s.ticker} <span className="text-sm text-slate-500">›</span></TickerLink>
                    {s.watchlist && (
                      <span className="rounded-full bg-white/10 px-1.5 py-px font-sans text-[9px] uppercase tracking-wider text-slate-200 ring-1 ring-white/15">
                        Watchlist
                      </span>
                    )}
                  </p>
                  <p className="mt-1 truncate text-[11px] uppercase tracking-wider text-slate-400">{s.name}</p>
                </div>
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-600 text-sm font-semibold tabular-nums text-accent-200 ring-1 ring-accent-400/40"
                  title="Activity score out of 100"
                >
                  {s.score}
                </span>
              </div>
              <p className="mt-3 text-sm leading-snug text-slate-300">{s.reason}</p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="truncate text-xs text-slate-500">Catalyst: {s.catalyst}</span>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs capitalize ${biasPill[s.bias]}`}>{s.bias}</span>
              </div>
              {s.breakdown && s.breakdown.length > 0 && (
                <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
                  Score: {s.breakdown.map((b) => `${b.label} ${b.label === "Watchlist" ? "+" : ""}${b.points}`).join(" · ")}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DateBlock({ date }: { date: string }) {
  const d = new Date(`${date}T12:00:00Z`);
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", ...o }).format(d);
  return (
    <span className="flex w-12 shrink-0 flex-col items-center py-1">
      <span className="text-[10px] uppercase tracking-wider text-slate-400">{fmt({ weekday: "short" })}</span>
      <span className="font-display text-lg font-medium leading-none tabular-nums text-slate-50">{fmt({ day: "numeric" })}</span>
    </span>
  );
}

export function EventList({ title, events: all }: { title: string; events: CalendarEvent[] }) {
  const { prefs } = useBrief();
  const [showAll, setShowAll] = useState(false);
  const { shown, hidden } = filterEvents(all, prefs.noise);
  const events = showAll ? all : shown;
  return (
    <div className="mb-5 last:mb-0">
      <h3 className="mb-2 text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">{title}</h3>
      {events.length === 0 ? (
        <p className="text-sm text-slate-500">{all.length ? "Only low-importance events." : "No major events."}</p>
      ) : (
        <ul className="space-y-2">
          {events.map((e) => (
            <li key={`${e.date}-${e.title}`} className="flex items-center gap-3 rounded-2xl bg-white/[0.03] p-2.5">
              <DateBlock date={e.date} />
              <span className="min-w-0 flex-1 text-sm">
                <span className="flex flex-wrap items-center gap-x-2 text-slate-100">
                  {e.title}
                  {e.watchlist && (
                    <span className="rounded-full bg-white/10 px-1.5 py-px text-[9px] uppercase tracking-wider text-slate-200 ring-1 ring-white/15">Watchlist</span>
                  )}
                </span>
                <span className="block text-xs text-slate-500">
                  {e.time ? (/^\d\d:\d\d$/.test(e.time) ? `${e.time} UK` : e.time) : "Time TBC"}
                  {e.region && ` · ${e.region}`}
                  {e.kind === "earnings" ? " · Earnings" : e.kind === "central-bank" ? " · Central bank" : ""}
                </span>
                {e.detail && <span className="block text-xs text-slate-400">{e.detail}</span>}
              </span>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs ${impactPill[e.impact]}`}>{e.impact}</span>
            </li>
          ))}
        </ul>
      )}
      <HiddenNote n={hidden} open={showAll} onToggle={() => setShowAll((x) => !x)} />
    </div>
  );
}
