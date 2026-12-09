"use client";

import Link from "next/link";
import { tickerHref } from "./Ticker";

/**
 * Building blocks for the top-down pages: the "What's happening" note, sparklines, Macro mini charts,
 * market breadth, biggest movers, the sector heatmap and the sortable ETF/index table.
 */
import { Fragment, useEffect, useMemo, useState } from "react";
import type { Briefing, DetailItem, EtfRow, Trend } from "@/lib/types";
import type { Insights } from "@/lib/store/load";
import type { Breadth, Mover, SectorRow } from "@/lib/store/stats";
import type { MacroSeries } from "@/lib/sources/macroHistory";
import { macroMeaning } from "@/lib/pageNotes";
import { glass, toneText } from "@/lib/theme";
import { useBrief } from "./BriefProvider";
import PriceChart from "./PriceChart";

// ---------------- Data hooks ----------------

let insightsCache: { key: string; data: Insights } | null = null;

/** Saved-data figures (breadth, movers, sectors). Fetched again after each briefing refresh. */
export function useInsights(): Insights | null {
  const { brief } = useBrief();
  const key = brief?.generatedAt ?? "";
  const [data, setData] = useState<Insights | null>(insightsCache?.data ?? null);
  useEffect(() => {
    if (insightsCache?.key === key) return setData(insightsCache.data);
    let alive = true;
    fetch("/api/insights", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: Insights) => {
        insightsCache = { key, data: d };
        if (alive) setData(d);
      })
      .catch(() => alive && setData({ ok: false, problem: "couldn't load saved data", asOf: null, loaded: 0 }));
    return () => {
      alive = false;
    };
  }, [key]);
  return data;
}

let macroCache: MacroSeries[] | null = null;

export function useMacroHistory(): MacroSeries[] | null {
  const [data, setData] = useState<MacroSeries[] | null>(macroCache);
  useEffect(() => {
    if (macroCache) return;
    fetch("/api/macro-history", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { series: MacroSeries[] }) => setData((macroCache = d.series)))
      .catch(() => setData([]));
  }, []);
  return data;
}

// ---------------- Formatting ----------------

const f1 = (n?: number | null) => (n == null ? "–" : `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}%`);
const toneOf = (n?: number | null) => (n == null ? "text-slate-500" : n > 0 ? "text-sea-300" : n < 0 ? "text-wine-300" : "text-slate-300");
const day = (d: string | null) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) : "");
const price = (n?: number) =>
  n == null ? "–" : n >= 1000 ? n.toLocaleString("en-GB", { maximumFractionDigits: 0 }) : n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---------------- What's happening ----------------

