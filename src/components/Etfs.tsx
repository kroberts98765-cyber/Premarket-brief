"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { NewsHeadline } from "./NewsHeadline";
import type { EtfRow, EtfSection, NewsItem, Trend } from "@/lib/types";
import { Sparkline } from "./Insights";

const trendStyle: Record<Trend, string> = {
  Uptrend: "bg-sea-500/20 text-sea-300 ring-sea-400/30",
  Downtrend: "bg-wine-500/40 text-wine-300 ring-wine-400/30",
  Mixed: "bg-white/5 text-slate-300 ring-white/10",
  "n/a": "bg-white/5 text-slate-400 ring-white/10",
};
const trendDot: Record<Trend, string> = { Uptrend: "bg-sea-400", Downtrend: "bg-wine-400", Mixed: "bg-slate-400", "n/a": "bg-slate-500" };

const pct = (n?: number, d = 1) => (n == null ? "–" : `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(d)}%`);
const tone = (n?: number) => (n == null ? "text-slate-500" : n >= 0 ? "text-sea-300" : "text-wine-300");
const price = (n?: number) =>
  n == null ? "–" : n >= 1000 ? n.toLocaleString("en-GB", { maximumFractionDigits: 0 }) : n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function TrendChip({ trend }: { trend: Trend }) {
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ring-1 ${trendStyle[trend]}`}>{trend === "n/a" ? "No trend data" : trend}</span>;
}

/** Where the price sits between its 52-week low and high (neutral colours: position, not good/bad). */
function RangeBar({ row }: { row: EtfRow }) {
  if (row.rangePct == null) return <span className="text-xs text-slate-500">52-week range n/a</span>;
  return (
    <div className="min-w-0" title={`52-week low ${price(row.yearLow)} · high ${price(row.yearHigh)}`}>
      <div className="relative h-1.5 rounded-full bg-white/10">
        <span
          className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-100 ring-2 ring-ink-800"
          style={{ left: `${row.rangePct}%` }}
          aria-hidden
        />
      </div>
      <div className="mt-1 flex justify-between text-[10px] tabular-nums text-slate-500">
        <span>{price(row.yearLow)}</span>
        <span>{row.fromHighPct != null ? `${pct(row.fromHighPct, 0)} from high` : ""}</span>
        <span>{price(row.yearHigh)}</span>
      </div>
    </div>
  );
}

/** Long-term figures as small labelled cells: indices vs their averages, ETFs their returns. */
function LongTerm({ row }: { row: EtfRow }) {
  const parts: [string, number | undefined][] =
    row.vs200 != null || row.vs50 != null
      ? [
          ["vs 50-day", row.vs50],
          ["vs 200-day", row.vs200],
        ]
      : [
          ["3M", row.ret3m],
          ["6M", row.ret6m],
          ["1Y", row.ret1y],
          ["YTD", row.ytd],
        ];
  return (
    <div className={`grid gap-1.5 ${parts.length === 2 ? "grid-cols-2" : "grid-cols-4"}`}>
      {parts.map(([label, v]) => (
        <div key={label} className="text-center">
          <p className="text-[9px] uppercase tracking-wider text-slate-500">{label}</p>
          <p className={`text-xs tabular-nums ${tone(v)}`}>{pct(v)}</p>
        </div>
      ))}
    </div>
  );
}

const UK = "Europe/London";
function when(iso: string): string {
  const d = new Date(iso);
  const day = (x: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: UK }).format(x);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: UK, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  if (day(d) === day(new Date())) return `${time} UK`;
  return `${new Intl.DateTimeFormat("en-GB", { timeZone: UK, weekday: "short", day: "numeric", month: "short" }).format(d)}, ${time}`;
}

/** Headlines for one tile, fetched the first time it's opened (then kept while the page is open). */
export function TileNews({ symbol, bare = false }: { symbol: string; bare?: boolean }) {
  const [state, setState] = useState<{ status: "loading" | "done" | "error"; items: NewsItem[] }>({ status: "loading", items: [] });
  useEffect(() => {
    let alive = true;
    fetch(`/api/etf-news?symbol=${encodeURIComponent(symbol)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { items: NewsItem[]; ok: boolean }) => alive && setState({ status: d.ok ? "done" : "error", items: d.items ?? [] }))
      .catch(() => alive && setState({ status: "error", items: [] }));
    return () => {
      alive = false;
    };
  }, [symbol]);
  return (
    <div className={bare ? "" : "border-t border-white/10 pt-3"}>
      <h4 className={`mb-2 font-medium uppercase tracking-[0.18em] text-slate-400 ${bare ? "text-[11px]" : "text-[10px]"}`}>Recent news</h4>
      {state.status === "loading" && <p className="text-xs text-slate-500">Loading headlines…</p>}
      {state.status === "error" && <p className="text-xs text-slate-500">News isn&apos;t available right now. Try again in a minute.</p>}
      {state.status === "done" && state.items.length === 0 && <p className="text-xs text-slate-500">No recent news in the last 7 days.</p>}
      {state.items.length > 0 && (
        <ul className="space-y-2">
          {state.items.map((n) => (
            <li key={`${n.datetime}-${n.headline}`} className="border-t border-white/5 py-2.5 first:border-0 first:pt-0">
              <NewsHeadline
                item={n}
                compact
                meta={
                  <>
                    <span>{n.source}</span>
                    <span aria-hidden>·</span>
                    <span>{when(n.datetime)}</span>
                    {n.tags.map((t) => (
                      <span key={t} className="rounded-full bg-white/5 px-1.5 py-px text-slate-300 ring-1 ring-white/10">
                        {t}
                      </span>
                    ))}
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** One square tile per index / ETF. Tapping selects it; its summary and news show below the row. */
function Tile({ row, open, onToggle, grid = false }: { row: EtfRow; open: boolean; onToggle: () => void; grid?: boolean }) {
  return (
    <li
      className={`flex cursor-pointer flex-col gap-3 rounded-2xl bg-white/[0.03] p-3.5 ring-1 transition-colors active:bg-white/[0.06] ${grid ? "" : "w-[85%] shrink-0 snap-start sm:w-[calc((100%-0.625rem)/2)] lg:w-[calc((100%-1.25rem)/3)]"} ${open ? "ring-accent-400/70" : "ring-transparent"} ${row.available ? "" : "opacity-60"}`}
      role="button"
      tabIndex={0}
      aria-expanded={open}
      aria-label={`${row.name}: ${row.view}. Tap for news.`}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggle();
        }
      }}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-slate-100">{row.name}</p>
          <p className="truncate text-[10px] text-slate-500">
            {!row.symbol.startsWith("^") && row.name !== row.symbol && <span className="font-display font-medium tracking-wide text-slate-400">{row.symbol} · </span>}
            {row.source}
          </p>
        </div>
        {row.available && <TrendChip trend={row.trend} />}
        <span className={`mt-0.5 shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </span>
      </div>
      {row.available ? (
        <div className="flex flex-col gap-3">
          <p className="flex items-baseline gap-2 tabular-nums">
            <span className="text-lg leading-none text-slate-50">{price(row.price)}</span>
            <span className={`text-xs ${tone(row.changePct)}`}>{pct(row.changePct, 2)} today</span>
          </p>
          {row.spark && (
            <div title={row.sparkNote ?? "Last 6 months"}>
              <Sparkline values={row.spark} height={34} />
              <p className="mt-0.5 text-[9px] text-slate-500">{row.sparkNote ? `6 months · ${row.sparkNote}` : "6 months"}</p>
            </div>
          )}
          <RangeBar row={row} />
          <LongTerm row={row} />
        </div>
      ) : (
        <p className="text-xs text-slate-500">{row.view}</p>
      )}
    </li>
  );
}

/**
 * One group of tiles with an open-tile panel underneath: a swipeable row, or (grid) every tile on screen at once.
 */
/** The opened tile's news. */
function OpenPanel({ row, onClose, className = "" }: { row: EtfRow; onClose: () => void; className?: string }) {
  return (
    <div className={`animate-drop rounded-2xl bg-white/[0.03] p-3.5 ring-1 ring-accent-400/50 ${className}`}>
      <div className="mb-2 flex items-start gap-2">
        <p className="min-w-0 flex-1 text-sm text-slate-100">
          {row.name}
          {row.available && <span className="text-slate-400"> · {row.view}</span>}
        </p>
        <button type="button" onClick={onClose} className="shrink-0 text-xs text-accent-300">
          Close
        </button>
      </div>
      <TileNews key={row.symbol} symbol={row.symbol} />
      {!row.symbol.startsWith("^") && (
        <Link href={`/t/${encodeURIComponent(row.symbol)}`} className="mt-3 inline-flex items-center gap-1 rounded-full bg-white/5 px-3 py-1.5 text-xs text-accent-300 ring-1 ring-white/10">
          Full details for {row.symbol} <span aria-hidden>→</span>
        </Link>
      )}
    </div>
  );
}

export function Carousel({ title, rows, grid = false }: { title: string; rows: EtfRow[]; grid?: boolean }) {
  const track = useRef<HTMLUListElement>(null);
  const [openSym, setOpenSym] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () => {
      const n = Math.max(1, Math.round(el.scrollWidth / el.clientWidth));
      setPages(n);
      const max = el.scrollWidth - el.clientWidth;
      setPage(max <= 0 ? 0 : Math.round((el.scrollLeft / max) * (n - 1)));
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [rows.length]);

  const go = (dir: number) => track.current?.scrollBy({ left: dir * track.current.clientWidth, behavior: "smooth" });
  const openRow = rows.find((r) => r.symbol === openSym);

  return (
    <div className="mb-6 last:mb-0">
      <div className="mb-2 flex items-center gap-3">
        <h3 className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">{title}</h3>
        <span className="text-[10px] text-slate-500">{rows.length}</span>
        {!grid && pages > 1 && (
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-[10px] text-slate-500 sm:inline">Swipe for more</span>
            <button type="button" onClick={() => go(-1)} disabled={page === 0} aria-label={`Previous ${title}`} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/5 text-slate-300 ring-1 ring-white/10 disabled:opacity-30">
              ‹
            </button>
            <button type="button" onClick={() => go(1)} disabled={page >= pages - 1} aria-label={`Next ${title}`} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/5 text-slate-300 ring-1 ring-white/10 disabled:opacity-30">
              ›
            </button>
          </div>
        )}
      </div>
      <ul
        ref={track}
        className={grid ? "grid grid-flow-row-dense grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3" : "no-scrollbar -mx-1 flex snap-x snap-mandatory gap-2.5 overflow-x-auto scroll-px-1 px-1 py-1"}
      >
        {rows.map((r) => (
          <Fragment key={r.symbol}>
            <Tile row={r} grid={grid} open={openSym === r.symbol} onToggle={() => setOpenSym((s) => (s === r.symbol ? null : r.symbol))} />
            {/* Grid: the news drops down right under the tapped tile's row (the other tiles close up around it). */}
            {grid && openSym === r.symbol && (
              <li className="col-span-full list-none">
                <OpenPanel row={r} onClose={() => setOpenSym(null)} />
              </li>
            )}
          </Fragment>
        ))}
      </ul>
      {!grid && pages > 1 && (
        <div className="mt-2 flex justify-center gap-1.5" aria-hidden>
          {Array.from({ length: pages }, (_, i) => (
            <span key={i} className={`h-1.5 rounded-full transition-all ${i === page ? "w-4 bg-accent-300" : "w-1.5 bg-white/20"}`} />
          ))}
        </div>
      )}
      {!grid && openRow && <OpenPanel row={openRow} onClose={() => setOpenSym(null)} className="mt-3" />}
    </div>
  );
}

/** Bullet notes written from the ETF/index data (e.g. "S&P 500 is 4% above its 200-day average"). */
export function EtfNotes({ notes }: { notes: string[] }) {
  if (!notes.length) return null;
  return (
    <ul className="space-y-1.5">
      {notes.map((n) => (
        <li key={n} className="flex gap-2 text-sm leading-snug text-slate-300">
          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-500" />
          <span>{n}</span>
        </li>
      ))}
    </ul>
  );
}

export function EtfDetail({ section, editor }: { section: EtfSection; editor: React.ReactNode }) {
  return (
    <div>
      <p className="mb-3 text-xs text-slate-500">Long-term view of indices and ETFs, for research. Not recommendations.</p>
      {section.notes.length > 0 && (
        <ul className="mb-4 space-y-1.5">
          {section.notes.map((n) => (
            <li key={n} className="flex gap-2 text-sm leading-snug text-slate-300">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-500" />
              <span>{n}</span>
            </li>
          ))}
        </ul>
      )}
      {section.groups.map((g) => (
        <Carousel key={g.id} title={g.title} rows={g.rows} />
      ))}
      {editor}
      <p className="mt-3 text-[10px] leading-relaxed text-slate-500">
        Trend: indices compare the price with its 50- and 200-day averages (above both = uptrend, below both = downtrend). ETFs use 6- and 12-month
        returns (both up = uptrend, both down = downtrend). The bar shows where the price sits between its 52-week low and high. Swipe a row for more; tap a tile for its summary and recent news.
      </p>
    </div>
  );
}

const PREVIEW = ["^GSPC", "^FTSE", "^GDAXI", "^N225"];

export function EtfPreview({ section }: { section: EtfSection | null }) {
  if (!section) return <p className="text-xs text-slate-500">Loading ETFs & indices…</p>;
  const rows = section.groups.flatMap((g) => g.rows);
  const counts = (["Uptrend", "Mixed", "Downtrend"] as Trend[]).map((t) => [t, rows.filter((r) => r.available && r.trend === t).length] as const);
  const picks = PREVIEW.map((s) => rows.find((r) => r.symbol === s && r.available)).filter((r): r is EtfRow => !!r);
  const show = picks.length ? picks : rows.filter((r) => r.available).slice(0, 4);
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {show.map((r) => (
          <div key={r.symbol} className="min-w-0 border-l border-white/10 pl-3">
            <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-500">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${trendDot[r.trend]}`} />
              <span className="truncate">{r.name.replace(/\s*\(.*\)/, "")}</span>
            </p>
            <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 tabular-nums leading-tight">
              <span className="text-sm text-slate-100">{price(r.price)}</span>
              <span className={`text-xs ${tone(r.changePct)}`}>{pct(r.changePct)}</span>
            </p>
          </div>
        ))}
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
        {counts.map(([t, n]) => (
          <span key={t} className="flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 rounded-full ${trendDot[t]}`} />
            {n} {t.toLowerCase()}
          </span>
        ))}
        <span className="text-slate-500">· tap for long-term view of every index & ETF</span>
      </p>
    </div>
  );
}
