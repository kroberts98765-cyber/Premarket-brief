"use client";

import { useBrief } from "@/components/BriefProvider";
import { ItemList } from "@/components/Details";
import { BreadthPanel, IndexCharts, MoversPanel, PageNote, useInsights } from "@/components/Insights";
import { NewsList } from "@/components/News";
import { Skeleton } from "@/components/Sections";
import { Panel, TopDownHeader } from "@/components/TopDown";
import { marketsNote } from "@/lib/pageNotes";

/** 2. Markets: index moves, charts, breadth (how many stocks joined in), biggest movers and headlines. */
export default function MarketsPage() {
  const { brief } = useBrief();
  const ins = useInsights();
  return (
    <>
      <TopDownHeader title="Markets" blurb="How the main US and UK stock indices moved, and how many stocks joined in." headline={brief?.markets.headline} tone={brief?.markets.tone} />
      {!brief ? (
        <Skeleton />
      ) : (
        <>
          <PageNote lines={marketsNote(brief, ins?.ok ? ins : null)} asOf={ins?.asOf} sample={brief.sampleMode || ins?.sample} />
          <Panel title="Indices today">
            <ItemList items={brief.markets.items} notes={brief.markets.notes} />
          </Panel>
          <IndexCharts />
          {ins?.ok && ins.breadth && ins.movers ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
              <BreadthPanel b={ins.breadth} />
              <MoversPanel movers={ins.movers} />
            </div>
          ) : (
            <Panel>
              <p className="text-sm text-slate-500">{ins ? `Breadth and movers need the saved market data: ${ins.problem}.` : "Loading breadth and movers…"}</p>
            </Panel>
          )}
          {brief.markets.news && brief.markets.news.length > 0 && (
            <Panel className="[&_h3:first-child]:mt-0">
              <NewsList title="Market headlines" items={brief.markets.news} />
            </Panel>
          )}
        </>
      )}
    </>
  );
}
