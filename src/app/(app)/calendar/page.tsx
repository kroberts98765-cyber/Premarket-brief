"use client";

import { useBrief } from "@/components/BriefProvider";
import { EventWeek } from "@/components/Widgets";
import { CalendarCard, Skeleton } from "@/components/Sections";

/** Calendar: this week's event load, then the full list of upcoming events. */
export default function CalendarPage() {
  const { brief } = useBrief();
  return (
    <>
      <div className="px-1 pt-1">
        <h2 className="font-display text-2xl font-medium tracking-tight text-white">Calendar</h2>
        <p className="mt-0.5 text-sm text-slate-400">Economic data, central bank decisions and big-company earnings, in UK time.</p>
      </div>
      {!brief ? (
        <Skeleton />
      ) : (
        <>
          <EventWeek brief={brief} compact />
          <CalendarCard brief={brief} defaultOpen />
        </>
      )}
    </>
  );
}
