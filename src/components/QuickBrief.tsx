"use client";

import { useEffect, useState } from "react";
import type { Briefing, EtfSection } from "@/lib/types";
import { diffSnapshots, loadSnapshots, previousSnapshot, quickLines, saveSnapshot, shortDay, snapshotOf, type Change, type DaySnapshot } from "@/lib/quickBrief";
import { toneWord } from "@/lib/theme";

const changeStyle: Record<Change["kind"], string> = {
  up: "text-sea-300",
  down: "text-wine-300",
  info: "text-slate-500",
};
const changeIcon: Record<Change["kind"], string> = { up: "▲", down: "▼", info: "•" };

/**
 * The single top panel: today's tone, "Today in 3 lines" and "Since <last day>".
 * (Replaces the old separate banner, which repeated the same information.)
 */
export default function QuickBrief({ brief, etfs }: { brief: Briefing; etfs: EtfSection | null }) {
  const [prev, setPrev] = useState<DaySnapshot | undefined>(undefined);
  const [cur, setCur] = useState<DaySnapshot | null>(null);

  // Save today's snapshot whenever fresh real data arrives; compare with the latest earlier day.
  useEffect(() => {
    const snap = snapshotOf(brief, etfs);
    const list = brief.sampleMode ? loadSnapshots() : saveSnapshot(snap);
    setPrev(previousSnapshot(list, snap.date));
    setCur(list.find((s) => s.date === snap.date) ?? snap);
  }, [brief, etfs]);

  const lines = quickLines(brief);
  const changes = prev && cur ? diffSnapshots(prev, cur) : [];
  const date = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "long", day: "numeric", month: "long" }).format(new Date(brief.generatedAt));

  return (
    <section
      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-graphite-700 via-ink-700 to-accent-700 p-4 ring-1 ring-white/10 sm:p-5"
      aria-label="Today's brief"
    >
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-accent-500/50 blur-3xl" />
      <div className="relative grid gap-5 md:grid-cols-[11rem_minmax(0,1fr)] lg:grid-cols-[11rem_minmax(0,1.3fr)_minmax(0,1fr)]">
        <div>
          <p className="text-xs text-slate-300">{date}</p>
          <p className="mt-2 text-xs text-slate-400">Today&apos;s tone</p>
          <h2 className="mt-0.5 font-display text-3xl font-medium leading-tight tracking-tight text-white">{toneWord[brief.macro.tone]}</h2>
        </div>

        <ul className="space-y-2 self-center">
          {lines.map((l) => (
            <li key={l.label} className="flex gap-3 text-sm leading-snug">
              <span className="w-14 shrink-0 pt-px text-xs text-slate-500">{l.label}</span>
              <span className="text-slate-100">{l.text}</span>
            </li>
          ))}
        </ul>

        <div className="border-t border-white/10 pt-4 md:col-span-2 lg:col-span-1 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          <h3 className="mb-2 text-xs text-slate-400">{prev ? `Since ${shortDay(prev.date)}` : "Since yesterday"}</h3>
          {brief.sampleMode ? (
            <p className="text-xs text-slate-500">Changes appear once live data is on.</p>
          ) : !prev ? (
            <p className="text-xs text-slate-500">Today&apos;s briefing is saved on this device. Changes will show from your next day&apos;s visit.</p>
          ) : changes.length === 0 ? (
            <p className="text-xs text-slate-400">No major changes.</p>
          ) : (
            <ul className="space-y-1">
              {changes.map((c) => (
                <li key={c.text} className="flex gap-2 text-xs leading-snug">
                  <span className={`w-3 shrink-0 text-[9px] leading-[1.4rem] ${changeStyle[c.kind]}`} aria-hidden>
                    {changeIcon[c.kind]}
                  </span>
                  <span className="text-slate-200">{c.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
