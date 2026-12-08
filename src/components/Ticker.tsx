"use client";

/**
 * Stock / ETF detail building blocks: "Find a ticker" search, links to detail pages, and the
 * detail page's panels (performance, key figures, earnings).
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { TickerDetail } from "@/lib/tickerDetail";

type Entry = { s: string; n: string; k: "stock" | "etf"; g: string; a?: string };
let listCache: Promise<Entry[]> | null = null;
const loadList = () => (listCache ??= fetch("/api/tickers?v=2").then((r) => (r.ok ? r.json() : [])).catch(() => ((listCache = null), [])));

export const tickerHref = (symbol: string) => `/t/${encodeURIComponent(symbol)}`;

/** A ticker symbol that opens its detail page. */
export function TickerLink({ symbol, children, className = "" }: { symbol: string; children?: React.ReactNode; className?: string }) {
  return (
    <Link href={tickerHref(symbol)} onClick={(e) => e.stopPropagation()} className={`underline-offset-4 hover:underline ${className}`}>
      {children ?? symbol}
    </Link>
  );
}

/** Search box: type a symbol or company name, tap a match to open it. */
export function TickerSearch({ autoFocus = false, placeholder = "Find a stock or ETF, e.g. Apple or XLK" }: { autoFocus?: boolean; placeholder?: string }) {
  const router = useRouter();
  const [list, setList] = useState<Entry[]>([]);
  const [q, setQ] = useState("");
  useEffect(() => {
    loadList().then(setList);
  }, []);
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    const scored = list
      .map((e) => {
        const s = e.s.toLowerCase();
        const n = `${e.n} ${e.a ?? ""}`.toLowerCase();
        const score = s === t ? 0 : s.startsWith(t) ? 1 : n.startsWith(t) ? 2 : n.split(/\s+/).some((w) => w.startsWith(t)) ? 3 : n.includes(t) ? 4 : 9;
        return { e, score };
      })
      .filter((x) => x.score < 9)
      .sort((a, b) => a.score - b.score || a.e.s.localeCompare(b.e.s));
    return scored.slice(0, 8).map((x) => x.e);
  }, [q, list]);
  const go = (s: string) => {
    setQ("");
    router.push(tickerHref(s));
  };
  return (
    <div className="relative">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const t = q.trim().toUpperCase();
          if (matches[0]) go(matches[0].s);
          else if (/^[A-Z][A-Z0-9.\-]{0,9}$/.test(t)) go(t);
        }}
      >
        <input
          type="search"
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          aria-label="Find a stock or ETF"
          autoCapitalize="characters"
          autoCorrect="off"
          className="w-full rounded-2xl bg-white/5 px-4 py-3 text-sm text-slate-100 ring-1 ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-accent-400/60"
        />
      </form>
      {matches.length > 0 && (
        <ul className="animate-drop absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl bg-ink-800 shadow-2xl ring-1 ring-white/15">
          {matches.map((m) => (
            <li key={m.s}>
              <button type="button" onClick={() => go(m.s)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left active:bg-white/10 hover:bg-white/5">
                <span className="w-16 shrink-0 font-display text-sm font-medium tracking-wide text-white">{m.s}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-slate-300">
                  {m.n}
                  {m.a && <span className="text-slate-500"> · {m.a}</span>}
                </span>
                <span className="shrink-0 text-[10px] uppercase tracking-wider text-slate-500">{m.k === "etf" ? "ETF" : m.g || "Stock"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const signed = (v: number | null | undefined, d = 1) => (v == null ? "–" : `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(d)}%`);
const tone = (v: number | null | undefined) => (v == null ? "text-slate-500" : v >= 0 ? "text-sea-300" : "text-wine-300");
export const money = (v: number | undefined) => (v == null ? "–" : v.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

/** Returns over time, with the S&P 500 alongside where we have it. */
export function Performance({ d }: { d: TickerDetail }) {
  const s = d.stats!;
  const day = d.live?.changePct ?? s.changePct;
  const cells: { label: string; v: number | null | undefined; spy?: number }[] = [
    { label: "1 day", v: day },
    { label: "1 week", v: s.ret1w },
    { label: "1 month", v: s.ret1m, spy: d.benchmark?.ret1m },
    { label: "3 months", v: s.ret3m },
    { label: "6 months", v: s.ret6m },
    { label: "1 year", v: s.ret1y, spy: d.benchmark?.ret1y },
    { label: "This year", v: s.ytd, spy: d.benchmark?.ytd },
  ];
  const price = d.live?.price ?? s.price;
  const range = s.yearHigh && s.yearLow && s.yearHigh > s.yearLow ? Math.min(100, Math.max(0, ((price - s.yearLow) / (s.yearHigh - s.yearLow)) * 100)) : null;
  return (
    <div>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {cells.map((c) => (
          <div key={c.label} className="rounded-2xl bg-white/[0.03] px-2 py-2.5 text-center ring-1 ring-white/5">
            <p className="text-[10px] text-slate-500">{c.label}</p>
            <p className={`mt-0.5 text-sm font-medium tabular-nums ${tone(c.v)}`}>{signed(c.v)}</p>
            {c.spy != null && <p className="mt-0.5 text-[9px] tabular-nums text-slate-500">S&amp;P {signed(c.spy, 0)}</p>}
          </div>
        ))}
      </div>
      {range != null && (
        <div className="mt-5">
          <p className="mb-2 text-xs text-slate-400">Where the price sits in its 52-week range</p>
          <div className="relative h-2 rounded-full bg-gradient-to-r from-wine-500/60 via-white/15 to-sea-500/60">
            <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-2 ring-ink-800" style={{ left: `${range}%` }} aria-hidden />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-slate-500">
            <span>Low {money(s.yearLow)}</span>
            <span>Now {money(price)}</span>
            <span>High {money(s.yearHigh)}</span>
          </div>
        </div>
      )}
      {(s.avg50 || s.avg200) && (
        <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
          {[
            ["50-day average", s.avg50],
            ["200-day average", s.avg200],
          ].map(([label, v]) =>
            v ? (
              <div key={label as string} className="rounded-2xl bg-white/[0.03] px-3 py-2 ring-1 ring-white/5">
                <p className="text-slate-500">{label}</p>
                <p className="mt-0.5 tabular-nums text-slate-200">
                  {money(v as number)} <span className={tone(price - (v as number))}>({price >= (v as number) ? "price above" : "price below"})</span>
                </p>
              </div>
            ) : null,
          )}
        </div>
      )}
      {s.ret1m == null && <p className="mt-3 text-[11px] text-slate-500">Some periods show “–” until this ticker&apos;s daily price history is saved (the morning load fills it in).</p>}
    </div>
  );
}

export function KeyFigures({ d }: { d: TickerDetail }) {
  if (!d.figures.length)
    return <p className="text-sm text-slate-500">{d.kind === "etf" ? "Funds don't have company figures like P/E; see performance above." : "Key figures aren't saved for this ticker yet (they load weekly)."}</p>;
  return (
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {d.figures.map((f) => (
        <li key={f.label} className="rounded-2xl bg-white/[0.03] p-3 ring-1 ring-white/5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs text-slate-400">{f.label}</span>
            <span className="font-display text-base font-medium tabular-nums text-white">{f.value}</span>
          </div>
          <p className="mt-1 text-xs leading-snug text-slate-400">{f.read}</p>
        </li>
      ))}
    </ul>
  );
}

const quarter = (p: string) => {
  const d = new Date(`${p}T12:00:00Z`);
  return `Q${Math.floor(d.getUTCMonth() / 3) + 1} ${d.getUTCFullYear()}`;
};
const longDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function Earnings({ d }: { d: TickerDetail }) {
  const n = d.nextEarnings;
  return (
    <div>
      <p className="text-sm text-slate-200">
        {n ? (
          <>
            Next results: <span className="font-medium text-white">{longDay(n.date)}</span>
            {n.hour === "bmo" ? " (before the US market opens)" : n.hour === "amc" ? " (after the US market closes)" : ""}
            {n.epsEstimate != null && <span className="text-slate-400"> · expected profit per share ${n.epsEstimate.toFixed(2)}</span>}
          </>
        ) : n === null ? (
          <span className="text-slate-400">No results date announced in the next 3 months.</span>
        ) : (
          <span className="text-slate-500">Results dates aren&apos;t available right now.</span>
        )}
      </p>
      {d.earnings && d.earnings.length > 0 && (
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] text-slate-500">
              <th className="py-1 font-normal">Quarter</th>
              <th className="py-1 text-right font-normal">Profit per share</th>
              <th className="py-1 text-right font-normal">Expected</th>
              <th className="py-1 text-right font-normal">Result</th>
            </tr>
          </thead>
          <tbody>
            {d.earnings.map((q) => {
              const s = q.surprisePct;
              const verdict = s == null ? "–" : s > 2 ? "Beat" : s < -2 ? "Missed" : "In line";
              return (
                <tr key={q.period} className="border-t border-white/5">
                  <td className="py-2 text-slate-300">{quarter(q.period)}</td>
                  <td className="py-2 text-right tabular-nums text-slate-200">{q.actual != null ? `$${q.actual.toFixed(2)}` : "–"}</td>
                  <td className="py-2 text-right tabular-nums text-slate-400">{q.estimate != null ? `$${q.estimate.toFixed(2)}` : "–"}</td>
                  <td className={`py-2 text-right ${verdict === "Beat" ? "text-sea-300" : verdict === "Missed" ? "text-wine-300" : "text-slate-400"}`}>
                    {verdict}
                    {s != null && <span className="ml-1 text-[10px] text-slate-500">({signed(s)})</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="mt-2 text-[10px] text-slate-500">Beat / missed = profit per share more than 2% above / below what analysts expected.</p>
    </div>
  );
}

/** A short "About" box: what the company or fund does, with "Read more" for the full text. */
export function AboutBox({ d }: { d: TickerDetail }) {
  const [more, setMore] = useState(false);
  const a = d.about;
  if (!a) return null;
  const host = a.website ? a.website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/.*$/, "") : null;
  return (
    <div className="mt-3 rounded-2xl bg-white/[0.04] p-3.5 ring-1 ring-white/10">
      <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400">About</p>
      <p className="mt-1 text-[13px] leading-relaxed text-slate-300">{more && a.full ? a.full : a.short}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
        {a.full && (
          <button type="button" onClick={() => setMore((m) => !m)} className="text-accent-300">
            {more ? "Show less" : "Read more"}
          </button>
        )}
        {a.industry && <span>{a.industry}</span>}
        {a.employees && <span>{a.employees.toLocaleString("en-GB")} employees</span>}
        {a.website && host && (
          <a href={a.website} target="_blank" rel="noopener noreferrer" className="text-slate-400 underline-offset-4 hover:underline">
            {host} ↗
          </a>
        )}
        <span className="ml-auto text-[10px]">Source: {a.source}</span>
      </div>
    </div>
  );
}

/** Colour for a 0–100 score: green when strong, red when weak. */
export function scoreTone(v: number | null | undefined): string {
  if (v == null) return "bg-white/5 text-slate-500 ring-white/10";
  if (v >= 70) return "bg-sea-500/40 text-white ring-sea-300/60";
  if (v >= 55) return "bg-sea-500/10 text-sea-300 ring-sea-400/20";
  if (v > 45) return "bg-white/5 text-slate-200 ring-white/15";
  if (v > 30) return "bg-wine-500/15 text-wine-300 ring-wine-400/20";
  return "bg-wine-500/30 text-wine-200 ring-wine-400/40";
}

export function ScoreChip({ v, className = "" }: { v: number | null | undefined; className?: string }) {
  return <span className={`inline-block min-w-[2.5rem] rounded-full px-2 py-0.5 text-center text-xs tabular-nums ring-1 ${scoreTone(v)} ${className}`}>{v ?? "–"}</span>;
}

const FACTOR_INFO = [
  { key: "value", label: "Value", q: "Is it cheap or pricey for what it earns?" },
  { key: "quality", label: "Quality", q: "Is it a profitable business without too much debt?" },
  { key: "growth", label: "Growth", q: "Are sales and profits rising?" },
  { key: "momentum", label: "Momentum", q: "Is the price trending up?" },
] as const;

/** The stock page's long-term scores: overall, four factor bars with a reason each, and risk. */
export function ScoresPanel({ d }: { d: TickerDetail }) {
  const sc = d.scores;
  if (!sc) return <p className="text-sm text-slate-500">Scores appear once this stock&apos;s key figures and prices are saved.</p>;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <div className={`flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-3xl ring-1 ${scoreTone(sc.overall)}`}>
          <span className="font-display text-3xl font-medium leading-none">{sc.overall ?? "–"}</span>
          <span className="mt-1 text-[10px] uppercase tracking-wider opacity-80">Overall</span>
        </div>
        <div className="min-w-0 flex-1 text-sm text-slate-300">
          {sc.overall == null ? (
            <p>Not enough figures saved yet for an overall score.</p>
          ) : (
            <p>
              Better than about <span className="font-medium text-white">{sc.overall}%</span> of S&amp;P 500 companies on these four measures combined.
            </p>
          )}
          {sc.risk && (
            <p className="mt-1 text-xs text-slate-400">
              Risk level: <span className={sc.risk === "High" ? "text-wine-300" : sc.risk === "Low" ? "text-sea-300" : "text-slate-200"}>{sc.risk}</span>
              {sc.reasons.risk && <> · {sc.reasons.risk}</>}
            </p>
          )}
        </div>
      </div>
      <ul className="mt-4 space-y-3">
        {FACTOR_INFO.map((f) => {
          const v = sc[f.key];
          return (
            <li key={f.key}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm text-slate-100">
                  {f.label} <span className="text-[11px] text-slate-500">{f.q}</span>
                </span>
                <ScoreChip v={v} />
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                {v != null && <div className={`h-full rounded-full ${v >= 55 ? "bg-sea-400" : v > 45 ? "bg-slate-300" : "bg-wine-400"}`} style={{ width: `${Math.max(3, v)}%` }} />}
              </div>
              <p className="mt-1 text-xs text-slate-400">{sc.reasons[f.key] ?? (v == null ? "Not enough figures saved yet." : "")}</p>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-[11px] text-slate-500">
        Value and Quality compare it with {sc.peers === "the S&P 500" ? "the whole S&P 500" : `other ${sc.peers} companies`}; Growth and Momentum with the whole S&amp;P 500.{" "}
        <Link href="/scores" className="text-accent-300">
          How scores work
        </Link>
        . A score is a starting point for research, not advice.
      </p>
    </div>
  );
}

type Compact = Record<string, [number | null, number | null, number | null, number | null, number | null, string | null]>;
let scoresCache: Promise<Compact> | null = null;

/** Long-term scores for every stock (fetched once per visit). */
export function useLongScores(): Compact | null {
  const [s, setS] = useState<Compact | null>(null);
  useEffect(() => {
    scoresCache ??= fetch("/api/scores")
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ((scoresCache = null), {}));
    scoresCache.then(setS);
  }, []);
  return s;
}

/** One line: "Long-term scores: Overall 72 · Value 60 · …" with a link to how they work. */
export function LongScoreLine({ symbol }: { symbol: string }) {
  const all = useLongScores();
  const row = all?.[symbol];
  if (!row || row.slice(0, 5).every((v) => v == null)) return null;
  const labels = ["Overall", "Value", "Quality", "Growth", "Momentum"];
  return (
    <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
      <span>Long-term scores:</span>
      {labels.map((l, i) => (
        <span key={l} className="inline-flex items-center gap-1">
          {l} <ScoreChip v={row[i] as number | null} className="min-w-[2rem] px-1.5 py-0 text-[10px]" />
        </span>
      ))}
      <Link href="/scores" className="text-accent-300">
        What are these?
      </Link>
    </p>
  );
}
