"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useBrief } from "@/components/BriefProvider";
import { TileNews } from "@/components/Etfs";
import { PageNote } from "@/components/Insights";
import PriceChart from "@/components/PriceChart";
import { AboutBox, Earnings, KeyFigures, money, Performance, ScoresPanel, TickerSearch } from "@/components/Ticker";
import { Panel } from "@/components/TopDown";
import { ETF_SETTINGS } from "@/config/etfs";
import { SETTINGS } from "@/config/settings";
import type { TickerDetail } from "@/lib/tickerDetail";
import { glass } from "@/lib/theme";

const shortDay = (d: string | null | undefined) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) : "");

/** One stock or ETF: price chart, what's happening, performance, key figures explained, results and news. */
export default function TickerPage() {
  const params = useParams<{ symbol: string }>();
  const symbol = decodeURIComponent(params.symbol ?? "").toUpperCase();
  const router = useRouter();
  const { watchlist, setWatchlist, myEtfs, setMyEtfs } = useBrief();
  const [d, setD] = useState<TickerDetail | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setD(null);
    setFailed(false);
    fetch(`/api/ticker?symbol=${encodeURIComponent(symbol)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((x: TickerDetail) => alive && setD(x))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [symbol]);

  const isEtf = d?.kind === "etf";
  const list = isEtf ? myEtfs : watchlist;
  const max = isEtf ? ETF_SETTINGS.myEtfsMax : SETTINGS.scoring.watchlistMax;
  const saved = !!list?.includes(symbol);
  const toggle = () => {
    if (!list) return;
    const next = saved ? list.filter((s) => s !== symbol) : [...list, symbol].slice(0, max);
    (isEtf ? setMyEtfs : setWatchlist)(next);
  };
  const listName = isEtf ? "My ETFs" : "watchlist";

  const s = d?.stats;
  const price = d?.live?.price ?? s?.price;
  const change = d?.live?.changePct ?? s?.changePct;

  return (
    <>
      <div className="mb-4 flex items-center gap-3">
        <button type="button" onClick={() => (history.length > 1 ? router.back() : router.push("/"))} className="shrink-0 rounded-full bg-white/5 px-3 py-1.5 text-xs text-slate-300 ring-1 ring-white/10">
          ‹ Back
        </button>
        <div className="min-w-0 flex-1">
          <TickerSearch placeholder="Look up another stock or ETF" />
        </div>
      </div>

      <section className={`rounded-3xl p-4 sm:p-5 ${glass}`}>
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
              {isEtf ? "ETF" : "Stock"}
              {(d?.sector || d?.assetClass) && <span> · {d?.sector ?? d?.assetClass}</span>}
            </p>
            <h1 className="mt-1 font-display text-2xl font-medium tracking-tight text-white sm:text-3xl">
              {d?.name ?? symbol} <span className="text-base text-slate-400">{symbol}</span>
            </h1>
            {price != null && (
              <p className="mt-2 flex flex-wrap items-baseline gap-x-3 tabular-nums">
                <span className="font-display text-3xl font-medium text-white">${money(price)}</span>
                {change != null && (
                  <span className={`rounded-full px-2 py-0.5 text-sm ring-1 ${change >= 0 ? "bg-sea-500/15 text-sea-300 ring-sea-400/30" : "bg-wine-500/25 text-wine-300 ring-wine-400/30"}`}>
                    {change >= 0 ? "▲" : "▼"} {Math.abs(change).toFixed(2)}% today
                  </span>
                )}
                <span className="text-xs text-slate-500">{d?.live ? "Live price (Finnhub, last US trade)" : `Saved price · as of ${shortDay(s?.dataAsOf)}`}</span>
              </p>
            )}
          </div>
          {d?.ok && list && (
            <button
              type="button"
              onClick={toggle}
              disabled={!saved && list.length >= max}
              className={`shrink-0 rounded-full px-3.5 py-2 text-xs ring-1 transition disabled:opacity-40 ${saved ? "bg-accent-500/60 text-white ring-accent-300/40" : "bg-white/5 text-slate-200 ring-white/15"}`}
            >
              {saved ? `★ On your ${listName}` : !saved && list.length >= max ? `${listName} is full (${max})` : `☆ Add to ${listName}`}
            </button>
          )}
        </div>
        {d?.ok && <AboutBox d={d} />}
      </section>

      {failed ? (
        <Panel className="mt-4">
          <p className="text-sm text-slate-400">This page couldn&apos;t load. Check your connection and pull down to try again.</p>
        </Panel>
      ) : !d ? (
        <div className="mt-4 h-40 animate-pulse rounded-3xl bg-white/[0.04]" />
      ) : !d.ok ? (
        <Panel className="mt-4">
          <p className="text-sm text-slate-300">No details for {symbol} yet: {d.problem}.</p>
          <p className="mt-2 text-xs text-slate-500">
            The app tracks the S&amp;P 500 and about 70 popular ETFs. Try the search above, or see{" "}
            <Link href="/system" className="text-accent-300">
              Setup &amp; status
            </Link>
            .
          </p>
        </Panel>
      ) : (
        <div className="mt-4 space-y-4">
          {d.note.length > 0 && <PageNote lines={d.note} asOf={s?.dataAsOf} sample={d.sample} />}
          <PriceChart key={symbol} symbol={symbol} label={`${d.name} (${symbol})`} />
          <Panel title="Performance">
            <Performance d={d} />
          </Panel>
          {!isEtf && (
            <Panel title="Long-term scores">
              <ScoresPanel d={d} />
            </Panel>
          )}
          <Panel title={isEtf ? "About this fund" : "Key figures, explained"}>
            <KeyFigures d={d} />
            {d.figures.length > 0 && <p className="mt-3 text-[10px] text-slate-500">From Finnhub, refreshed weekly{d.sample ? " (sample figures)" : ""}.</p>}
          </Panel>
          {!isEtf && (
            <Panel title="Results (earnings)">
              <Earnings d={d} />
            </Panel>
          )}
          <Panel>
            <TileNews symbol={symbol} bare />
          </Panel>
          <p className="px-1 text-[10px] text-slate-500">Research only, not advice.</p>
        </div>
      )}
    </>
  );
}