export function PageNote({ lines, asOf, sample }: { lines: string[]; asOf?: string | null; sample?: boolean }) {
  return (
    <section className="glass-accent rounded-3xl p-4 sm:p-5" aria-label="What's happening">
      <p className="text-sm font-medium text-white">What&apos;s happening</p>
      <ul className="mt-2 space-y-1.5">
        {lines.filter(Boolean).map((l) => (
          <li key={l} className="flex gap-2 text-sm leading-snug text-white/90">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-white/60" aria-hidden />
            <span>{l}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px] text-white/55">
        Written by simple rules from the data{asOf ? `; saved prices as of ${day(asOf)}` : ""}{sample ? " (sample data)" : ""}. Research only, not advice.
      </p>
    </section>
  );
}

// ---------------- Sparkline ----------------

export function Sparkline({ values, height = 36, className = "" }: { values?: number[]; height?: number; className?: string }) {
  if (!values || values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${height - 2 - ((v - min) / span) * (height - 4)}`).join(" ");
  const up = values.at(-1)! >= values[0];
  const colour = up ? "#3cc4a4" : "#d6546a"; // green up / red down, same as everywhere else
  return (
    <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className={`w-full ${className}`} style={{ height }} aria-hidden>
      <polyline points={`0,${height} ${pts} 100,${height}`} fill={colour} opacity="0.12" stroke="none" />
      <polyline points={pts} fill="none" stroke={colour} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

// ---------------- Macro ----------------

const MACRO_SHORT: Record<string, string> = { "VIX (fear gauge)": "VIX · fear gauge", "Dollar index": "Dollar", "Oil (WTI)": "Oil (WTI)" };

export function MacroGrid({ items, series }: { items: DetailItem[]; series: MacroSeries[] | null }) {
  const forItem = (l: string) => series?.find((s) => l.startsWith(s.match));
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((it) => {
        const s = forItem(it.label);
        const pts = s?.points.slice(-260).map((p) => p[1]);
        return (
          <div key={it.label} className={`flex flex-col rounded-3xl p-4 ${glass}`}>
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs text-slate-400">{MACRO_SHORT[it.label] ?? it.label}</p>
              {it.note && <span className={`shrink-0 text-xs tabular-nums ${toneText[it.tone ?? "neutral"]}`}>{it.note} today</span>}
            </div>
            <p className="mt-1 font-display text-2xl font-medium tabular-nums text-white">{it.value}</p>
            <div className="mt-2">
              {pts ? <Sparkline values={pts} height={44} /> : <div className="h-11 rounded-lg bg-white/[0.03]" aria-hidden />}
              <p className="mt-1 flex justify-between text-[10px] text-slate-500">
                <span>{series === null ? "Loading chart…" : pts ? (s!.match === "Gold" ? "6 months" : "1 year") : "Chart unavailable"}</span>
                {pts && <span>{s!.source}</span>}
              </p>
            </div>
            <p className="mt-2 text-sm leading-snug text-slate-200">{macroMeaning(it, s)}</p>
            {it.source && <p className="mt-auto pt-2 text-[10px] text-slate-500">Today&apos;s figure: {it.source}</p>}
          </div>
        );
      })}
    </div>
  );
}

// ---------------- Markets ----------------

const INDEX_CHARTS = [
  { symbol: "^GSPC", label: "S&P 500" },
  { symbol: "^IXIC", label: "Nasdaq" },
  { symbol: "^DJI", label: "Dow" },
  { symbol: "^FTSE", label: "FTSE 100" },
];

/** One chart with buttons to switch index (each loads only when picked, to save data calls). */
export function IndexCharts() {
  const [sym, setSym] = useState(INDEX_CHARTS[0].symbol);
  return (
    <div className="space-y-2">
      <div className="glass-pill inline-flex max-w-full rounded-full p-1" role="tablist" aria-label="Pick an index">
        {INDEX_CHARTS.map((c) => (
          <button key={c.symbol} type="button" role="tab" aria-selected={sym === c.symbol} onClick={() => setSym(c.symbol)} className={`rounded-full px-3 py-1 text-xs ${sym === c.symbol ? "bg-accent-500/60 text-white" : "text-slate-400"}`}>
            {c.label}
          </button>
        ))}
      </div>
      <PriceChart key={sym} symbol={sym} />
    </div>
  );
}

function Bar({ label, value, of, hint }: { label: string; value: number; of: number; hint?: string }) {
  const p = of ? Math.round((value / of) * 100) : 0;
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="text-slate-300">{label}</span>
        <span className="tabular-nums text-slate-100">{p}%</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
        <div className={`h-full rounded-full ${p >= 60 ? "bg-sea-400" : p <= 40 ? "bg-wine-400" : "bg-slate-400"}`} style={{ width: `${p}%` }} />
      </div>
      {hint && <p className="mt-0.5 text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

export function BreadthPanel({ b }: { b: Breadth }) {
  const seg = (n: number) => `${b.total ? (n / b.total) * 100 : 0}%`;
  return (
    <section className={`rounded-3xl p-4 sm:p-5 ${glass}`} aria-label="Market breadth">
      <h3 className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">Breadth: how many stocks joined in</h3>
      <p className="mt-1 text-xs text-slate-500">S&amp;P 500 stocks, from the saved data. A rising index with most stocks rising is healthier than one lifted by a few giants.</p>
      <div className="mt-4">
        <div className="flex h-3 overflow-hidden rounded-full bg-white/5" aria-label={`${b.up} up, ${b.flat} flat, ${b.down} down`}>
          <span className="bg-sea-400" style={{ width: seg(b.up) }} />
          <span className="bg-slate-500" style={{ width: seg(b.flat) }} />
          <span className="bg-wine-400" style={{ width: seg(b.down) }} />
        </div>
        <p className="mt-1.5 flex justify-between text-xs">
          <span className="text-sea-300">{b.up} up</span>
          <span className="text-slate-400">{b.flat} flat</span>
          <span className="text-wine-300">{b.down} down</span>
        </p>
      </div>
      {b.withAverages > 0 && (
        <div className="mt-4 space-y-3">
          <Bar label="Above their 50-day average" value={b.above50} of={b.withAverages} hint="Short-term trend" />
          <Bar label="Above their 200-day average" value={b.above200} of={b.withAverages} hint="Long-term trend" />
        </div>
      )}
      <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-center">
        <div>
          <p className="text-lg tabular-nums text-sea-300">{b.nearHighs}</p>
          <p className="text-[11px] text-slate-500">near 52-week highs</p>
        </div>
        <div>
          <p className="text-lg tabular-nums text-wine-300">{b.nearLows}</p>
          <p className="text-[11px] text-slate-500">near 52-week lows</p>
        </div>
      </div>
    </section>
  );
}

function MoverList({ title, rows }: { title: string; rows: Mover[] }) {
  return (
    <div>
      <p className="mb-1 text-xs text-slate-400">{title}</p>
      <ul className="divide-y divide-white/5">
        {rows.length === 0 && <li className="py-2 text-sm text-slate-500">None today.</li>}
        {rows.map((m) => (
          <li key={m.symbol}>
            <Link href={tickerHref(m.symbol)} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2 active:bg-white/5 hover:bg-white/[0.03]">
              <span className="w-14 shrink-0 font-display text-sm font-medium text-white">{m.symbol}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-slate-200">{m.name}</span>
                <span className="block truncate text-[11px] text-slate-500">{m.sector}</span>
              </span>
              <span className={`shrink-0 text-sm tabular-nums ${toneOf(m.changePct)}`}>{f1(m.changePct)}</span>
              <span aria-hidden className="text-slate-600">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MoversPanel({ movers }: { movers: { up: Mover[]; down: Mover[] } }) {
  return (
    <section className={`rounded-3xl p-4 sm:p-5 ${glass}`} aria-label="Biggest movers">
      <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">Biggest S&amp;P 500 movers</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <MoverList title="Rose most" rows={movers.up} />
        <MoverList title="Fell most" rows={movers.down} />
      </div>
    </section>
  );
}

// ---------------- Sectors ----------------

const COLS = [
  { key: "day", label: "1D", scale: 2 },
  { key: "ret1w", label: "1W", scale: 4 },
  { key: "ret1m", label: "1M", scale: 8 },
  { key: "ret3m", label: "3M", scale: 15 },
  { key: "ret1y", label: "1Y", scale: 30 },
] as const;

function heat(v: number | undefined, scale: number) {
  if (v == null) return { background: "rgba(255,255,255,0.03)" };
  const a = Math.min(1, Math.abs(v) / scale) * 0.55 + 0.06;
  return { background: v >= 0 ? `rgba(45,190,160,${a})` : `rgba(214,84,106,${a})` };
}

const SECTOR_SHORT: Record<string, string> = { "Information Technology": "Technology", "Communication Services": "Communication" };

/** Rows = sectors, columns = time periods; colour shows how strong each move was. Tap a row for its biggest companies. */
export function SectorHeatmap({ rows, brief }: { rows: SectorRow[]; brief: Briefing }) {
  const [open, setOpen] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<(typeof COLS)[number]["key"]>("day");
  const live = new Map((brief.markets.sectors ?? []).map((s) => [s.symbol, s.changePct]));
  const data = useMemo(
    () => rows.map((r) => ({ ...r, day: live.get(r.etf) ?? r.day })).sort((a, b) => (b[sortBy] ?? -999) - (a[sortBy] ?? -999)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, sortBy, brief.markets.sectors],
  );
  return (
    <section className={`rounded-3xl p-4 sm:p-5 ${glass}`} aria-label="Sector heatmap">
      <h3 className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">Sector heatmap</h3>
      <p className="mt-1 text-xs text-slate-500">Each sector&apos;s ETF over 1 day to 1 year. Stronger colour = bigger move. Tap a column to sort, a sector to see its biggest companies.</p>
      {data.some((r) => r.ret1m == null) && (
        <p className="mt-1 text-xs text-slate-500">
          A &ldquo;–&rdquo; under 1M means that fund&apos;s daily price history isn&apos;t saved yet (1M can only be worked out from it). FMP fills it in where
          it can; otherwise the app saves each day&apos;s price itself, so 1M appears after about a month of morning loads.
        </p>
      )}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full border-separate border-spacing-1 text-sm">
          <thead>
            <tr>
              <th className="text-left text-[11px] font-normal text-slate-500">Sector</th>
              {COLS.map((c) => (
                <th key={c.key} className="w-16">
                  <button type="button" onClick={() => setSortBy(c.key)} className={`w-full rounded-lg py-1 text-[11px] ${sortBy === c.key ? "bg-white/10 text-white" : "text-slate-400"}`}>
                    {c.label}
                    {sortBy === c.key ? " ▾" : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((r) => (
              <Fragment key={r.etf}>
                <tr className="cursor-pointer" onClick={() => setOpen((o) => (o === r.etf ? null : r.etf))} aria-expanded={open === r.etf}>
                  <td className="whitespace-nowrap pr-2 text-slate-200">
                    <span className={`mr-1 inline-block text-[10px] text-slate-500 transition-transform ${open === r.etf ? "rotate-90" : ""}`}>▸</span>
                    {SECTOR_SHORT[r.sector] ?? r.sector} <span className="text-[10px] text-slate-500">{r.etf}</span>
                  </td>
                  {COLS.map((c) => (
                    <td key={c.key} className="rounded-lg py-1.5 text-center tabular-nums text-slate-100" style={heat(r[c.key], c.scale)}>
                      {r[c.key] == null ? "–" : f1(r[c.key])}
                    </td>
                  ))}
                </tr>
                {open === r.etf && (
                  <tr>
                    <td colSpan={COLS.length + 1} className="rounded-2xl bg-white/[0.03] p-3">
                      <p className="mb-2 text-xs text-slate-400">
                        Biggest companies in {SECTOR_SHORT[r.sector] ?? r.sector}
                        {r.upShare != null && <span> · {r.upShare}% of its stocks rose today</span>}
                      </p>
                      <ul className="grid gap-x-6 sm:grid-cols-2">
                        {r.top.map((m) => (
                          <li key={m.symbol} className="border-b border-white/5">
                            <Link href={tickerHref(m.symbol)} onClick={(e) => e.stopPropagation()} className="flex items-center gap-2 py-1.5 active:bg-white/5">
                              <span className="w-14 shrink-0 font-display text-sm text-white">{m.symbol}</span>
                              <span className="min-w-0 flex-1 truncate text-xs text-slate-400">{m.name}</span>
                              <span className={`text-sm tabular-nums ${toneOf(m.changePct)}`}>{f1(m.changePct)}</span>
                              <span aria-hidden className="text-slate-600">›</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ---------------- ETF / index table ----------------

type SortKey = "name" | "changePct" | "ret1m" | "ret1y" | "fromHighPct" | "trend";
const TREND_RANK: Record<Trend, number> = { Uptrend: 3, Mixed: 2, Downtrend: 1, "n/a": 0 };

export function EtfTable({ rows, longTerm = "returns" }: { rows: EtfRow[]; longTerm?: "returns" | "averages" }) {
  const [key, setKey] = useState<SortKey>("changePct");
  const [desc, setDesc] = useState(true);
  const sorted = useMemo(() => {
    const val = (r: EtfRow): number | string => (key === "name" ? r.name : key === "trend" ? TREND_RANK[r.trend] : (r[key] ?? -Infinity));
    return [...rows].sort((a, b) => {
      const x = val(a);
      const y = val(b);
      const c = typeof x === "string" ? x.localeCompare(String(y)) : (x as number) - (y as number);
      return desc ? -c : c;
    });
  }, [rows, key, desc]);
  const cols: { k: SortKey; label: string }[] =
    longTerm === "averages"
      ? [
          { k: "changePct", label: "Today" },
          { k: "fromHighPct", label: "From high" },
          { k: "trend", label: "Trend" },
        ]
      : [
          { k: "changePct", label: "Today" },
          { k: "ret1m", label: "1M" },
          { k: "ret1y", label: "1Y" },
          { k: "fromHighPct", label: "From high" },
          { k: "trend", label: "Trend" },
        ];
  const head = (k: SortKey, label: string, left = false) => (
    <th key={k} className={`px-2 py-2 font-normal ${left ? "text-left" : "text-right"}`}>
      <button
        type="button"
        onClick={() => (key === k ? setDesc((d) => !d) : (setKey(k), setDesc(k !== "name")))}
        className={`text-[11px] ${key === k ? "text-white" : "text-slate-400"}`}
      >
        {label}
        {key === k ? (desc ? " ▾" : " ▴") : ""}
      </button>
    </th>
  );
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-white/[0.04]">
          <tr>
            {head("name", "Name", true)}
            <th className="px-2 py-2 text-right text-[11px] font-normal text-slate-400">Price</th>
            {cols.map((c) => head(c.k, c.label))}
            <th className="hidden w-24 px-2 py-2 text-[11px] font-normal text-slate-400 md:table-cell">6 months</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.symbol} className="border-t border-white/5">
              <td className="max-w-[12rem] px-2 py-2">
                {r.symbol.startsWith("^") ? (
                  <span className="block truncate text-slate-100">{r.name}</span>
                ) : (
                  <Link href={tickerHref(r.symbol)} className="block">
                    <span className="block truncate text-slate-100 underline-offset-4 hover:underline">{r.name}</span>
                    <span className="text-[10px] text-slate-500">{r.symbol} ›</span>
                  </Link>
                )}
              </td>
              <td className="px-2 py-2 text-right tabular-nums text-slate-200">{price(r.price)}</td>
              {cols.map((c) =>
                c.k === "trend" ? (
                  <td key={c.k} className={`px-2 py-2 text-right text-xs ${r.trend === "Uptrend" ? "text-sea-300" : r.trend === "Downtrend" ? "text-wine-300" : "text-slate-400"}`}>
                    {r.trend === "n/a" ? "–" : r.trend}
                  </td>
                ) : (
                  <td key={c.k} className={`px-2 py-2 text-right tabular-nums ${toneOf(r[c.k] as number | undefined)}`}>
                    {f1(r[c.k] as number | undefined)}
                  </td>
                ),
              )}
              <td className="hidden px-2 py-2 md:table-cell">
                <Sparkline values={r.spark} height={22} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Tiles / Table switch. */
export function ViewToggle({ view, onChange }: { view: "tiles" | "table"; onChange: (v: "tiles" | "table") => void }) {
  return (
    <div className="glass-pill flex rounded-full p-1" role="tablist" aria-label="View">
      {(["tiles", "table"] as const).map((v) => (
        <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => onChange(v)} className={`rounded-full px-3 py-1 text-xs capitalize ${view === v ? "bg-accent-500/60 text-white" : "text-slate-400"}`}>
          {v}
        </button>
      ))}
    </div>
  );
}
