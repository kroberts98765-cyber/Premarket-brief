import type { CalendarEvent, DetailItem, Impact, StockIdea, Tone } from "@/lib/types";
import { formatUkDay } from "@/lib/time";

const toneText: Record<Tone, string> = {
  positive: "text-emerald-400",
  negative: "text-rose-400",
  neutral: "text-slate-300",
  mixed: "text-amber-400",
};

export function ItemList({ items, notes }: { items: DetailItem[]; notes?: string[] }) {
  return (
    <div>
      <ul className="grid gap-x-6 sm:grid-cols-2">
        {items.map((it) => (
          <li key={it.label} className="flex items-baseline justify-between gap-3 border-b border-slate-800/60 py-2 text-sm">
            <span className="text-slate-300">{it.label}</span>
            <span className="text-right tabular-nums">
              {it.value && <span className="text-slate-100">{it.value}</span>}
              {it.note && <span className={`ml-2 ${toneText[it.tone ?? "neutral"]}`}>{it.note}</span>}
            </span>
          </li>
        ))}
      </ul>
      {notes?.map((n) => (
        <p key={n} className="mt-3 text-xs text-slate-500">{n}</p>
      ))}
    </div>
  );
}

const biasStyle: Record<StockIdea["bias"], string> = {
  bullish: "bg-emerald-500/15 text-emerald-300",
  bearish: "bg-rose-500/15 text-rose-300",
  watch: "bg-sky-500/15 text-sky-300",
};

export function StockList({ title, stocks }: { title: string; stocks: StockIdea[] }) {
  return (
    <div className="mb-4 last:mb-0">
      <h3 className="mb-2 text-sm font-semibold text-slate-300">{title}</h3>
      {stocks.length === 0 ? (
        <p className="text-sm text-slate-500">Nothing notable right now.</p>
      ) : (
        <ul className="space-y-2">
          {stocks.map((s) => (
            <li key={s.ticker} className="rounded-xl bg-slate-950/60 p-3">
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold">{s.ticker}</span>
                <span className="truncate text-xs text-slate-500">{s.name}</span>
                <span className={`ml-auto rounded-full px-2 py-0.5 text-xs ${biasStyle[s.bias]}`}>{s.bias}</span>
                <span className="w-9 text-right text-sm tabular-nums text-slate-300">{s.score}</span>
              </div>
              <p className="mt-1 text-sm text-slate-300">{s.reason}</p>
              <p className="mt-1 text-xs text-slate-500">Catalyst: {s.catalyst}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const impactStyle: Record<Impact, string> = {
  High: "bg-rose-500/20 text-rose-300 border-rose-500/40",
  Medium: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  Low: "bg-slate-500/15 text-slate-300 border-slate-500/40",
};

export function EventList({ title, events }: { title: string; events: CalendarEvent[] }) {
  return (
    <div className="mb-4 last:mb-0">
      <h3 className="mb-2 text-sm font-semibold text-slate-300">{title}</h3>
      {events.length === 0 ? (
        <p className="text-sm text-slate-500">No major events.</p>
      ) : (
        <ul className="divide-y divide-slate-800/60">
          {events.map((e) => (
            <li key={`${e.date}-${e.title}`} className="flex items-center gap-3 py-2 text-sm">
              <span className="w-24 shrink-0 text-xs text-slate-400">
                {formatUkDay(e.date)}
                {e.time && <span className="block">{e.time} UK</span>}
              </span>
              <span className="min-w-0 flex-1">
                {e.title}
                {e.region && <span className="ml-1 text-xs text-slate-500">({e.region})</span>}
              </span>
              <span className={`shrink-0 rounded-md border px-2 py-0.5 text-xs ${impactStyle[e.impact]}`}>{e.impact}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
