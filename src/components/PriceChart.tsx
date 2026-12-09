"use client";

/**
 * Big chart card: one index's daily closes over 1W / 1M / 3M / 1Y, with a crosshair and tooltip
 * when you touch or hover. Line uses the theme accent; up/down change stays green/red.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { PricePoint } from "@/lib/sources/history";
import { glass } from "@/lib/theme";

const RANGES = { "1W": 7, "1M": 31, "3M": 92, "1Y": 366 } as const;
type Range = keyof typeof RANGES;

interface ChartData {
  name: string;
  points: PricePoint[];
  source: string;
  standIn?: string;
  sample?: boolean;
}

const W = 1000;
const H = 300;
const VOL_H = 54;
const fmt = (n: number) => n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (d: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
const monthLabel = (d: string) => new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));

export default function PriceChart({ symbol = "^GSPC", label, defaultRange = "3M" }: { symbol?: string; label?: string; defaultRange?: Range }) {
  const [data, setData] = useState<ChartData | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [range, setRange] = useState<Range>(defaultRange);
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/chart?symbol=${encodeURIComponent(symbol)}`, { cache: "no-store" })
      .then(async (r) => (r.ok ? r.json() : Promise.reject((await r.json().catch(() => ({}))).error)))
      .then((d: ChartData) => alive && setData(d))
      .catch((e) => alive && setProblem(typeof e === "string" ? e : "Price history isn't available right now"));
    return () => {
      alive = false;
    };
  }, [symbol]);

  const view = useMemo(() => {
    if (!data) return null;
    const last = data.points.at(-1)!;
    const cutoff = new Date(new Date(`${last.date}T12:00:00Z`).getTime() - RANGES[range] * 86400_000).toISOString().slice(0, 10);
    const pts = data.points.filter((p) => p.date >= cutoff);
    const closes = pts.map((p) => p.close);
    const lo = Math.min(...closes);
    const hi = Math.max(...closes);
    const pad = (hi - lo) * 0.08 || hi * 0.01;
    const yMin = lo - pad;
    const yMax = hi + pad;
    const maxVol = Math.max(1, ...pts.map((p) => p.volume ?? 0));
    const x = (i: number) => (pts.length === 1 ? W / 2 : (i / (pts.length - 1)) * W);
    const y = (v: number) => (H - VOL_H - 8) - ((v - yMin) / (yMax - yMin)) * (H - VOL_H - 16);
    const line = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.close).toFixed(1)}`).join("");
    const area = `${line}L${W},${H - VOL_H - 8}L0,${H - VOL_H - 8}Z`;
    const first = pts[0].close;
    const change = ((last.close - first) / first) * 100;
    const ticks = [yMax - pad, (yMax + yMin) / 2, yMin + pad];
    // Month labels: first point of each month (thinned to ~6)
    const months: { i: number; label: string }[] = [];
    pts.forEach((p, i) => {
      if (i === 0 || p.date.slice(0, 7) !== pts[i - 1].date.slice(0, 7)) months.push({ i, label: range === "1W" || range === "1M" ? day(p.date) : monthLabel(p.date) });
    });
    const step = Math.ceil(months.length / 6);
    const xLabels = range === "1W" ? pts.map((p, i) => ({ i, label: day(p.date) })) : months.filter((_, k) => k % step === 0);
    return { pts, x, y, line, area, change, ticks, maxVol, xLabels, last };
  }, [data, range]);

  const onMove = (clientX: number) => {
    if (!view || !box.current) return;
    const r = box.current.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    setHover(Math.round(frac * (view.pts.length - 1)));
  };

  const shown = view && hover != null ? view.pts[hover] : view?.last;

  return (
    <section className={`flex h-full flex-col overflow-hidden rounded-3xl p-4 sm:p-5 ${glass}`} aria-label={`${data?.name ?? label ?? symbol} chart`}>
      <div className="pointer-events-none absolute left-[40%] top-[45%] h-56 w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-500/45 blur-3xl" aria-hidden />
      <div className="relative flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-400">
            {data?.name ?? label ?? (symbol === "^GSPC" ? "S&P 500" : symbol)}
            {data?.standIn && <span className="text-slate-500"> (via {data.standIn})</span>}
          </p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2 tabular-nums">
            <span className="font-display text-3xl font-medium tracking-tight text-white">{shown ? fmt(shown.close) : "–"}</span>
            {view && hover == null && (
              <span className={`rounded-full px-2 py-0.5 text-xs ring-1 ${view.change >= 0 ? "bg-sea-500/15 text-sea-300 ring-sea-400/30" : "bg-wine-500/25 text-wine-300 ring-wine-400/30"}`}>
                {view.change >= 0 ? "▲" : "▼"} {Math.abs(view.change).toFixed(1)}% over {range}
              </span>
            )}
            {shown && hover != null && <span className="text-xs text-slate-400">{day(shown.date)}</span>}
          </p>
        </div>
        <div className="glass-pill flex rounded-full p-1" role="tablist" aria-label="Time range">
          {(Object.keys(RANGES) as Range[]).map((r) => (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={range === r}
              onClick={() => {
                setRange(r);
                setHover(null);
              }}
              className={`rounded-full px-3 py-1 text-xs transition ${range === r ? "bg-accent-500/70 text-white shadow-[0_0_14px_-3px_rgb(var(--accent-400)/0.8)]" : "text-slate-400"}`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="relative mt-4 min-h-[14rem] flex-1">
        {!view && !problem && <div className="h-full animate-pulse rounded-2xl bg-white/[0.04]" />}
        {problem && <p className="pt-10 text-center text-sm text-slate-500">{problem}</p>}
        {view && (
          <div className="flex h-full gap-2">
            <div
              ref={box}
              className="relative h-full min-h-[13rem] flex-1 touch-pan-y"
              onPointerMove={(e) => onMove(e.clientX)}
              onPointerDown={(e) => onMove(e.clientX)}
              onPointerLeave={() => setHover(null)}
            >
              <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" role="img" aria-label={`${data?.name} daily closes, ${range}`}>
                <defs>
                  <linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" style={{ stopColor: "rgb(var(--accent-400))", stopOpacity: 0.35 }} />
                    <stop offset="1" style={{ stopColor: "rgb(var(--accent-400))", stopOpacity: 0 }} />
                  </linearGradient>
                </defs>
                {view.ticks.map((t) => (
                  <line key={t} x1="0" x2={W} y1={view.y(t)} y2={view.y(t)} stroke="rgb(255 255 255 / 0.06)" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
                ))}
                {view.pts.map((p, i) =>
                  p.volume ? (
                    <rect
                      key={p.date}
                      x={view.x(i) - Math.max(1, W / view.pts.length / 2.6)}
                      width={Math.max(2, W / view.pts.length / 1.3)}
                      y={H - (p.volume / view.maxVol) * VOL_H}
                      height={(p.volume / view.maxVol) * VOL_H}
                      rx="1.5"
                      fill="rgb(255 255 255 / 0.09)"
                    />
                  ) : null,
                )}
                <path d={view.area} fill="url(#chart-fill)" />
                <path d={view.line} fill="none" style={{ stroke: "rgb(var(--accent-300))" }} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
                {hover != null && (
                  <line x1={view.x(hover)} x2={view.x(hover)} y1="0" y2={H} stroke="rgb(255 255 255 / 0.35)" vectorEffect="non-scaling-stroke" />
                )}
              </svg>
              {hover != null && (
                <span
                  className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-2 ring-accent-400"
                  style={{ left: `${(view.x(hover) / W) * 100}%`, top: `${(view.y(view.pts[hover].close) / H) * 100}%` }}
                />
              )}
              <div className="pointer-events-none absolute inset-x-0 -bottom-5 h-4 text-[10px] text-slate-500">
                {view.xLabels.map((l) => (
                  <span key={l.i} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${(view.x(l.i) / W) * 100}%` }}>
                    {l.label}
                  </span>
                ))}
              </div>
            </div>
            <div className="relative w-14 shrink-0 text-right text-[10px] tabular-nums text-slate-500">
              {view.ticks.map((t) => (
                <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${(view.y(t) / H) * 100}%` }}>
                  {Math.round(t).toLocaleString("en-GB")}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
      <p className="relative mt-7 text-[10px] text-slate-500">{data ? `${data.source}${data.sample ? " (not real prices)" : ""} · touch the chart to see a day` : " "}</p>
    </section>
  );
}
