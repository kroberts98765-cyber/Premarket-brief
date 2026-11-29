import type { Briefing, CalendarEvent, DetailItem, Impact, SectorPerf, StockIdea } from "@/lib/types";
import { toneText } from "@/lib/theme";

/** Small at-a-glance summaries shown on each closed dashboard tile. Nothing here is new data. */

/** Short labels so tiles never need to cut text off. */
const SHORT: Record<string, string> = {
  "US 10-year yield": "US 10Y",
  "Dollar index": "Dollar",
  "VIX (fear gauge)": "VIX",
  "Dow Jones": "Dow",
  "Oil (WTI)": "Oil",
};

function MiniStat({ item }: { item?: DetailItem }) {
  if (!item) return null;
  return (
    <div className="min-w-0 rounded-xl bg-black/20 px-3 py-2 ring-1 ring-white/5">
      <p className="text-[10px] uppercase tracking-wider text-slate-500">{SHORT[item.label] ?? item.label}</p>
      <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 tabular-nums leading-tight">
        <span className="text-sm text-slate-100">{item.value}</span>
        {item.note && <span className={`text-xs ${toneText[item.tone ?? "neutral"]}`}>{item.note}</span>}
      </p>
    </div>
  );
}

const pick = (items: DetailItem[], ...labels: string[]) => labels.map((l) => items.find((i) => i.label.startsWith(l)));

export function MacroPreview({ macro }: { macro: Briefing["macro"] }) {
  const stats = pick(macro.items, "US 10-year", "Dollar", "VIX");
  return (
    <div className="grid grid-cols-3 gap-2">
      {stats.map((s, i) => (
        <MiniStat key={s?.label ?? i} item={s} />
      ))}
    </div>
  );
}

function SectorLine({ sectors }: { sectors?: SectorPerf[] }) {
  if (!sectors || sectors.length < 2) return null;
  const best = sectors[0];
  const worst = sectors[sectors.length - 1];
  const fmt = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
  return (
    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
      <span>
        Best: <span className="text-slate-200">{best.name}</span> <span className={best.changePct >= 0 ? "text-sea-300" : "text-wine-300"}>{fmt(best.changePct)}</span>
      </span>
      <span>
        Worst: <span className="text-slate-200">{worst.name}</span> <span className={worst.changePct >= 0 ? "text-sea-300" : "text-wine-300"}>{fmt(worst.changePct)}</span>
      </span>
    </p>
  );
}

export function MarketsPreview({ markets }: { markets: Briefing["markets"] }) {
  const stats = pick(markets.items, "S&P", "Nasdaq", "Dow", "FTSE");
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-2">
        {stats.map((s, i) => (
          <MiniStat key={s?.label ?? i} item={s} />
        ))}
      </div>
      <SectorLine sectors={markets.sectors} />
    </div>
  );
}

const biasDot: Record<StockIdea["bias"], string> = { bullish: "bg-sea-400", bearish: "bg-wine-400", watch: "bg-copper-400" };

export function StocksPreview({ stocks }: { stocks: Briefing["stocks"] }) {
  const top = stocks.today.slice(0, 3);
  if (top.length === 0) return <p className="text-xs text-slate-500">Nothing notable right now.</p>;
  return (
    <div>
      <ul className="grid grid-cols-3 gap-2">
        {top.map((s) => (
          <li key={s.ticker} className="min-w-0 rounded-xl bg-black/20 px-3 py-2 ring-1 ring-white/5">
            <p className="flex items-center gap-1.5">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${biasDot[s.bias]}`} />
              <span className="truncate font-display text-sm font-medium tracking-wide">{s.ticker}</span>
            </p>
            <p className="mt-0.5 text-[10px] capitalize text-slate-500">
              {s.bias} · <span className="tabular-nums text-slate-300">{s.score}</span>
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[10px] text-slate-500">
        Top of today&apos;s list · {stocks.week.length} more on this week&apos;s · tap for reasons, news & results
      </p>
    </div>
  );
}

const impactDot: Record<Impact, string> = { High: "bg-wine-400", Medium: "bg-copper-400", Low: "bg-slate-500" };

export function CalendarPreview({ calendar }: { calendar: Briefing["calendar"] }) {
  const next: CalendarEvent[] = [...calendar.today, ...calendar.thisWeek, ...calendar.next2Weeks].slice(0, 3);
  if (next.length === 0) return <p className="text-xs text-slate-500">No major events coming up.</p>;
  const day = (d: string) =>
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", day: "numeric" }).format(new Date(`${d}T12:00:00Z`));
  return (
    <ul className="space-y-1.5">
      {next.map((e) => (
        <li key={`${e.date}-${e.title}`} className="flex items-center gap-2 text-xs">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${impactDot[e.impact]}`} aria-label={`${e.impact} impact`} />
          <span className="w-14 shrink-0 text-slate-500">{day(e.date)}</span>
          <span className="min-w-0 flex-1 truncate text-slate-200">{e.title}</span>
          {e.time && /^\d\d:\d\d$/.test(e.time) && <span className="shrink-0 tabular-nums text-slate-500">{e.time}</span>}
        </li>
      ))}
    </ul>
  );
}
