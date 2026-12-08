"use client";

import { useBrief } from "@/components/BriefProvider";
import { ItemList } from "@/components/Details";
import { NewsList } from "@/components/News";
import { Skeleton } from "@/components/Sections";
import { Panel, TopDownHeader } from "@/components/TopDown";

/** 1. Macro: the big picture (rates, dollar, fear gauge, oil, gold, pound) and macro headlines. */
export default function MacroPage() {
  const { brief } = useBrief();
  return (
    <>
      <TopDownHeader title="Macro" blurb="The big picture first: interest rates, the dollar, the fear gauge, oil, gold and the pound." headline={brief?.macro.headline} tone={brief?.macro.tone} />
      {!brief ? (
        <Skeleton />
      ) : (
        <>
          <Panel title="Key numbers">
            <ItemList items={brief.macro.items} notes={brief.macro.notes} />
          </Panel>
          {brief.macro.news && brief.macro.news.length > 0 && (
            <Panel className="[&_h3:first-child]:mt-0 [&_h4:first-child]:mt-0">
              <NewsList title="Macro headlines" items={brief.macro.news} />
            </Panel>
          )}
        </>
      )}
    </>
  );
}
