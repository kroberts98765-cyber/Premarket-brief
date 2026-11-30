import type { EtfRow, EtfSection, Trend } from "@/lib/types";

const trendStyle: Record<Trend, string> = {
  Uptrend: "bg-sea-500/20 text-sea-300 ring-sea-400/30",
  Downtrend: "bg-wine-500/40 text-wine-300 ring-wine-400/30",
  Mixed: "bg-copper-500/15 text-copper-300 ring-copper-400/30",
  "n/a": "bg-white/5 text-slate-400 ring-white/10",
};
const trendDot: Record<Trend, string> = { Uptrend: "bg-sea-400", Downtrend: "bg-wine-400", Mixed: "bg-copper-400", "n/a": "bg-slate-500" };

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
        <div key={label} className="rounded-lg bg-white/[0.04] px-2 py-1.5 text-center">
          <p className="text-[9px] uppercase tracking-wider text-slate-500">{label}</p>
          <p className={`text-xs tabular-nums ${tone(v)}`}>{pct(v)}</p>
        </div>
      ))}
    </div>
  );
}

/** One compact tile per index / ETF. The one-line view is kept as the tile's pop-up label. */
function Tile({ row }: { row: EtfRow }) {
  return (
    <li
      className={`flex flex-col gap-3 rounded-2xl bg-black/20 p-3.5 ring-1 ring-white/5 ${row.available ? "" : "opacity-60"}`}
      title={row.view}
      aria-label={`${row.name}: ${row.view}`}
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
      </div>
      {row.available ? (
        <>
          <p className="flex items-baseline gap-2 tabular-nums">
            <span className="text-lg leading-none text-slate-50">{price(row.price)}</span>
            <span className={`text-xs ${tone(row.changePct)}`}>{pct(row.changePct, 2)} today</span>
          </p>
          <RangeBar row={row} />
          <LongTerm row={row} />
        </>
      ) : (
        <p className="text-xs text-slate-500">{row.view}</p>
      )}
    </li>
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
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-wine-400" />
              <span>{n}</span>
            </li>
          ))}
        </ul>
      )}
      {section.groups.map((g) => (
        <div key={g.id} className="mb-5 last:mb-0">
          <h3 className="mb-2 text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">{g.title}</h3>
          <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {g.rows.map((r) => (
              <Tile key={`${g.id}-${r.symbol}`} row={r} />
            ))}
          </ul>
        </div>
      ))}
      {editor}
      <p className="mt-3 text-[10px] leading-relaxed text-slate-500">
        Trend: indices compare the price with its 50- and 200-day averages (above both = uptrend, below both = downtrend). ETFs use 6- and 12-month
        returns (both up = uptrend, both down = downtrend). The bar shows where the price sits between its 52-week low and high. Tap and hold a tile for its one-line summary.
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
          <div key={r.symbol} className="min-w-0 rounded-xl bg-black/20 px-3 py-2 ring-1 ring-white/5">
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
