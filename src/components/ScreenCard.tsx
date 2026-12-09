"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Star } from "@/components/Star";
import { ScoreChip, tickerHref } from "@/components/Ticker";
import { scoreWord } from "@/lib/longScores";
import type { CardFigure, ScreenRow } from "@/lib/screener";
import { bigMoney } from "@/lib/tickerDetail";

export const signedPct = (v: number | null, d = 1) => {
  if (v == null) return "–";
  const t = Math.abs(v).toFixed(d);
  return Number(t) === 0 ? `${t}%` : `${v > 0 ? "+" : "−"}${t}%`;
};

const FIGURE: Record<
  CardFigure,
  { label: string; fmt: (r: ScreenRow) => string }
> = {
  y1: { label: "1 year", fmt: (r) => signedPct(r.y1, 0) },
  w1: { label: "1 week", fmt: (r) => signedPct(r.w1) },
  fromHigh: {
    label: "From 52-week high",
    fmt: (r) =>
      r.fromHigh == null
        ? "–"
        : r.fromHigh > -0.5
          ? "At high"
          : signedPct(r.fromHigh, 0),
  },
  pe: {
    label: "P/E",
    fmt: (r) => (r.pe == null ? "–" : r.pe <= 0 ? "Loss" : r.pe.toFixed(1)),
  },
  dy: {
    label: "Dividend",
    fmt: (r) =>
      r.dy == null ? "–" : r.dy === 0 ? "None" : `${r.dy.toFixed(1)}%`,
  },
  growth: { label: "Sales growth", fmt: (r) => signedPct(r.growth, 0) },
  margin: {
    label: "Profit margin",
    fmt: (r) => (r.margin == null ? "–" : `${r.margin.toFixed(0)}%`),
  },
  beta: {
    label: "Beta",
    fmt: (r) => (r.beta == null ? "–" : r.beta.toFixed(2)),
  },
  cap: { label: "Size", fmt: (r) => (r.cap ? bigMoney(r.cap) : "–") },
  qv: { label: "Quality / Value", fmt: (r) => `${r.q ?? "–"} / ${r.v ?? "–"}` },
};

/** Price line; its colour follows today's move so it matches the badge underneath. */
export function Spark({ data, up }: { data: number[] | null; up: boolean }) {
  if (!data) return <div className="h-10" />;
  const pts = data
    .map(
      (v, i) =>
        `${((i / (data.length - 1)) * 100).toFixed(1)},${(32 - (v / 100) * 32).toFixed(1)}`,
    )
    .join(" ");
  return (
    <svg
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      className="h-10 w-full"
      aria-hidden="true"
    >
      <polyline
        points={pts}
        fill="none"
        strokeWidth="1.6"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        className={up ? "stroke-sea-400" : "stroke-wine-400"}
      />
    </svg>
  );
}

const face =
  "absolute inset-0 flex flex-col rounded-2xl p-3 [backface-visibility:hidden] bg-gradient-to-br from-white/[0.09] via-white/[0.04] to-accent-700/25 ring-1 ring-inset ring-white/10 shadow-[inset_0_1px_0_rgb(255_255_255/0.14)]";

/**
 * A screener card. Front: symbol, name, price line, price and today's move.
 * Tap it, or swipe left, to flip to the back: overall score, risk and the figure that fits the chosen idea.
 */
export function ScreenCard({
  r,
  figure,
  flipAll,
}: {
  r: ScreenRow;
  figure: CardFigure;
  flipAll: boolean;
}) {
  const [flip, setFlip] = useState(flipAll);
  useEffect(() => setFlip(flipAll), [flipAll]);
  const start = useRef<{ x: number; y: number } | null>(null);
  const up = (r.d1 ?? 0) >= 0;
  const flat = r.d1 == null || Math.abs(r.d1) < 0.05;
  const f = FIGURE[figure];
  const isEtf = r.k === "etf";

  const head = (
    <div className="flex items-start justify-between gap-1">
      <span className="font-display text-base font-semibold leading-tight text-white">
        {r.s}
        {isEtf && (
          <span className="ml-1 align-middle text-[9px] font-normal uppercase tracking-wide text-slate-500">
            ETF
          </span>
        )}
      </span>
      <span className="flex items-center gap-1.5">
        <span
          className="text-[11px] leading-none text-slate-500"
          aria-hidden="true"
        >
          ↻
        </span>
        <Star symbol={r.s} etf={isEtf} />
      </span>
    </div>
  );

  return (
    <li className="h-44 [perspective:900px]">
      <div
        role="button"
        tabIndex={0}
        aria-pressed={flip}
        aria-label={`${r.s}, ${r.n}. ${flip ? "Showing scores" : "Showing price"}: tap to flip`}
        style={{ touchAction: "pan-y" }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setFlip((x) => !x);
          }
        }}
        onPointerDown={(e) => (start.current = { x: e.clientX, y: e.clientY })}
        onPointerCancel={() => (start.current = null)}
        onPointerUp={(e) => {
          const s = start.current;
          start.current = null;
          if (!s) return;
          const dx = e.clientX - s.x;
          if (Math.abs(e.clientY - s.y) > 12 && Math.abs(dx) < 30) return; // was a scroll
          if (dx < -30) setFlip(true);
          else if (dx > 30) setFlip(false);
          else setFlip((x) => !x);
        }}
        className={`relative h-full w-full cursor-pointer select-none rounded-2xl transition-transform duration-500 [transform-style:preserve-3d] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400/60 ${flip ? "[transform:rotateY(180deg)]" : ""}`}
      >
        <div
          className={`${face} ${flip ? "pointer-events-none" : ""}`}
          aria-hidden={flip}
        >
          {head}
          <span className="truncate text-[11px] text-slate-400">{r.n}</span>
          <div className="mt-auto">
            <Spark data={r.spark} up={up} />
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-1">
            <span className="truncate text-sm tabular-nums text-slate-100">
              {r.price.toLocaleString("en-GB", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
            <span
              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${flat ? "bg-white/5 text-slate-300" : up ? "bg-sea-500/15 text-sea-300" : "bg-wine-500/15 text-wine-300"}`}
            >
              {signedPct(r.d1)}
            </span>
          </div>
        </div>

        <div
          className={`${face} [transform:rotateY(180deg)] ${flip ? "" : "pointer-events-none"}`}
          aria-hidden={!flip}
        >
          {head}
          <div className="mt-2 flex items-center gap-2">
            <ScoreChip v={r.o} className="!text-sm" />
            <span className="text-[11px] leading-tight text-slate-300">
              {isEtf
                ? "No score for ETFs"
                : r.o == null
                  ? "Not enough data"
                  : scoreWord(r.o)}
            </span>
          </div>
          <dl className="mt-2 space-y-1 text-[11px]">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">{isEtf ? "Type" : "Risk"}</dt>
              <dd
                className={`truncate ${r.risk === "High" ? "text-wine-300" : r.risk === "Low" ? "text-sea-300" : "text-slate-100"}`}
              >
                {isEtf ? r.g || "ETF" : (r.risk ?? "–")}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="truncate text-slate-400">{f.label}</dt>
              <dd className="shrink-0 tabular-nums text-slate-100">
                {f.fmt(r)}
              </dd>
            </div>
          </dl>
          <Link
            href={tickerHref(r.s)}
            tabIndex={flip ? 0 : -1}
            onPointerUp={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            className="mt-auto text-[11px] text-accent-300"
          >
            Full details →
          </Link>
        </div>
      </div>
    </li>
  );
}
