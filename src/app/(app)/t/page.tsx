"use client";

import Link from "next/link";
import { useBrief } from "@/components/BriefProvider";
import { tickerHref, TickerSearch } from "@/components/Ticker";
import { Panel } from "@/components/TopDown";

const POPULAR = ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "TSLA", "JPM", "SPY", "QQQ", "XLK", "GLD"];

/** Find a ticker: search all tracked stocks and ETFs, with your lists as shortcuts. */
export default function FindPage() {
  const { watchlist, myEtfs } = useBrief();
  const groups = [
    { title: "Your watchlist", items: watchlist ?? [] },
    { title: "My ETFs", items: myEtfs ?? [] },
    { title: "Popular", items: POPULAR },
  ].filter((g) => g.items.length);
  return (
    <>
      <div className="px-1 pt-1">
        <h2 className="font-display text-2xl font-medium tracking-tight text-white">Find a stock or ETF</h2>
        <p className="mt-0.5 text-sm text-slate-400">Search the S&amp;P 500 and about 70 popular ETFs by symbol or name. Each has its own page with a chart, key figures explained, results and news.</p>
      </div>
      <Panel className="relative z-20">
        <TickerSearch autoFocus />
      </Panel>
      {groups.map((g) => (
        <Panel key={g.title} title={g.title}>
          <div className="flex flex-wrap gap-2">
            {g.items.map((s) => (
              <Link key={s} href={tickerHref(s)} className="rounded-full bg-white/5 px-3 py-1.5 font-display text-sm tracking-wide text-slate-100 ring-1 ring-white/10 active:bg-white/10">
                {s}
              </Link>
            ))}
          </div>
        </Panel>
      ))}
    </>
  );
}
