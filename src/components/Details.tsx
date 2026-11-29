"use client";

import { useState } from "react";
import type { CalendarEvent, DetailItem, StockIdea } from "@/lib/types";
import { biasPill, impactPill, toneText } from "@/lib/theme";

/** Grid of small stat tiles, e.g. "US 10-YEAR YIELD / 4.32% / +5 bp". */
export function ItemList({ items, notes }: { items: DetailItem[]; notes?: string[] }) {
  return (
    <div>
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {items.map((it) => (
          <li key={it.label} className="rounded-2xl bg-black/20 p-3.5 ring-1 ring-white/5">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">{it.label}</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2 tabular-nums">
              {it.value && <span className="text-lg font-medium text-slate-50">{it.value}</span>}
              {it.note && <span className={`text-sm ${toneText[it.tone ?? "neutral"]}`}>{it.note}</span>}
            </p>
          </li>
        ))}
      </ul>
      {notes?.map((n) => (
        <p key={n} className="mt-3 text-xs text-slate-500">{n}</p>
      ))}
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
            <li key={s.ticker} className="rounded-2xl bg-black/20 p-4 ring-1 ring-white/5">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-display text-xl font-medium leading-none tracking-wide text-slate-50">{s.ticker}</p>
                  <p className="mt-1 truncate text-[11px] uppercase tracking-wider text-slate-400">{s.name}</p>
                </div>
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-wine-700 text-sm font-semibold tabular-nums text-wine-300 ring-1 ring-wine-400/30"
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
    <span className="flex w-12 shrink-0 flex-col items-center rounded-xl bg-black/25 py-1.5 ring-1 ring-white/5">
      <span className="text-[10px] uppercase tracking-wider text-slate-400">{fmt({ weekday: "short" })}</span>
      <span className="font-display text-lg font-medium leading-none tabular-nums text-slate-50">{fmt({ day: "numeric" })}</span>
    </span>
  );
}

export function EventList({ title, events }: { title: string; events: CalendarEvent[] }) {
  return (
    <div className="mb-5 last:mb-0">
      <h3 className="mb-2 text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">{title}</h3>
      {events.length === 0 ? (
        <p className="text-sm text-slate-500">No major events.</p>
      ) : (
        <ul className="space-y-2">
          {events.map((e) => (
            <li key={`${e.date}-${e.title}`} className="flex items-center gap-3 rounded-2xl bg-black/20 p-2.5 ring-1 ring-white/5">
              <DateBlock date={e.date} />
              <span className="min-w-0 flex-1 text-sm">
                <span className="block text-slate-100">{e.title}</span>
                <span className="text-xs text-slate-500">
                  {e.time ? `${e.time} UK` : "Time TBC"}
                  {e.region && ` · ${e.region}`}
                </span>
              </span>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs ${impactPill[e.impact]}`}>{e.impact}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
