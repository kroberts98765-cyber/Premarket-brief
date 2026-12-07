"use client";

import Link from "next/link";
import type { Briefing, CalendarEvent, Impact, SectorPerf } from "@/lib/types";
import { glass } from "@/lib/theme";
import { addDays, ukToday } from "@/lib/time";

const FLAT = 0.15; // sector moves smaller than ±0.15% count as flat

export function moodCounts(sectors: SectorPerf[]) {
  const up = sectors.filter((s) => s.changePct >= FLAT).length;
  const down = sectors.filter((s) => s.changePct <= -FLAT).length;
  return { up, down, flat: sectors.length - up - down, total: sectors.length };
}

/** "Market mood": how many US sectors are up, flat and down today, as overlapping bubbles. */
export function MarketMood({ brief }: { brief: Briefing }) {
  const sectors = brief.markets.sectors ?? [];
  const c = moodCounts(sectors);
  const pct = (n: number) => (c.total ? Math.round((n / c.total) * 100) : 0);
  const items = [
    { key: "up", label: "Up", n: c.up, fill: "bg-sea-500/80", ring: "ring-sea-300/60", text: "text-sea-300" },
    { key: "flat", label: "Flat", n: c.flat, fill: "bg-slate-500/70", ring: "ring-slate-300/50", text: "text-slate-300" },
    { key: "down", label: "Down", n: c.down, fill: "bg-wine-400/80", ring: "ring-wine-300/60", text: "text-wine-300" },
  ].sort((a, b) => b.n - a.n);
  // Biggest group: large solid circle on the left. The other two: smaller rings on the right, so nothing covers a number.
  const size = (n: number, i: number) => (i === 0 ? 8.5 : Math.max(3.4, Math.min(5.6, 8.5 * Math.sqrt(n / Math.max(1, items[0].n)))));
  const pos = ["left-0 top-1/2 -translate-y-1/2", "right-0 top-0", "right-3 bottom-0"];
  const headline = c.total === 0 ? "No sector data yet" : `${c.up} of ${c.total} sectors up today`;

  return (
    <section className={`flex h-full flex-col rounded-3xl p-4 sm:p-5 ${glass}`} aria-label="Market mood">
      <p className="text-xs text-slate-400">Market mood</p>
      <p className="mt-1 font-display text-base font-medium text-slate-50">{headline}</p>
      {c.total > 0 && (
        <div className="relative mx-auto my-4 h-44 w-60" aria-hidden>
          {items.map((it, i) =>
            it.n > 0 || i === 0 ? (
              <span
                key={it.key}
                className={`absolute flex items-center justify-center rounded-full ${pos[i]} ${i === 0 ? `${it.fill} shadow-[0_0_40px_-6px_rgb(255_255_255/0.25)]` : `z-10 bg-ink-800/80 ring-2 ${it.ring} backdrop-blur`}`}
                style={{ width: `${size(it.n, i)}rem`, height: `${size(it.n, i)}rem` }}
              >
                <span className={`font-display font-medium tabular-nums ${i === 0 ? "text-3xl text-white" : "text-base text-white"}`}>{pct(it.n)}%</span>
              </span>
            ) : null,
          )}
        </div>
      )}
      <div className="mt-auto grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center">
        {(["up", "flat", "down"] as const).map((k) => {
          const it = items.find((x) => x.key === k)!;
          return (
            <div key={k}>
              <p className={`text-lg tabular-nums ${it.text}`}>{pct(it.n)}%</p>
              <p className="text-[11px] text-slate-500">
                {it.label} ({it.n})
              </p>
            </div>
          );
        })}
      </div>
      <Link href="/markets" className="mt-3 text-center text-xs text-accent-300">
        See sectors and markets →
      </Link>
    </section>
  );
}

// ---------------- Event week heatmap ----------------

