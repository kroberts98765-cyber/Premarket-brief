"use client";

import { useBrief } from "@/components/BriefProvider";
import { Carousel, EtfNotes } from "@/components/Etfs";
import { Panel, TopDownHeader } from "@/components/TopDown";

/** 5. Indices: global stock indices with their long-term trend, and notes written from the data. */
export default function IndicesPage() {
  const { etfs } = useBrief();
  const indices = etfs?.groups.find((g) => g.id === "indices");
  const live = indices?.rows.filter((r) => r.available) ?? [];
  const up = live.filter((r) => r.trend === "Uptrend").length;
  const down = live.filter((r) => r.trend === "Downtrend").length;
  const headline = !etfs ? undefined : live.length ? `${up} of ${live.length} indices in an uptrend${down ? `, ${down} in a downtrend` : ""}` : "No index data yet";
  return (
    <>
      <TopDownHeader title="Indices" blurb="Global stock indices: price, 52-week range and trend against their 50- and 200-day averages. Tap a tile for its news." headline={headline} />
      {!etfs ? (
        <Panel>
          <p className="text-sm text-slate-500">Loading indices…</p>
        </Panel>
      ) : (
        <>
          {etfs.notes.length > 0 && (
            <Panel title="What the long-term data says">
              <EtfNotes notes={etfs.notes} />
            </Panel>
          )}
          {indices && (
            <Panel>
              <Carousel title={indices.title} rows={indices.rows} grid />
            </Panel>
          )}
          <p className="px-1 text-[11px] leading-relaxed text-slate-500">
            Above both averages = uptrend, below both = downtrend. Where FMP has no index level, a labelled US-listed ETF stands in (e.g. EWJ for the Nikkei). Research only.
          </p>
        </>
      )}
    </>
  );
}
