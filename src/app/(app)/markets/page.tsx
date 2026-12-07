"use client";

import { useBrief } from "@/components/BriefProvider";
import DataSources from "@/components/DataSources";
import { EtfsCard, MacroCard, MarketsCard, Skeleton } from "@/components/Sections";

/** Markets: top-down view (macro, then markets and sectors, then ETFs & indices) and data sources. */
export default function MarketsPage() {
  const { brief } = useBrief();
  return (
    <>
      <div className="px-1 pt-1">
        <h2 className="font-display text-2xl font-medium tracking-tight text-white">Markets</h2>
        <p className="mt-0.5 text-sm text-slate-400">Top-down: the big picture first, then sectors, then indices and ETFs.</p>
      </div>
      {!brief ? (
        <Skeleton />
      ) : (
        <>
          <div className="grid grid-flow-row-dense items-stretch gap-4 md:grid-cols-2">
            <MacroCard brief={brief} />
            <MarketsCard brief={brief} />
            <EtfsCard />
          </div>
          <DataSources brief={brief} />
        </>
      )}
    </>
  );
}
