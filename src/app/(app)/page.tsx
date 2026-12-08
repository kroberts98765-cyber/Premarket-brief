"use client";

import { useBrief } from "@/components/BriefProvider";
import PriceChart from "@/components/PriceChart";
import { greeting } from "@/components/Widgets";
import { Skeleton } from "@/components/Sections";
import { AttentionCard, KpiRow, NamesTable, StatStack, WeekSchedule } from "@/components/Dashboard";
import { TopDownTiles } from "@/components/TopDown";
import { quickLines } from "@/lib/quickBrief";
import { toneWord } from "@/lib/theme";

/** Today: key numbers, the S&P 500 chart with stats beside it, what needs attention, the week, and names to monitor. */
export default function TodayPage() {
  const { brief, etfs } = useBrief();
  const lines = brief ? quickLines(brief) : [];
  return (
    <>
      <div className="px-1 pt-2">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-white">{greeting()}</h2>
        {brief && (
          <p className="mt-1 max-w-3xl text-sm text-slate-300">
            <b className="font-medium text-white">{toneWord[brief.macro.tone]}</b> today: {lines[0]?.text.toLowerCase()}. {lines[1]?.text}.
          </p>
        )}
      </div>
      {!brief ? (
        <Skeleton />
      ) : (
        <>
          <KpiRow brief={brief} />
          <TopDownTiles brief={brief} etfs={etfs} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
            <PriceChart symbol="^GSPC" />
            <StatStack brief={brief} />
          </div>
          <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
            <AttentionCard brief={brief} etfs={etfs} />
            <WeekSchedule brief={brief} />
          </div>
          <NamesTable brief={brief} />
          <p className="pt-2 text-center text-xs text-slate-500">That&apos;s today&apos;s brief. More detail in Macro, Markets, Sectors, ETFs, Indices and Calendar.</p>
        </>
      )}
    </>
  );
}
