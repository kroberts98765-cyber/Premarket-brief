"use client";

import Link from "next/link";
import { useState } from "react";
import { useBrief } from "@/components/BriefProvider";
import { Carousel } from "@/components/Etfs";
import { EtfTable, PageNote, ViewToggle } from "@/components/Insights";
import { Panel, TopDownHeader } from "@/components/TopDown";
import { etfsHeadline, etfsNote } from "@/lib/pageNotes";

const IDS = ["mine", "core", "assets"];

/** 4. ETFs: your ETFs, core US ETFs, and bonds/commodities/regions, as tiles or a sortable table. */
export default function EtfsPage() {
  const { etfs, myEtfs } = useBrief();
  const [view, setView] = useState<"tiles" | "table">("tiles");
  const groups = IDS.map((id) => etfs?.groups.find((g) => g.id === id)).filter((g): g is NonNullable<typeof g> => !!g);
  return (
    <>
      <TopDownHeader title="ETFs" blurb="Long-term view of popular ETFs: price, 6-month trend line, 52-week range, returns and trend. Tap a tile for its news." headline={etfsHeadline(etfs)} />
      <PageNote lines={etfsNote(etfs)} sample={etfs?.sample} />
      <div className="flex items-center justify-between px-1">
        <p className="text-xs text-slate-500">Show as</p>
        <ViewToggle view={view} onChange={setView} />
      </div>
      {!etfs ? (
        <Panel>
          <p className="text-sm text-slate-500">Loading ETFs…</p>
        </Panel>
      ) : view === "table" ? (
        <Panel className="!p-2 sm:!p-3">
          <EtfTable rows={groups.flatMap((g) => g.rows).filter((r, i, all) => r.available && all.findIndex((x) => x.symbol === r.symbol) === i)} />
        </Panel>
      ) : (
        groups.map((g) => (
          <Panel key={g.id}>
            <Carousel title={g.title} rows={g.rows} grid />
            {g.id === "mine" && (
              <Link href="/watchlist#etfs" className="mt-1 inline-block text-sm text-accent-300">
                Edit on your watchlist →
              </Link>
            )}
          </Panel>
        ))
      )}
      {etfs && !myEtfs?.length && (
        <Link href="/watchlist#etfs" className="px-1 text-sm text-accent-300">
          Add ETFs to your watchlist →
        </Link>
      )}
      <p className="px-1 text-[11px] leading-relaxed text-slate-500">
        Trend uses 6- and 12-month returns (both up = uptrend, both down = downtrend). Long-term figures come from the saved market data (Setup &amp; status). Sector ETFs
        are on the Sectors page. Research only, not recommendations.
      </p>
    </>
  );
}
