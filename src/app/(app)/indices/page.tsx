"use client";

import { useState } from "react";
import { useBrief } from "@/components/BriefProvider";
import { Carousel, EtfNotes } from "@/components/Etfs";
import { EtfTable, PageNote, ViewToggle } from "@/components/Insights";
import { Panel, TopDownHeader } from "@/components/TopDown";
import { indicesNote } from "@/lib/pageNotes";

/** 5. Indices: global stock indices with their long-term trend, as tiles or a sortable table. */
export default function IndicesPage() {
  const { etfs } = useBrief();
  const [view, setView] = useState<"tiles" | "table">("tiles");
  const indices = etfs?.groups.find((g) => g.id === "indices");
  const live = indices?.rows.filter((r) => r.available) ?? [];
  const up = live.filter((r) => r.trend === "Uptrend").length;
  const down = live.filter((r) => r.trend === "Downtrend").length;
  const headline = !etfs ? undefined : live.length ? `${up} of ${live.length} indices in an uptrend${down ? `, ${down} in a downtrend` : ""}` : "No index data yet";
  const longTermNotes = (etfs?.notes ?? []).filter((n) => !/^Index trends compare|^Some long-term/.test(n));
  return (
    <>
      <TopDownHeader title="Indices" blurb="Global stock indices: price, 52-week range and trend against their 50- and 200-day averages. Tap a tile for its news." headline={headline} />
      <PageNote lines={indicesNote(etfs)} sample={etfs?.sample} />
      {!etfs ? (
        <Panel>
          <p className="text-sm text-slate-500">Loading indices…</p>
        </Panel>
      ) : (
        <>
          {indices && (
            <Panel>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">{indices.title}</h3>
                <ViewToggle view={view} onChange={setView} />
              </div>
              {view === "table" ? <EtfTable rows={live} longTerm="averages" /> : <Carousel title="Tap a tile for its news" rows={indices.rows} grid />}
            </Panel>
          )}
          {longTermNotes.length > 0 && (
            <Panel title="Across markets (long-term)">
              <EtfNotes notes={longTermNotes} />
            </Panel>
          )}
          <p className="px-1 text-[11px] leading-relaxed text-slate-500">
            Above both averages = uptrend, below both = downtrend. Trend lines use each index&apos;s US-listed stand-in ETF (e.g. SPY for the S&amp;P 500, EWJ for the Nikkei). Research only.
          </p>
        </>
      )}
    </>
  );
}
