"use client";

/**
 * The five top-down pages (Macro → Markets → Sectors → ETFs → Indices): a shared page header with a tab
 * strip to move between them, and the row of shortcut tiles on Today that open each page.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Briefing, EtfSection, Tone } from "@/lib/types";
import { glass, toneDot } from "@/lib/theme";
import { moodCounts } from "./Widgets";

export const TOP_DOWN = [
  { href: "/macro", label: "Macro", blurb: "Rates, the dollar, fear gauge, oil and gold" },
  { href: "/markets", label: "Markets", blurb: "US and UK index moves today" },
  { href: "/sectors", label: "Sectors", blurb: "Which US sectors are leading and lagging" },
  { href: "/etfs", label: "ETFs", blurb: "Core ETFs, bonds, commodities, regions and yours" },
  { href: "/indices", label: "Indices", blurb: "Global indices and their long-term trends" },
] as const;

/** Tab strip shown at the top of each top-down page. */
export function TopDownTabs() {
  const path = usePathname() ?? "";
  return (
    <nav className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 py-1" aria-label="Top-down pages">
      {TOP_DOWN.map((t, i) => {
        const active = path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition ${
              active ? "glass-pill text-white shadow-[0_0_20px_-8px_rgb(var(--accent-400)/0.9)]" : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-100"
            }`}
          >
            <span className="text-[10px] tabular-nums text-slate-500">{i + 1}</span>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Page header: tabs, title, one-line description and the page's headline. */
export function TopDownHeader({ title, blurb, headline, tone }: { title: string; blurb: string; headline?: string; tone?: Tone }) {
  return (
    <div className="space-y-3 px-1 pt-1">
      <TopDownTabs />
      <div>
        <h2 className="font-display text-2xl font-medium tracking-tight text-white">{title}</h2>
        <p className="mt-0.5 text-sm text-slate-400">{blurb}</p>
      </div>
      {headline && (
        <p className="flex items-start gap-2 font-display text-lg font-medium leading-snug text-slate-50">
          <span className={`mt-2.5 h-2 w-2 shrink-0 rounded-full ${toneDot[tone ?? "neutral"]}`} aria-hidden />
          {headline}
        </p>
      )}
    </div>
  );
}

/** A plain glass panel with a small heading. */
export function Panel({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl p-4 sm:p-5 ${glass} ${className}`}>
      {title && <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">{title}</h3>}
      {children}
    </section>
  );
}

/** Today: one tile per top-down page, each showing its one-line summary. Tapping opens that page. */
export function TopDownTiles({ brief, etfs }: { brief: Briefing; etfs: EtfSection | null }) {
  const c = moodCounts(brief.markets.sectors ?? []);
  const rowsOf = (id: string) => etfs?.groups.find((g) => g.id === id)?.rows.filter((r) => r.available) ?? [];
  const trendLine = (id: string, noun: string) => {
    const rows = rowsOf(id);
    if (!etfs) return "Loading…";
    if (!rows.length) return `No ${noun} data yet`;
    return `${rows.filter((r) => r.trend === "Uptrend").length} of ${rows.length} ${noun} in an uptrend`;
  };
  const etfRows = ["core", "assets", "mine"].flatMap(rowsOf);
  const tiles: { href: string; label: string; line: string; tone?: Tone }[] = [
    { href: "/macro", label: "Macro", line: brief.macro.headline, tone: brief.macro.tone },
    { href: "/markets", label: "Markets", line: brief.markets.headline, tone: brief.markets.tone },
    { href: "/sectors", label: "Sectors", line: c.total ? `${c.up} of ${c.total} sectors up today` : "No sector data yet" },
    {
      href: "/etfs",
      label: "ETFs",
      line: !etfs ? "Loading…" : etfRows.length ? `${etfRows.filter((r) => r.trend === "Uptrend").length} of ${etfRows.length} ETFs in an uptrend` : "No ETF data yet",
    },
    { href: "/indices", label: "Indices", line: trendLine("indices", "indices") },
  ];
  return (
    <section aria-label="Top-down pages">
      <p className="mb-2 px-1 text-xs text-slate-400">Top-down: tap to open</p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {tiles.map((t, i) => (
          <Link key={t.href} href={t.href} className="glass-panel group flex flex-col rounded-3xl p-4 transition active:scale-[0.98]">
            <span className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400">
              <span className="tabular-nums text-slate-500">{i + 1}</span>
              {t.tone && <span className={`h-1.5 w-1.5 rounded-full ${toneDot[t.tone]}`} aria-hidden />}
              {t.label}
            </span>
            <span className="mt-2 line-clamp-3 text-sm leading-snug text-slate-100">{t.line}</span>
            <span className="mt-auto pt-3 text-xs text-accent-300">Open {t.label} →</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
