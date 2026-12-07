import type { Briefing } from "@/lib/types";
import { glass } from "@/lib/theme";

/** Which data sources worked, what failed and how delayed each one is. */
export default function DataSources({ brief }: { brief: Briefing }) {
  return (
    <section className={`rounded-3xl p-5 text-xs text-slate-400 ${glass}`} aria-label="Data sources and delays">
      <h2 className="mb-3 text-sm font-medium text-slate-200">Data sources & delays</h2>
      <p className="mb-3 text-slate-500">
        Refresh asks every source again. To stay within limits, each source&apos;s answer is reused for a short time: prices about 5 min, index levels 15 min,
        news 10 min, calendars 3 hours, 52-week data and price history up to a day.
      </p>
      <ul className="space-y-1.5">
        {brief.sources.map((s) => (
          <li key={s.name} className="flex flex-col gap-0.5 border-b border-white/5 pb-1.5 last:border-0 sm:flex-row sm:justify-between sm:gap-3">
            <span>
              <span className={s.state === "ok" ? "text-sea-400" : s.state === "failed" ? "text-wine-400" : "text-slate-500"}>
                {s.state === "ok" ? "●" : s.state === "failed" ? "✕" : "○"}
              </span>{" "}
              {s.name}
              {s.detail && <span className={s.state === "failed" ? "text-wine-300" : "text-slate-500"}> ({s.detail})</span>}
            </span>
            <span className="pl-4 text-slate-500 sm:pl-0 sm:text-right">{s.delay}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
