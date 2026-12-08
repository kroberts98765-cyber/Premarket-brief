"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ScoreChip, tickerHref } from "@/components/Ticker";
import { Panel } from "@/components/TopDown";
import { applyScreen, IDEAS, sortScreen, type ScreenFilter, type ScreenRow, type SortKey } from "@/lib/screener";
import type { ScreenerData } from "@/lib/screenerBuild";
import { bigMoney } from "@/lib/tickerDetail";

const STATE_KEY = "pmb:screener:v1";
const PAGE = 50;

type Col = { key: SortKey; label: string; fmt: (r: ScreenRow) => React.ReactNode; tone?: (r: ScreenRow) => number | null };
const signed = (v: number | null, d = 1) => {
  if (v == null) return "–";
  const t = Math.abs(v).toFixed(d);
  return Number(t) === 0 ? `${t}%` : `${v > 0 ? "+" : "−"}${t}%`;
};
const plainPct = (v: number | null, d = 1) => (v == null ? "–" : `${v.toFixed(d)}%`);
const trendText = { up: "Uptrend", down: "Downtrend", mixed: "Mixed" } as const;

const PERFORMANCE: Col[] = [
  { key: "price", label: "Price", fmt: (r) => r.price.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
  { key: "d1", label: "1D", fmt: (r) => signed(r.d1), tone: (r) => r.d1 },
  { key: "w1", label: "1W", fmt: (r) => signed(r.w1), tone: (r) => r.w1 },
  { key: "m1", label: "1M", fmt: (r) => signed(r.m1), tone: (r) => r.m1 },
  { key: "m3", label: "3M", fmt: (r) => signed(r.m3), tone: (r) => r.m3 },
  { key: "y1", label: "1Y", fmt: (r) => signed(r.y1, 0), tone: (r) => r.y1 },
  { key: "fromHigh", label: "From high", fmt: (r) => (r.fromHigh == null ? "–" : r.fromHigh > -0.5 ? "At high" : signed(r.fromHigh, 0)) },
];
const FIGURES: Col[] = [
  { key: "cap", label: "Size", fmt: (r) => (r.cap ? bigMoney(r.cap) : "–") },
  { key: "pe", label: "P/E", fmt: (r) => (r.pe == null ? "–" : r.pe <= 0 ? "Loss" : r.pe.toFixed(1)) },
  { key: "dy", label: "Dividend", fmt: (r) => (r.dy == null ? "–" : r.dy === 0 ? "None" : plainPct(r.dy)) },
  { key: "growth", label: "Sales growth", fmt: (r) => signed(r.growth, 0), tone: (r) => r.growth },
  { key: "margin", label: "Margin", fmt: (r) => plainPct(r.margin, 0) },
  { key: "beta", label: "Beta", fmt: (r) => (r.beta == null ? "–" : r.beta.toFixed(2)) },
];

const SCORES: Col[] = [
  { key: "o", label: "Overall", fmt: (r) => <ScoreChip v={r.o} /> },
  { key: "v", label: "Value", fmt: (r) => <ScoreChip v={r.v} /> },
  { key: "q", label: "Quality", fmt: (r) => <ScoreChip v={r.q} /> },
  { key: "gr", label: "Growth", fmt: (r) => <ScoreChip v={r.gr} /> },
  { key: "mo", label: "Momentum", fmt: (r) => <ScoreChip v={r.mo} /> },
];

interface UiState extends ScreenFilter {
  view: "performance" | "figures" | "scores";
  sort: SortKey;
  dir: "asc" | "desc";
}
const START: UiState = { kind: "all", group: "", text: "", ideas: [], view: "performance", sort: "cap", dir: "desc" };

/** Screener: filter all tracked stocks and ETFs with plain-English "ideas", then sort. Tap a row for its page. */
export default function ScreenerPage() {
  const [data, setData] = useState<ScreenerData | null>(null);
  const [ui, setUi] = useState<UiState>(START);
  const [shown, setShown] = useState(PAGE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STATE_KEY);
      if (saved) setUi({ ...START, ...JSON.parse(saved) });
    } catch {}
    setReady(true);
    fetch("/api/screener", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setData)
      .catch(() => setData({ ok: false, problem: "couldn't load: check your connection and pull down to try again", rows: [] }));
  }, []);
  useEffect(() => {
    if (ready) sessionStorage.setItem(STATE_KEY, JSON.stringify(ui));
  }, [ui, ready]);
  const set = (p: Partial<UiState>) => {
    setUi((u) => ({ ...u, ...p }));
    setShown(PAGE);
  };

  const groups = useMemo(() => {
    const rows = (data?.rows ?? []).filter((r) => ui.kind === "all" || r.k === ui.kind);
    return [...new Set(rows.map((r) => r.g).filter(Boolean))].sort();
  }, [data, ui.kind]);
  const result = useMemo(() => sortScreen(applyScreen(data?.rows ?? [], ui), ui.sort, ui.dir), [data, ui]);
  const cols = ui.view === "performance" ? PERFORMANCE : ui.view === "scores" ? SCORES : FIGURES;
  const sortBy = (key: SortKey) => set(ui.sort === key ? { dir: ui.dir === "desc" ? "asc" : "desc" } : { sort: key, dir: key === "s" ? "asc" : "desc" });
  const toggleIdea = (id: string) => set({ ideas: ui.ideas.includes(id) ? ui.ideas.filter((x) => x !== id) : [...ui.ideas, id] });
  const chosen = IDEAS.filter((i) => ui.ideas.includes(i.id));
  const active = ui.ideas.length || ui.group || ui.text || ui.kind !== "all";

  const seg = (on: boolean) => `rounded-full px-3 py-1 text-xs transition ${on ? "bg-accent-500/60 text-white" : "text-slate-400"}`;

  return (
    <>
      <div className="px-1 pt-1">
        <h2 className="font-display text-2xl font-medium tracking-tight text-white">Screener</h2>
        <p className="mt-0.5 text-sm text-slate-400">
          Narrow all {data?.rows.length || "the"} tracked stocks and ETFs down to the ones that fit an idea, then sort. Tap any row for its full page.
        </p>
      </div>

      <Panel>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={ui.text}
            onChange={(e) => set({ text: e.target.value })}
            placeholder="Symbol or name"
            aria-label="Filter by symbol or name"
            className="min-w-0 flex-1 basis-40 rounded-2xl bg-white/5 px-4 py-2.5 text-sm text-slate-100 ring-1 ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-accent-400/60"
          />
          <div className="glass-pill flex rounded-full p-1" role="group" aria-label="Type">
            {(["all", "stock", "etf"] as const).map((k) => (
              <button key={k} type="button" onClick={() => set({ kind: k, group: "" })} aria-pressed={ui.kind === k} className={seg(ui.kind === k)}>
                {k === "all" ? "All" : k === "stock" ? "Stocks" : "ETFs"}
              </button>
            ))}
          </div>
          <select
            value={ui.group}
            onChange={(e) => set({ group: e.target.value })}
            aria-label={ui.kind === "etf" ? "Asset class" : "Sector"}
            className="rounded-2xl bg-white/5 px-3 py-2.5 text-sm text-slate-100 ring-1 ring-white/10 focus:outline-none"
          >
            <option value="">{ui.kind === "etf" ? "All asset classes" : "All sectors"}</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        <p className="mb-2 mt-4 text-[11px] uppercase tracking-[0.18em] text-slate-400">Ideas (tap to combine)</p>
        <div className="flex flex-wrap gap-2">
          {IDEAS.map((i) => {
            const on = ui.ideas.includes(i.id);
            return (
              <button
                key={i.id}
                type="button"
                title={i.hint}
                aria-pressed={on}
                onClick={() => toggleIdea(i.id)}
                className={`rounded-full px-3 py-1.5 text-xs ring-1 transition ${on ? "bg-accent-500/60 text-white ring-accent-300/40" : "bg-white/5 text-slate-300 ring-white/10"}`}
              >
                {on ? "✓ " : ""}
                {i.label}
              </button>
            );
          })}
        </div>
        {chosen.length > 0 && (
          <ul className="mt-3 space-y-0.5 text-xs text-slate-400">
            {chosen.map((i) => (
              <li key={i.id}>
                <span className="text-slate-200">{i.label}:</span> {i.hint}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <p className="text-sm text-slate-200">
            {!data ? (
              "Loading…"
            ) : (
              <>
                <span className="font-semibold text-white">{result.length}</span> of {data.rows.length} match
              </>
            )}
          </p>
          {active ? (
            <button type="button" onClick={() => set({ kind: "all", group: "", text: "", ideas: [] })} className="text-xs text-accent-300">
              Clear filters
            </button>
          ) : null}
          <div className="glass-pill ml-auto flex rounded-full p-1" role="group" aria-label="Columns">
            <button type="button" onClick={() => setUi((u) => ({ ...u, view: "performance" }))} aria-pressed={ui.view === "performance"} className={seg(ui.view === "performance")}>
              Performance
            </button>
            <button type="button" onClick={() => setUi((u) => ({ ...u, view: "figures" }))} aria-pressed={ui.view === "figures"} className={seg(ui.view === "figures")}>
              Company figures
            </button>
            <button type="button" onClick={() => setUi((u) => ({ ...u, view: "scores", sort: u.view === "scores" ? u.sort : "o", dir: "desc" }))} aria-pressed={ui.view === "scores"} className={seg(ui.view === "scores")}>
              Scores
            </button>
          </div>
        </div>

        {data && !data.ok ? (
          <p className="text-sm text-slate-500">The screener needs the saved market data: {data.problem}.</p>
        ) : !data ? (
          <div className="h-60 animate-pulse rounded-2xl bg-white/[0.04]" />
        ) : result.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">Nothing matches all of those. Try removing an idea.</p>
        ) : (
          <>
            <div className="-mx-4 overflow-x-auto sm:-mx-5">
              <table className="w-full min-w-[40rem] text-sm">
                <thead>
                  <tr className="text-[11px] text-slate-500">
                    <th className="sticky left-0 z-10 w-44 bg-ink-800 px-4 py-2 text-left font-normal sm:static sm:bg-transparent sm:px-5">
                      <button type="button" onClick={() => sortBy("s")} className={ui.sort === "s" ? "text-slate-100" : ""}>
                        Name {ui.sort === "s" ? (ui.dir === "asc" ? "▲" : "▼") : ""}
                      </button>
                    </th>
                    {cols.map((c) => (
                      <th key={c.key} className="px-2 py-2 text-right font-normal">
                        <button type="button" onClick={() => sortBy(c.key)} className={`whitespace-nowrap ${ui.sort === c.key ? "text-slate-100" : ""}`}>
                          {c.label} {ui.sort === c.key ? (ui.dir === "desc" ? "▼" : "▲") : ""}
                        </button>
                      </th>
                    ))}
                    {ui.view === "performance" && <th className="px-4 py-2 text-right font-normal sm:px-5">Trend</th>}
                    {ui.view === "scores" && <th className="px-4 py-2 text-right font-normal sm:px-5">Risk</th>}
                  </tr>
                </thead>
                <tbody>
                  {result.slice(0, shown).map((r) => (
                    <tr key={r.s} className="border-t border-white/5 hover:bg-white/[0.03]">
                      <td className="sticky left-0 z-10 w-44 max-w-[11rem] bg-ink-800 px-4 py-2 sm:static sm:max-w-[14rem] sm:bg-transparent sm:px-5">
                        <Link href={tickerHref(r.s)} className="block">
                          <span className="font-display text-sm font-medium tracking-wide text-white">{r.s}</span>
                          <span className="ml-1.5 text-[10px] uppercase text-slate-500">{r.k === "etf" ? "ETF" : ""}</span>
                          <span className="block truncate text-[11px] text-slate-400">{r.n}</span>
                        </Link>
                      </td>
                      {cols.map((c) => {
                        const t = c.tone?.(r);
                        return (
                          <td key={c.key} className={`whitespace-nowrap px-2 py-2 text-right tabular-nums ${t == null ? "text-slate-200" : t >= 0 ? "text-sea-300" : "text-wine-300"}`}>
                            {c.fmt(r)}
                          </td>
                        );
                      })}
                      {ui.view === "scores" && (
                        <td className={`whitespace-nowrap px-4 py-2 text-right text-xs sm:px-5 ${r.risk === "High" ? "text-wine-300" : r.risk === "Low" ? "text-sea-300" : "text-slate-400"}`}>{r.risk ?? "–"}</td>
                      )}
                      {ui.view === "performance" && (
                        <td className="whitespace-nowrap px-4 py-2 text-right text-xs sm:px-5">
                          <span className={r.trend === "up" ? "text-sea-300" : r.trend === "down" ? "text-wine-300" : "text-slate-400"}>{r.trend ? trendText[r.trend] : "–"}</span>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {result.length > shown && (
              <div className="mt-3 text-center">
                <button type="button" onClick={() => setShown((x) => x + PAGE)} className="rounded-full bg-white/5 px-4 py-2 text-xs text-slate-200 ring-1 ring-white/10">
                  Show {Math.min(PAGE, result.length - shown)} more ({result.length - shown} left)
                </button>
              </div>
            )}
            <p className="mt-3 text-[10px] text-slate-500">
              Prices{data.asOf ? ` as of ${new Date(`${data.asOf}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}` : ""} from the saved data
              {data.sample ? " (sample data)" : ""}; company figures from Finnhub, refreshed weekly. “–” = not available yet (ETFs have no scores).{" "}
              <Link href="/scores" className="text-accent-300">
                How scores work
              </Link>
              . A screen is a starting point for research, not advice.
            </p>
          </>
        )}
      </Panel>
    </>
  );
}
