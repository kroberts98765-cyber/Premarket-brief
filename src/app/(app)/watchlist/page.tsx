"use client";

import { useEffect, useState } from "react";
import { useBrief } from "@/components/BriefProvider";
import WatchlistEditor from "@/components/WatchlistEditor";
import { NewsList } from "@/components/News";
import { ScreenCard } from "@/components/ScreenCard";
import { Star } from "@/components/Star";
import { TickerLink } from "@/components/Ticker";
import { ETF_SETTINGS } from "@/config/etfs";
import { SETTINGS } from "@/config/settings";
import type { ScreenRow } from "@/lib/screener";
import type { ScreenerData } from "@/lib/screenerBuild";
import { biasPill, glass } from "@/lib/theme";

/** A stock on the watchlist that the app has no saved figures for (e.g. not in the S&P 500). */
function NoDataCard({ symbol, etf = false }: { symbol: string; etf?: boolean }) {
  return (
    <li className="flex h-44 flex-col rounded-2xl bg-white/[0.04] p-3 ring-1 ring-inset ring-white/10">
      <div className="flex items-start justify-between gap-1">
        <span className="font-display text-base font-semibold leading-tight text-white">{symbol}</span>
        <Star symbol={symbol} etf={etf} />
      </div>
      <p className="mt-1 text-[11px] leading-snug text-slate-500">No saved figures yet. The app loads the S&amp;P 500 and about 70 ETFs each morning.</p>
      <TickerLink symbol={symbol} className="mt-auto text-[11px] text-accent-300">
        Open its page →
      </TickerLink>
    </li>
  );
}

/** One list on the page (your stocks, or your ETFs) as flip cards, with its add/remove box underneath. */
function ListSection({
  id,
  title,
  list,
  max,
  rows,
  etf,
  flipAll,
  onChange,
  empty,
  example,
  help,
}: {
  id: string;
  title: string;
  list: string[] | null;
  max: number;
  rows: Map<string, ScreenRow> | null;
  etf: boolean;
  flipAll: boolean;
  onChange: (next: string[]) => void;
  empty: string;
  example: string;
  help: string;
}) {
  const items = list ?? [];
  const found = rows ? items.map((t) => rows.get(t)) : [];
  const up = found.filter((r) => r?.d1 != null && r.d1 > 0).length;
  const down = found.filter((r) => r?.d1 != null && r.d1 < 0).length;
  return (
    <section id={id} className={`scroll-mt-24 rounded-3xl p-4 sm:p-5 ${glass}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="text-sm font-medium text-slate-100">
          {title} <span className="font-normal text-slate-500">({items.length}/{max})</span>
        </p>
        {rows && (up > 0 || down > 0) && (
          <p className="text-xs text-slate-400">
            Today: <span className="text-sea-300">{up} up</span> · <span className="text-wine-300">{down} down</span>
          </p>
        )}
      </div>

      {!list || !rows ? (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6" aria-label="Loading">
          {Array.from({ length: Math.max(2, Math.min(items.length, 6)) }, (_, i) => (
            <li key={i} className="h-44 animate-pulse rounded-2xl bg-white/[0.04]" />
          ))}
        </ul>
      ) : items.length === 0 ? (
        <p className="mt-2 text-sm text-slate-400">{empty}</p>
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {items.map((t) => {
            const r = rows.get(t);
            return r ? <ScreenCard key={t} r={r} figure="y1" flipAll={flipAll} /> : <NoDataCard key={t} symbol={t} etf={etf} />;
          })}
        </ul>
      )}

      {list && (
        <WatchlistEditor
          list={list}
          max={max}
          onChange={onChange}
          title="Add or remove"
          noun={etf ? "ETFs" : "stocks"}
          example={example}
          help={help}
        />
      )}
    </section>
  );
}

export default function WatchlistPage() {
  const { brief, watchlist, setWatchlist, myEtfs, setMyEtfs } = useBrief();
  const list = watchlist ?? [];
  const [rows, setRows] = useState<Map<string, ScreenRow> | null>(null);
  const [flipAll, setFlipAll] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/screener", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<ScreenerData>) : Promise.reject()))
      .then((d) => alive && setRows(new Map(d.rows.map((r) => [r.s, r]))))
      .catch(() => alive && setRows(new Map()));
    return () => {
      alive = false;
    };
  }, []);

  const scored = brief ? [...brief.stocks.today, ...brief.stocks.week].filter((s, i, a) => list.includes(s.ticker) && a.findIndex((x) => x.ticker === s.ticker) === i) : [];
  const news = brief?.stocks.news?.filter((n) => n.watchlist);
  const any = list.length + (myEtfs?.length ?? 0) > 0;

  return (
    <>
      <div className="flex flex-wrap items-end gap-3 px-1 pt-2">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-white">Watchlist</h2>
          <p className="mt-1 text-sm text-slate-300">
            Everything you&apos;re watching, in one place: your stocks, then your ETFs. Tap the small ☆ on any card in the app to add one. Tap a card, or swipe it left, to see its scores.
          </p>
        </div>
        {any && (
          <button
            type="button"
            onClick={() => setFlipAll((f) => !f)}
            aria-pressed={flipAll}
            className="glass-pill shrink-0 rounded-full px-3 py-1.5 text-xs text-slate-200"
          >
            {flipAll ? "Show prices on all" : "Show scores on all"}
          </button>
        )}
      </div>

      <ListSection
        id="stocks"
        title="Stocks"
        list={watchlist}
        max={SETTINGS.scoring.watchlistMax}
        rows={rows}
        etf={false}
        flipAll={flipAll}
        onChange={setWatchlist}
        empty="No stocks yet. Tap the small ☆ on any stock card, or add a ticker below."
        example="AMZN"
        help="Watched stocks get a small score boost and their own company news."
      />

      <ListSection
        id="etfs"
        title="ETFs"
        list={myEtfs}
        max={ETF_SETTINGS.myEtfsMax}
        rows={rows}
        etf
        flipAll={flipAll}
        onChange={setMyEtfs}
        empty="No ETFs yet. Tap the small ☆ on an ETF card in the Screener, or add one below, e.g. SPY, QQQ or VOO."
        example="VOO"
        help="Type a US-listed ETF ticker, e.g. VOO, VTI or SCHD. Watched ETFs also get their own row on the ETFs page."
      />

      <section className={`rounded-3xl p-4 sm:p-5 ${glass}`}>
        <p className="text-sm font-medium text-slate-100">On today&apos;s lists</p>
        <p className="text-xs text-slate-500">Watched stocks that scored high enough to appear in names to monitor.</p>
        {scored.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">None of your watchlist stocks are on today&apos;s lists.</p>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {scored.map((s) => (
              <li key={s.ticker} className="rounded-2xl bg-white/[0.04] p-3">
                <p className="flex items-center gap-2">
                  <TickerLink symbol={s.ticker} className="font-display text-lg font-medium text-white">{s.ticker} ›</TickerLink>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] capitalize ${biasPill[s.bias]}`}>{s.bias}</span>
                  <span className="ml-auto rounded-full bg-accent-500/40 px-2 py-0.5 text-xs tabular-nums text-accent-200 ring-1 ring-accent-400/40">{s.score}</span>
                </p>
                <p className="mt-1 text-xs text-slate-400">{s.reason}</p>
              </li>
            ))}
          </ul>
        )}
        {news && <NewsList title="Watchlist news" items={news} />}
      </section>
    </>
  );
}
