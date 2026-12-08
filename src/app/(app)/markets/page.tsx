"use client";

import { useBrief } from "@/components/BriefProvider";
import { ItemList } from "@/components/Details";
import { NewsList } from "@/components/News";
import { Skeleton } from "@/components/Sections";
import { Panel, TopDownHeader } from "@/components/TopDown";

/** 2. Markets: today's US and UK index moves and market headlines. */
export default function MarketsPage() {
  const { brief } = useBrief();
  return (
    <>
      <TopDownHeader title="Markets" blurb="How the main US and UK stock indices moved in the latest session." headline={brief?.markets.headline} tone={brief?.markets.tone} />
      {!brief ? (
        <Skeleton />
      ) : (
        <>
          <Panel title="Indices today">
            <ItemList items={brief.markets.items} notes={brief.markets.notes} />
          </Panel>
          {brief.markets.news && brief.markets.news.length > 0 && (
            <Panel className="[&_h3:first-child]:mt-0 [&_h4:first-child]:mt-0">
              <NewsList title="Market headlines" items={brief.markets.news} />
            </Panel>
          )}
        </>
      )}
    </>
  );
}
