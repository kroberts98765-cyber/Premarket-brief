"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ScreenCard } from "@/components/ScreenCard";
import type { ShortlistData } from "@/lib/shortlistBuild";
import type { ScreenRow } from "@/lib/screener";

/** Long-term view: the highest-scoring picks from the 1–2 year shortlist, across all sectors. */
export function LongTermPicks() {
  const [rows, setRows] = useState<ScreenRow[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/shortlist", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<ShortlistData>) : Promise.reject()))
      .then((d) => {
        if (!alive) return;
        if (!d.ok) setProblem(d.problem ?? "no data yet");
        const all = d.sectors.flatMap((s) => s.picks.map((p) => p.row));
        setRows(all.sort((a, b) => (b.o ?? 0) - (a.o ?? 0)).slice(0, 6));
      })
      .catch(() => alive && setProblem("couldn't load: check your connection"));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section className="glass-panel rounded-3xl p-4 sm:p-5" aria-label="Top long-term picks">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-slate-100">Top long-term picks</p>
          <p className="text-xs text-slate-500">The best overall scores on the 1–2 year shortlist. Not recommendations. Tap a card for its scores.</p>
        </div>
        <Link href="/shortlist" className="shrink-0 text-xs text-accent-300">
          Full shortlist →
        </Link>
      </div>
      {problem ? (
        <p className="mt-3 text-sm text-slate-500">Not available: {problem}.</p>
      ) : !rows ? (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="h-44 animate-pulse rounded-2xl bg-white/[0.04]" />
          ))}
        </ul>
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {rows.map((r) => (
            <ScreenCard key={r.s} r={r} figure="y1" flipAll />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Short links to the pages that suit the chosen view. */
export function ViewLinks({ links }: { links: { href: string; label: string; note: string }[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {links.map((l) => (
        <Link key={l.href} href={l.href} className="glass-panel rounded-2xl px-4 py-3 hover:no-underline">
          <span className="block text-sm font-medium text-slate-100">{l.label} →</span>
          <span className="block text-xs text-slate-500">{l.note}</span>
        </Link>
      ))}
    </div>
  );
}
