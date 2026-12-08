"use client";

import { useState } from "react";
import { useBrief } from "@/components/BriefProvider";
import { SectorBars } from "@/components/Details";
import { Carousel } from "@/components/Etfs";
import { EtfTable, PageNote, SectorHeatmap, useInsights, ViewToggle } from "@/components/Insights";
import { Skeleton } from "@/components/Sections";
import { Panel, TopDownHeader } from "@/components/TopDown";
import { MarketMood, moodCounts } from "@/components/Widgets";
import { sectorsNote } from "@/lib/pageNotes";

/** 3. Sectors: today's moves, the heatmap over time (tap for biggest companies), market mood and sector ETF trends. */
export default function SectorsPage() {
  const { brief, etfs } = useBrief();
  const ins = useInsights();
  const [view, setView] = useState<"tiles" | "table">("tiles");
  const c = moodCounts(brief?.markets.sectors ?? []);
  const sectorEtfs = etfs?.groups.find((g) => g.id === "sectors");
  return (
    <>
      <TopDownHeader
        title="Sectors"
        blurb="Which parts of the US market are leading and lagging. Each sector is tracked by its ETF (XLK = technology, XLF = financials…)."
        headline={brief ? (c.total ? `${c.up} of ${c.total} US sectors up today` : "No sector data yet") : undefined}
      />
      {!brief ? (
        <Skeleton />
      ) : (
        <>
          <PageNote lines={sectorsNote(brief, ins?.ok ? ins : null)} asOf={ins?.asOf} sample={brief.sampleMode || ins?.sample} />
          {ins?.ok && ins.sectors ? (
            <SectorHeatmap rows={ins.sectors} brief={brief} />
          ) : (
            <Panel>
              <p className="text-sm text-slate-500">{ins ? `The heatmap needs the saved market data: ${ins.problem}.` : "Loading the heatmap…"}</p>
            </Panel>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_20rem]">
            <Panel className="[&>div]:mt-0">
              <SectorBars sectors={brief.markets.sectors ?? []} />
            </Panel>
            <MarketMood brief={brief} />
          </div>
          <Panel>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">Sector ETFs: long-term view</h3>
              <ViewToggle view={view} onChange={setView} />
            </div>
            {!sectorEtfs ? (
              <p className="text-sm text-slate-500">{etfs ? "Sector ETF trends aren't available right now." : "Loading the long-term view…"}</p>
            ) : view === "table" ? (
              <EtfTable rows={sectorEtfs.rows} />
            ) : (
              <Carousel title="Tap a tile for its news" rows={sectorEtfs.rows} grid />
            )}
          </Panel>
        </>
      )}
    </>
  );
}
