"use client";

import { useBrief } from "@/components/BriefProvider";
import PriceChart from "@/components/PriceChart";
import { greeting } from "@/components/Widgets";
import { Skeleton } from "@/components/Sections";
import { AttentionCard, KpiRow, NamesTable, StatStack, WeekSchedule } from "@/components/Dashboard";
import { TopDownTiles } from "@/components/TopDown";
import { LongTermPicks, ViewLinks } from "@/components/ViewPanels";
import { ViewSwitch } from "@/components/ViewSwitch";
import { CHART_RANGE } from "@/lib/prefs";
import { quickLines } from "@/lib/quickBrief";
import { toneWord } from "@/lib/theme";

const LINKS = {
  day: [
    { href: "/why", label: "Market Movers", note: "Today's biggest risers and fallers, and why" },
    { href: "/calendar", label: "Calendar", note: "Today's data releases and results" },
    { href: "/markets", label: "Markets", note: "Indices, rates, oil and the dollar right now" },
  ],
  swing: [
    { href: "/screener", label: "Screener", note: "Sorted by the best past month" },
    { href: "/sectors", label: "Sectors", note: "Which sectors are leading this week" },
    { href: "/calendar", label: "Calendar", note: "Results and events in the next 2 weeks" },
  ],
  long: [
    { href: "/shortlist", label: "1–2 year shortlist", note: "Up to 5 picks per sector, with reasons" },
    { href: "/macro", label: "Macro", note: "Rates, inflation and growth: the big picture" },
    { href: "/screener", label: "Screener", note: "Sorted by the highest overall score" },
  ],
} as const;

/**
 * Today. The order depends on your view (Day, Swing or Long-term), which you can switch at the top.
 * Every view has the same sections; only what comes first changes.
 */
export default function TodayPage() {
  const { brief, etfs, prefs } = useBrief();
  const lines = brief ? quickLines(brief) : [];
  const view = prefs.view;

  const chart = (
    <div key="chart" className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <PriceChart key={view} symbol="^GSPC" defaultRange={CHART_RANGE[view]} />
      {brief && <StatStack brief={brief} />}
    </div>
  );
  const attention = brief && (
    <div key="attention" className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
      <AttentionCard brief={brief} etfs={etfs} />
      <WeekSchedule brief={brief} />
    </div>
  );
  const names = brief && <NamesTable key={`names-${view}`} brief={brief} defaultTab={view === "day" ? "today" : "week"} />;
  const tiles = brief && <TopDownTiles key="tiles" brief={brief} etfs={etfs} />;
  const links = <ViewLinks key="links" links={[...LINKS[view]]} />;

  const order =
    view === "day"
      ? [chart, attention, names, links, tiles]
      : view === "swing"
        ? [names, attention, chart, links, tiles]
        : [<LongTermPicks key="picks" />, tiles, links, chart, attention, names];

  return (
    <>
      <div className="px-1 pt-2">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-white">{greeting()}</h2>
        {brief && (
          <p className="mt-1 max-w-3xl text-sm text-slate-300">
            <b className="font-medium text-white">{toneWord[brief.macro.tone]}</b> today: {lines[0]?.text.toLowerCase()}. {lines[1]?.text}.
          </p>
        )}
        <div className="mt-3">
          <ViewSwitch />
        </div>
      </div>
      {!brief ? (
        <Skeleton />
      ) : (
        <>
          <KpiRow brief={brief} />
          {order}
          <p className="pt-2 text-center text-xs text-slate-500">That&apos;s today&apos;s brief. More detail in Macro, Markets, Sectors, ETFs, Indices and Calendar.</p>
        </>
      )}
    </>
  );
}
