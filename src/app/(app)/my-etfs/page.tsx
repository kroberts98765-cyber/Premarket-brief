"use client";

import { useState } from "react";
import { useBrief } from "@/components/BriefProvider";
import { Carousel } from "@/components/Etfs";
import WatchlistEditor from "@/components/WatchlistEditor";
import { ETF_SETTINGS } from "@/config/etfs";
import { glass } from "@/lib/theme";
import type { EtfRow } from "@/lib/types";

/** Popular ETFs shown as examples (edit freely). They must be in the ETFs & Indices lists in src/config/etfs.ts. */
const EXAMPLES = ["SPY", "QQQ", "IWM", "GLD", "TLT", "VGK", "EEM", "XLK"];

export default function MyEtfsPage() {
  const { etfs, myEtfs, setMyEtfs } = useBrief();
  const [picking, setPicking] = useState(false);
  const rows = etfs?.groups.flatMap((g) => g.rows) ?? [];
  const examples = EXAMPLES.map((s) => rows.find((r) => r.symbol === s)).filter((r): r is EtfRow => !!r);
  const mine = etfs?.groups.find((g) => g.id === "mine")?.rows ?? [];
  const hasMine = (myEtfs?.length ?? 0) > 0;

  return (
    <>
      <div className="px-1 pt-2">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-white">My ETFs</h2>
        <p className="mt-1 text-sm text-slate-300">Follow the ETFs you hold or are researching: price, trend, 52-week range, long-term returns and news.</p>
      </div>

      <section className={`rounded-3xl p-4 sm:p-5 ${glass}`}>
        {hasMine && mine.length > 0 ? (
          <Carousel title="Your ETFs" rows={mine} />
        ) : hasMine ? (
          <p className="text-sm text-slate-400">Loading your ETFs…</p>
        ) : (
          <div>
            <p className="text-sm font-medium text-slate-100">You haven&apos;t picked any ETFs yet</p>
            <p className="mt-1 text-sm text-slate-400">Here are some popular ones to show how it works. Pick your own to see them in their own row.</p>
          </div>
        )}
        <div className="mt-4">
          {!picking ? (
            <button type="button" onClick={() => setPicking(true)} className="text-sm font-medium text-accent-300 underline-offset-4 hover:underline">
              {hasMine ? "Edit my ETFs" : "Pick my ETFs"} →
            </button>
          ) : (
            myEtfs && (
              <WatchlistEditor
                list={myEtfs}
                max={ETF_SETTINGS.myEtfsMax}
                title="My ETFs"
                help="Type a US-listed ETF ticker, e.g. VOO, VTI or SCHD, and tap Add. Tap a ticker to remove it."
                noun="ETFs"
                example="VOO"
                startOpen
                onChange={setMyEtfs}
              />
            )
          )}
        </div>
      </section>

      <section className={`rounded-3xl p-4 sm:p-5 ${glass}`}>
        {examples.length ? <Carousel title="Popular ETFs (examples)" rows={examples} /> : <p className="text-sm text-slate-500">Loading examples…</p>}
        <p className="mt-3 text-[11px] text-slate-500">Examples only, not recommendations. Tap a tile for its summary and recent news.</p>
      </section>
    </>
  );
}
