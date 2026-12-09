"use client";

import { useState } from "react";
import { useBrief } from "./BriefProvider";
import { HiddenNote } from "./ViewSwitch";
import { filterNews } from "@/lib/prefs";
import type { EarningsResult, NewsItem } from "@/lib/types";
import { formatUkDay } from "@/lib/time";
import { NewsHeadline } from "./NewsHeadline";

const UK = "Europe/London";

/** "07:12" if today (UK), otherwise "Sat 18:40". */
function when(iso: string): string {
  const d = new Date(iso);
  const day = (x: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: UK }).format(x);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: UK, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  if (day(d) === day(new Date())) return time;
  const wd = new Intl.DateTimeFormat("en-GB", { timeZone: UK, weekday: "short" }).format(d);
  return `${wd} ${time}`;
}

function SubHeading({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 mt-5 text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">{children}</h3>;
}

export function NewsList({ title, items: all }: { title: string; items?: NewsItem[] }) {
  const { prefs } = useBrief();
  const [showAll, setShowAll] = useState(false);
  if (!all) return null; // source unavailable: the sources panel explains why
  const { shown, hidden } = filterNews(all, prefs.noise);
  const items = showAll ? all : shown;
  return (
    <div>
      <SubHeading>{title}</SubHeading>
      {items.length === 0 ? (
        <p className="text-sm text-slate-500">{all.length ? "Only low-importance headlines right now." : "No market-moving headlines in the last 48 hours."}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={`${n.datetime}-${n.headline}`} className="rounded-2xl bg-white/[0.03] p-3">
              <NewsHeadline
                item={n}
                meta={
                  <>
                    <span>{n.source}</span>
                    <span aria-hidden>·</span>
                    <span>{when(n.datetime)} UK</span>
                    {n.tags.map((t) => (
                      <span
                        key={t}
                        className={`rounded-full px-1.5 py-px text-[10px] ring-1 ${
                          n.watchlist && /^[A-Z.]{1,6}$/.test(t) ? "bg-white/10 text-slate-100 ring-white/20" : "bg-white/5 text-slate-300 ring-white/10"
                        }`}
                      >
                        {t}
                      </span>
                    ))}
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}
      <HiddenNote n={hidden.length} open={showAll} onToggle={() => setShowAll((x) => !x)} />
    </div>
  );
}

const verdictStyle: Record<EarningsResult["verdict"], string> = {
  beat: "bg-sea-500/20 text-sea-300 ring-sea-400/30",
  miss: "bg-wine-500/25 text-wine-300 ring-wine-400/30",
  "in line": "bg-white/5 text-slate-300 ring-white/10",
  "no estimate": "bg-white/5 text-slate-400 ring-white/10",
};

export function ResultsList({ items }: { items?: EarningsResult[] }) {
  if (!items) return null;
  return (
    <div>
      <SubHeading>Recent earnings results (last 2 weeks)</SubHeading>
      {items.length === 0 ? (
        <p className="text-sm text-slate-500">No large-company results in the last 2 weeks.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((r) => (
            <li key={`${r.symbol}-${r.date}`} className="rounded-2xl bg-white/[0.03] p-3">
              <div className="flex items-center gap-2">
                <span className="font-display text-base font-medium tracking-wide">{r.symbol}</span>
                {r.watchlist && (
                  <span className="rounded-full bg-white/10 px-1.5 py-px text-[9px] uppercase tracking-wider text-slate-200 ring-1 ring-white/15">
                    Watchlist
                  </span>
                )}
                <span className="text-[11px] text-slate-500">{formatUkDay(r.date)}</span>
                <span className={`ml-auto rounded-full px-2.5 py-0.5 text-xs capitalize ring-1 ${verdictStyle[r.verdict]}`}>{r.verdict}</span>
              </div>
              <p className="mt-1 text-xs leading-snug text-slate-300">{r.summary}</p>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-[10px] text-slate-500">Beat / miss = EPS more than 2% above / below the average estimate.</p>
    </div>
  );
}
