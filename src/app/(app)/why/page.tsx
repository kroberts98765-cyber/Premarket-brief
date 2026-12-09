"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Carousel } from "@/components/Carousel";
import { NewsHeadline } from "@/components/NewsHeadline";
import { signedPct, Spark } from "@/components/ScreenCard";
import { Star } from "@/components/Star";
import { tickerHref } from "@/components/Ticker";
import { Panel } from "@/components/TopDown";
import type { MoverCard, WhyData } from "@/lib/whyBuild";
import type { Confidence } from "@/lib/whyMoved";

const card =
  "rounded-2xl bg-gradient-to-br from-white/[0.09] via-white/[0.04] to-accent-700/25 p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.14)] ring-1 ring-inset ring-white/10";
const money = (v: number) => v.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const ago = (iso: string) => {
  const h = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 3600_000));
  return h < 1 ? "just now" : h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
};

const CONF: Record<Confidence, { label: string; cls: string }> = {
  clear: { label: "Clear reason", cls: "bg-sea-500/20 text-sea-200 ring-sea-300/30" },
  possible: { label: "Likely reason", cls: "bg-copper-500/15 text-copper-200 ring-copper-300/30" },
  unclear: { label: "No clear reason", cls: "bg-white/5 text-slate-300 ring-white/15" },
};

function WhyCard({ m }: { m: MoverCard }) {
  const up = m.changePct >= 0;
  const c = CONF[m.why.confidence];
  return (
    <div className={`${card} flex h-full flex-col`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-display text-lg font-semibold leading-tight text-white">{m.symbol}</p>
          <p className="truncate text-xs text-slate-400">
            {m.name}
            {m.sector ? ` · ${m.sector}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-start gap-2">
          <div className="text-right">
            <p className={`font-display text-2xl font-semibold tabular-nums ${up ? "text-sea-300" : "text-wine-300"}`}>{signedPct(m.changePct)}</p>
            <p className="text-xs tabular-nums text-slate-400">{money(m.price)}</p>
          </div>
          <Star symbol={m.symbol} />
        </div>
      </div>
      {m.spark && (
        <div className="mt-2">
          <Spark data={m.spark} up={up} />
        </div>
      )}

      <div className="mt-3 rounded-xl bg-black/20 p-3 ring-1 ring-white/10">
        <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ring-1 ${c.cls}`}>{c.label}</span>
        <p className="mt-1.5 text-sm leading-snug text-white">{m.why.reason}</p>
        {m.why.keyHeadline && <p className="mt-1 text-xs leading-snug text-slate-300">“{m.why.keyHeadline}”</p>}
      </div>

      {m.why.points.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs text-slate-300">
          {m.why.points.map((p) => (
            <li key={p} className="flex gap-1.5">
              <span className="text-slate-500" aria-hidden>
                •
              </span>
              {p}
            </li>
          ))}
        </ul>
      )}

      {m.news.length > 0 && (
        <div className="mt-3 space-y-2.5 border-t border-white/10 pt-3">
          <p className="text-[10px] uppercase tracking-[0.14em] text-slate-500">Recent headlines (tap for a preview)</p>
          {m.news.map((n) => (
            <NewsHeadline
              key={n.headline}
              item={n}
              compact
              meta={
                <>
                  <span>{n.source}</span>
                  <span>·</span>
                  <span>{ago(n.datetime)}</span>
                  {n.tags[0] && n.tags[0] !== "News" && <span className="rounded-full bg-white/5 px-1.5 py-0.5 text-slate-400 ring-1 ring-white/10">{n.tags[0]}</span>}
                </>
              }
            />
          ))}
        </div>
      )}

      <Link href={tickerHref(m.symbol)} className="mt-auto pt-3 text-xs text-accent-300">
        Full details →
      </Link>
    </div>
  );
}

