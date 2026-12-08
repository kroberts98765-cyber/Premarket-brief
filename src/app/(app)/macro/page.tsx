"use client";

import { useBrief } from "@/components/BriefProvider";
import { MacroGrid, PageNote, useMacroHistory } from "@/components/Insights";
import { NewsList } from "@/components/News";
import { Skeleton } from "@/components/Sections";
import { Panel, TopDownHeader } from "@/components/TopDown";
import { macroNote } from "@/lib/pageNotes";

/** 1. Macro: the big picture (rates, dollar, fear gauge, oil, gold, pound), each with a 1-year chart and what it means. */
export default function MacroPage() {
  const { brief } = useBrief();
  const series = useMacroHistory();
  return (
    <>
      <TopDownHeader title="Macro" blurb="The big picture first: interest rates, the dollar, the fear gauge, oil, gold and the pound." headline={brief?.macro.headline} tone={brief?.macro.tone} />
      {!brief ? (
        <Skeleton />
      ) : (
        <>
          <PageNote lines={macroNote(brief, series ?? [])} sample={brief.sampleMode} />
          <MacroGrid items={brief.macro.items} series={series} />
          {brief.macro.notes?.length ? (
            <ul className="space-y-1 px-1 text-xs text-slate-500">
              {brief.macro.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          ) : null}
          {brief.macro.news && brief.macro.news.length > 0 && (
            <Panel className="[&_h3:first-child]:mt-0">
              <NewsList title="Macro headlines" items={brief.macro.news} />
            </Panel>
          )}
        </>
      )}
    </>
  );
}
