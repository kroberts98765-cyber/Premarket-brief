"use client";

import { useBrief } from "@/components/BriefProvider";
import { SectorBars } from "@/components/Details";
import { Carousel } from "@/components/Etfs";
import { Skeleton } from "@/components/Sections";
import { Panel, TopDownHeader } from "@/components/TopDown";
import { MarketMood, moodCounts } from "@/components/Widgets";

/** 3. Sectors: which of the 11 US sectors are up or down today, plus each sector ETF's long-term trend. */
export default function SectorsPage() {
  const { brief, etfs } = useBrief();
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
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_20rem]">
            <Panel>
              <div className="[&>div]:mt-0">
                <SectorBars sectors={brief.markets.sectors ?? []} />
              </div>
            </Panel>
            <MarketMood brief={brief} />
          </div>
          <Panel>
            {sectorEtfs ? (
              <Carousel title="Sector ETFs: long-term view" rows={sectorEtfs.rows} grid />
            ) : (
              <p className="text-sm text-slate-500">{etfs ? "Sector ETF trends aren't available right now." : "Loading the long-term view…"}</p>
            )}
          </Panel>
        </>
      )}
    </>
  );
}
