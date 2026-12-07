"use client";

import { useBrief } from "@/components/BriefProvider";
import QuickBrief from "@/components/QuickBrief";
import PriceChart from "@/components/PriceChart";
import { EventWeek, greeting, MarketMood } from "@/components/Widgets";
import { Skeleton, StocksCard } from "@/components/Sections";

/** Today: greeting, today's brief, the S&P 500 chart, market mood, names to monitor and the event week. */
export default function TodayPage() {
  const { brief, etfs } = useBrief();
  return (
    <>
      <div className="px-1 pt-1">
        <h2 className="font-display text-2xl font-medium tracking-tight text-white">{greeting()}</h2>
        <p className="mt-0.5 text-sm text-slate-400">Here&apos;s your market brief. Tap any card for the detail.</p>
      </div>
      {!brief ? (
        <Skeleton />
      ) : (
        <>
          <QuickBrief brief={brief} etfs={etfs} />
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <PriceChart symbol="^GSPC" />
            </div>
            <MarketMood brief={brief} />
          </div>
          <div className="grid grid-flow-row-dense items-stretch gap-4 md:grid-cols-2">
            <StocksCard brief={brief} />
            <EventWeek brief={brief} />
          </div>
          <p className="pt-2 text-center text-xs text-slate-500">That&apos;s today&apos;s brief. More detail in Markets and Calendar.</p>
        </>
      )}
    </>
  );
}