/** "Market Movers": today's biggest risers and fallers, each with the likely reason. */
export default function WhyPage() {
  const [data, setData] = useState<WhyData | null>(null);
  useEffect(() => {
    fetch("/api/why", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setData)
      .catch(() => setData({ ok: false, problem: "couldn't load: check your connection and try again", risers: [], fallers: [], newsKnown: false }));
  }, []);

  const section = (title: string, list: MoverCard[], empty: string) => (
    <Panel>
      <h3 className="mb-3 font-display text-lg font-medium text-white">{title}</h3>
      {list.length ? <Carousel label={title} items={list.map((m) => <WhyCard key={m.symbol} m={m} />)} /> : <p className="py-3 text-sm text-slate-500">{empty}</p>}
    </Panel>
  );

  return (
    <>
      <div className="px-1 pt-1">
        <h2 className="font-display text-2xl font-medium tracking-tight text-white">Market Movers</h2>
        <p className="mt-0.5 text-sm text-slate-400">
          The top risers and fallers{data?.asOf ? ` on ${day(data.asOf)}` : ""}, with the likely reason for each: results, news, its sector or the whole market.
          Swipe through each list.
        </p>
      </div>

      {!data ? (
        <div className="h-60 animate-pulse rounded-3xl bg-white/[0.04]" />
      ) : !data.ok ? (
        <Panel>
          <p className="text-sm text-slate-500">This page needs the saved market data: {data.problem}.</p>
        </Panel>
      ) : (
        <>
          {data.market && (
            <Panel>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                <p className="text-slate-300">
                  S&amp;P 500{" "}
                  <span className={`font-semibold tabular-nums ${(data.market.spy ?? 0) >= 0 ? "text-sea-300" : "text-wine-300"}`}>{signedPct(data.market.spy)}</span>
                </p>
                <p className="text-slate-300">
                  <span className="text-sea-300">{data.market.up} stocks up</span> · <span className="text-wine-300">{data.market.down} down</span>
                </p>
                <p className="text-xs text-slate-500">A stock moving with the market or its sector usually has no news of its own.</p>
              </div>
            </Panel>
          )}
          {section("Top Risers", data.risers, "No stock rose today.")}
          {section("Top Fallers", data.fallers, "No stock fell today.")}
          <Panel>
            <details className="group">
              <summary className="cursor-pointer list-none text-sm text-slate-200">
                How the reason is worked out <span className="text-slate-500 group-open:hidden">(tap to read)</span>
              </summary>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-slate-400">
                <li>
                  <b className="text-slate-200">Results</b>: if the company reported results in the last few days, that&apos;s almost always the reason (
                  <span className="text-sea-200">Clear reason</span>).
                </li>
                <li>
                  <b className="text-slate-200">News</b>: a recent headline naming the company that matches a known kind of price-moving news: a deal, an analyst rating
                  change, a new outlook, drug or regulator news, legal trouble, a leadership change or a new contract (<span className="text-copper-200">Likely reason</span>).
                </li>
                <li>
                  <b className="text-slate-200">Its sector</b>: the sector&apos;s ETF moved the same way by a similar amount.
                </li>
                <li>
                  <b className="text-slate-200">The market</b>: the whole S&amp;P 500 moved 1% or more the same way.
                </li>
                <li>Otherwise: no clear reason. Moves without news can come from big investors buying or selling, or knock-on effects from similar companies.</li>
              </ol>
              <p className="mt-2 text-xs text-slate-500">
                These are simple rules matching news to moves: they suggest a likely reason, they can&apos;t prove it. Always read the headline before acting.
              </p>
            </details>
          </Panel>
          <p className="px-1 text-[10px] text-slate-500">
            Moves from the saved prices{data.asOf ? ` (${day(data.asOf)})` : ""}
            {data.sample ? ", sample data" : ""}; news and results from Finnhub, refreshed every 10 minutes.
            {!data.newsKnown && " News couldn't be fetched just now, so reasons are based on prices only."} Research only, not advice.
          </p>
        </>
      )}
    </>
  );
}
