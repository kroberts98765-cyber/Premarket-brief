"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Carousel } from "@/components/Carousel";
import { signedPct, Spark } from "@/components/ScreenCard";
import { Star } from "@/components/Star";
import { ScoreChip, tickerHref } from "@/components/Ticker";
import { Panel } from "@/components/TopDown";
import { scoreWord } from "@/lib/longScores";
import type { Pick } from "@/lib/shortlist";
import { SHORTLIST } from "@/lib/shortlist";
import type { ShortlistData } from "@/lib/shortlistBuild";
import type { ScreenRow } from "@/lib/screener";

const card =
  "rounded-2xl bg-gradient-to-br from-white/[0.09] via-white/[0.04] to-accent-700/25 p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.14)] ring-1 ring-inset ring-white/10";
const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, "-");
const money = (v: number) => v.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Move({ v }: { v: number | null }) {
  const flat = v == null || Math.abs(v) < 0.05;
  return (
    <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${flat ? "bg-white/5 text-slate-300" : v! > 0 ? "bg-sea-500/15 text-sea-300" : "bg-wine-500/15 text-wine-300"}`}>
      {signedPct(v)}
    </span>
  );
}

function Factor({ label, v }: { label: string; v: number | null }) {
  return (
    <span className="flex flex-col items-center gap-0.5">
      <ScoreChip v={v} className="!min-w-[2.25rem] !px-1.5" />
      <span className="text-[9px] uppercase tracking-wide text-slate-500">{label}</span>
    </span>
  );
}

function PickCard({ p, rank }: { p: Pick; rank: number }) {
  const r = p.row;
  return (
    <div className={`${card} flex h-full flex-col`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-display text-lg font-semibold leading-tight text-white">
            <span className="mr-1.5 text-xs font-normal text-slate-500">#{rank}</span>
            {r.s}
          </p>
          <p className="truncate text-xs text-slate-400">{r.n}</p>
        </div>
        <div className="flex shrink-0 items-start gap-2">
          <div className="text-right">
            <p className="text-sm tabular-nums text-slate-100">{money(r.price)}</p>
            <Move v={r.d1} />
          </div>
          <Star symbol={r.s} />
        </div>
      </div>
      <div className="mt-2">
        <Spark data={r.spark} up={(r.d1 ?? 0) >= 0} />
      </div>
      <div className="mt-3 flex items-center gap-2">
        <ScoreChip v={r.o} className="!text-sm" />
        <span className="text-xs text-slate-300">Overall: {scoreWord(r.o)}</span>
      </div>
      <div className="mt-2 flex items-center gap-1">
        <div className="flex gap-1">
          <Factor label="Value" v={r.v} />
          <Factor label="Qual" v={r.q} />
          <Factor label="Grow" v={r.gr} />
          <Factor label="Mom" v={r.mo} />
        </div>
      </div>
      <ul className="mt-3 space-y-1 text-xs">
        {p.reasons.map((x) => (
          <li key={x} className="flex gap-1.5 text-slate-200">
            <span className="text-sea-300" aria-hidden>
              ✓
            </span>
            {x}
          </li>
        ))}
        {p.flags.map((x) => (
          <li key={x} className="flex gap-1.5 text-copper-200">
            <span className="text-copper-400" aria-hidden>
              !
            </span>
            {x}
          </li>
        ))}
      </ul>
      <Link href={tickerHref(r.s)} className="mt-auto pt-3 text-xs text-accent-300">
        Full details →
      </Link>
    </div>
  );
}

function EtfStrip({ r }: { r: ScreenRow }) {
  return (
    <Link href={tickerHref(r.s)} className="mb-3 flex items-center gap-3 rounded-2xl bg-white/[0.04] px-3 py-2 ring-1 ring-white/5 hover:bg-white/[0.07]">
      <div className="min-w-0 shrink-0">
        <p className="text-[10px] uppercase tracking-[0.14em] text-slate-500">Or own the whole sector</p>
        <p className="text-sm text-white">
          <span className="font-display font-semibold">{r.s}</span> <span className="text-xs text-slate-400">sector ETF</span>
        </p>
      </div>
      <div className="hidden w-28 sm:block">
        <Spark data={r.spark} up={(r.d1 ?? 0) >= 0} />
      </div>
      <div className="ml-auto flex gap-3 text-right text-xs tabular-nums">
        <span>
          <span className="block text-[10px] text-slate-500">3M</span>
          <span className={(r.m3 ?? 0) >= 0 ? "text-sea-300" : "text-wine-300"}>{signedPct(r.m3)}</span>
        </span>
        <span>
          <span className="block text-[10px] text-slate-500">1Y</span>
          <span className={(r.y1 ?? 0) >= 0 ? "text-sea-300" : "text-wine-300"}>{signedPct(r.y1, 0)}</span>
        </span>
        <span className="self-center text-accent-300">→</span>
      </div>
    </Link>
  );
}

/** 1–2 year shortlist: the best long-term scorers in each sector that pass a few safety checks. */
export default function ShortlistPage() {
  const [data, setData] = useState<ShortlistData | null>(null);
  useEffect(() => {
    fetch("/api/shortlist", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setData)
      .catch(() => setData({ ok: false, problem: "couldn't load: check your connection and try again", sectors: [], earningsKnown: false }));
  }, []);

  return (
    <>
      <div className="px-1 pt-1">
        <h2 className="font-display text-2xl font-medium tracking-tight text-white">Shortlist</h2>
        <p className="mt-0.5 text-sm text-slate-400">
          Ideas to research for holding 1–2 years: up to {SHORTLIST.perSector} of the best long-term scorers in each sector that pass a few safety checks, with the reasons and
          anything to watch. Swipe through each sector&apos;s picks.
        </p>
      </div>

      <Panel>
        <details className="group">
          <summary className="cursor-pointer list-none text-sm text-slate-200">
            How picks are chosen <span className="text-slate-500 group-open:hidden">(tap to read)</span>
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-400">
            <li>
              Every stock is ranked by its <b className="text-slate-200">Overall long-term score</b> (Value, Quality, Growth and Momentum together,{" "}
              <Link href="/scores" className="text-accent-300">
                how scores work
              </Link>
              ).
            </li>
            <li>
              To make the list it must score <b className="text-slate-200">above average overall</b> ({SHORTLIST.minOverall} or more), be a{" "}
              <b className="text-slate-200">sound business</b> (Quality {SHORTLIST.minQuality} or more) and its price must{" "}
              <b className="text-slate-200">not be in a downtrend</b> (below both its 50- and 200-day averages).
            </li>
            <li>
              ✓ lines say why it scores well. <span className="text-copper-200">! lines</span> are things to know first, like results due within{" "}
              {SHORTLIST.earningsDays} days or higher risk.
            </li>
            <li>Each sector&apos;s ETF is shown too: one fund that owns the whole sector, if you&apos;d rather not pick a single company.</li>
          </ul>
        </details>
        {data?.ok && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {data.sectors.map((s) => (
              <a key={s.sector} href={`#${slug(s.sector)}`} className="rounded-full bg-white/5 px-2.5 py-1 text-xs text-slate-300 ring-1 ring-white/10">
                {s.sector}
              </a>
            ))}
          </div>
        )}
      </Panel>

      {!data ? (
        <div className="h-60 animate-pulse rounded-3xl bg-white/[0.04]" />
      ) : !data.ok ? (
        <Panel>
          <p className="text-sm text-slate-500">The shortlist needs the saved market data: {data.problem}.</p>
        </Panel>
      ) : (
        data.sectors.map((s) => (
          <section key={s.sector} id={slug(s.sector)} className="scroll-mt-24">
            <Panel>
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-lg font-medium text-white">{s.sector}</h3>
                <p className="text-[11px] text-slate-500">
                  {s.passed} of {s.scored} scored stocks pass the checks
                </p>
              </div>
              {s.etf && <EtfStrip r={s.etf} />}
              {s.picks.length ? (
                <Carousel label={`${s.sector} picks`} items={s.picks.map((p, i) => <PickCard key={p.row.s} p={p} rank={i + 1} />)} />
              ) : (
                <p className="py-3 text-sm text-slate-500">No stock in this sector passes the checks right now. The sector ETF above is the simpler way in.</p>
              )}
            </Panel>
          </section>
        ))
      )}

      {data?.ok && (
        <p className="px-1 text-[10px] text-slate-500">
          Built from the saved data{data.asOf ? ` (prices as of ${new Date(`${data.asOf}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })})` : ""}
          {data.sample ? ", sample data" : ""}.{!data.earningsKnown && " Results dates couldn't be checked just now, so a “results due” warning may be missing."} A
          shortlist is a starting point for your own research, not advice: scores look at the past and can&apos;t see the future.
        </p>
      )}
    </>
  );
}
