"use client";

import { useEffect, useState } from "react";
import type { Briefing, EtfSection } from "@/lib/types";
import { diffSnapshots, loadSnapshots, previousSnapshot, quickLines, saveSnapshot, shortDay, snapshotOf, type Change, type DaySnapshot } from "@/lib/quickBrief";
import { glass, toneText } from "@/lib/theme";

const changeStyle: Record<Change["kind"], string> = {
  up: "text-sea-300",
  down: "text-wine-300",
  info: "text-slate-300",
};
const changeIcon: Record<Change["kind"], string> = { up: "▲", down: "▼", info: "•" };

/** "Today in 3 lines" plus "Since <last day>" changes, shown at the top of the dashboard. */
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

  return (
    <section className={`rounded-3xl p-4 sm:p-5 ${glass}`} aria-label="Today in 3 lines">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div>
          <h2 className="mb-2 text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400">Today in 3 lines</h2>
          <ul className="space-y-1.5">
            {lines.map((l) => (
              <li key={l.label} className="flex gap-3 text-sm leading-snug">
                <span className="w-14 shrink-0 pt-px text-[10px] uppercase tracking-wider text-slate-500">{l.label}</span>
                <span className={l.tone ? toneText[l.tone] : "text-slate-100"}>{l.text}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="md:border-l md:border-white/10 md:pl-4">
          <h2 className="mb-2 text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400">
            {prev ? `Since ${shortDay(prev.date)}` : "Since yesterday"}
          </h2>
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
