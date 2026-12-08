"use client";

import { useBrief } from "@/components/BriefProvider";
import WatchlistEditor from "@/components/WatchlistEditor";
import { NewsList } from "@/components/News";
import { TickerLink } from "@/components/Ticker";
import { SETTINGS } from "@/config/settings";
import { biasPill, glass } from "@/lib/theme";

export default function WatchlistPage() {
  const { brief, watchlist, setWatchlist } = useBrief();
  const list = watchlist ?? [];
  const scored = brief ? [...brief.stocks.today, ...brief.stocks.week].filter((s, i, a) => list.includes(s.ticker) && a.findIndex((x) => x.ticker === s.ticker) === i) : [];
  const news = brief?.stocks.news?.filter((n) => n.watchlist);

  return (
    <>
      <div className="px-1 pt-2">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-white">Watchlist</h2>
        <p className="mt-1 text-sm text-slate-300">Stocks you follow. They get a small score boost and their own company news.</p>
      </div>

      <section className={`rounded-3xl p-4 sm:p-5 ${glass}`}>
        {watchlist ? <WatchlistEditor list={watchlist} max={SETTINGS.scoring.watchlistMax} onChange={setWatchlist} startOpen /> : <p className="text-sm text-slate-500">Loading…</p>}
      </section>

      {list.length > 0 && (
        <section className={`rounded-3xl p-4 sm:p-5 ${glass}`}>
          <p className="text-sm font-medium text-slate-100">Open a stock&apos;s page</p>
          <p className="text-xs text-slate-500">Chart, key figures explained, results and news.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {list.map((t) => (
              <TickerLink key={t} symbol={t} className="rounded-full bg-white/5 px-3 py-1.5 font-display text-sm tracking-wide text-slate-100 ring-1 ring-white/10 hover:no-underline">
                {t} ›
              </TickerLink>
            ))}
          </div>
        </section>
      )}

      <section className={`rounded-3xl p-4 sm:p-5 ${glass}`}>
        <p className="text-sm font-medium text-slate-100">On today&apos;s lists</p>
        <p className="text-xs text-slate-500">Watchlist stocks that scored high enough to appear in names to monitor.</p>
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