const WEIGHT: Record<Impact, number> = { High: 3, Medium: 2, Low: 1 };
const ROWS: { key: CalendarEvent["kind"]; label: string }[] = [
  { key: "economic", label: "Economic" },
  { key: "central-bank", label: "Central bank" },
  { key: "earnings", label: "Earnings" },
];

export function eventWeek(brief: Briefing, today = ukToday()) {
  const events = [...brief.calendar.today, ...brief.calendar.thisWeek];
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const cells = ROWS.map((r) => days.map((d) => events.filter((e) => e.kind === r.key && e.date === d).reduce((s, e) => s + WEIGHT[e.impact], 0)));
  const totals = days.map((_, i) => cells.reduce((s, row) => s + row[i], 0));
  const load = totals.map((t) => (t >= 5 ? "High" : t >= 2 ? "Medium" : "Low") as Impact);
  return { days, cells, totals, load };
}

/** Event load for the next 7 days (a first version of the Event Radar). Tap to open the calendar. */
export function EventWeek({ brief, compact = false }: { brief: Briefing; compact?: boolean }) {
  const { days, cells, load } = eventWeek(brief);
  const busiest = load.indexOf("High");
  const wd = (d: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
  const shade = (v: number) => (v === 0 ? "bg-white/[0.04]" : v <= 1 ? "bg-accent-400/25" : v <= 2 ? "bg-accent-400/45" : v <= 4 ? "bg-accent-400/70" : "bg-accent-300");
  const loadText: Record<Impact, string> = { High: "text-wine-300", Medium: "text-slate-200", Low: "text-slate-500" };
  const loadDot: Record<Impact, string> = { High: "bg-wine-400", Medium: "bg-slate-300", Low: "bg-slate-600" };
  return (
    <section className={`flex h-full flex-col rounded-3xl p-4 sm:p-5 ${glass}`} aria-label="Event load this week">
      <p className="text-xs text-slate-400">Event load, next 7 days</p>
      <p className="mt-1 font-display text-base font-medium text-slate-50">
        {busiest >= 0 ? `Busiest: ${wd(days[busiest])}` : "A quiet week for big events"}
      </p>
      <p className="mt-0.5 text-[11px] text-slate-500">
        Day load: <span className="text-wine-300">●</span> High <span className="text-slate-300">●</span> Medium <span className="text-slate-600">●</span> Low
      </p>
      <div className="mt-4 grid grid-cols-[4.6rem_repeat(7,minmax(0,1fr))] items-center gap-1 text-[10px] sm:grid-cols-[5.5rem_repeat(7,minmax(0,1fr))] sm:gap-1.5">
        {ROWS.map((r, ri) => (
          <div key={r.key} className="contents">
            <span className="text-slate-500">{r.label}</span>
            {cells[ri].map((v, di) => (
              <span key={di} className={`h-7 rounded-md ${shade(v)}`} title={`${r.label}, ${wd(days[di])}: ${v ? `load ${v}` : "nothing"}`} />
            ))}
          </div>
        ))}
        <span />
        {days.map((d, i) => (
          <span key={d} className="text-center leading-tight">
            <span className={i === 0 ? "text-accent-300" : "text-slate-400"}>{i === 0 ? "Today" : wd(d)}</span>
            <span className={`mt-0.5 flex items-center justify-center gap-1 ${loadText[load[i]]}`} title={`${load[i]} event load`}>
              <span className={`h-1.5 w-1.5 rounded-full ${loadDot[load[i]]}`} />
              <span className="hidden sm:inline">{load[i] === "Medium" ? "Med" : load[i]}</span>
            </span>
          </span>
        ))}
      </div>
      {!compact && (
        <Link href="/calendar" className="mt-auto pt-3 text-center text-xs text-accent-300">
          Open the calendar →
        </Link>
      )}
    </section>
  );
}

/** A friendly greeting based on UK time. */
export function greeting(now = new Date()) {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", hourCycle: "h23" }).format(now));
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}
