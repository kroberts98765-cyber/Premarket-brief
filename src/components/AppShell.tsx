"use client";

/**
 * The app frame: a labelled glass side panel (iPad landscape and wider), a slide-in menu on smaller
 * screens, a slim top bar, bottom tabs on phones, the floating help button, pull-to-refresh and messages.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useBrief } from "./BriefProvider";
import PullToRefresh from "./PullToRefresh";
import HelpButton from "./HelpButton";
import { LogoMark, WordmarkText } from "./Wordmark";
import { APP, APP_FULL_NAME } from "@/config/app";
import { formatUkDateTime } from "@/lib/time";

const ICONS = {
  today: <path d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" />,
  markets: <path d="M4 20V11M10 20V5M16 20v-6M22 20H2" />,
  macro: <path d="M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />,
  sectors: <path d="M12 3v9h9a9 9 0 11-9-9zM15 3.5A9 9 0 0120.5 9H15z" />,
  indices: <path d="M3 17l5-5 4 3 8-8M15 7h5v5" />,
  calendar: <path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2" />,
  watchlist: <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" />,
  etfs: <path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5" />,
  settings: <path d="M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />,
  setup: <path d="M4 7h16M4 12h16M4 17h10M18 15v4M16 17h4" />,
  help: <path d="M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9.5a2.5 2.5 0 114 2c-.9.5-1.5 1.1-1.5 2M12 17h.01" />,
  lock: <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  screener: <path d="M3 5h18l-7 8v5l-4 2v-7z" />,
  search: <path d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4" />,
  why: <path d="M13 2L4.5 13.5H11L10 22l8.5-11.5H12z" />,
  shortlist: <path d="M9 6h11M9 12h11M9 18h11M3.5 6l1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2" />,
};

type Item = { href: string; label: string; icon: keyof typeof ICONS };
const MAIN: Item[] = [
  { href: "/", label: "Today", icon: "today" },
  { href: "/calendar", label: "Calendar", icon: "calendar" },
  { href: "/t", label: "Find a stock or ETF", icon: "search" },
  { href: "/screener", label: "Screener", icon: "screener" },
  { href: "/shortlist", label: "1–2 year shortlist", icon: "shortlist" },
  { href: "/why", label: "Top risers / fallers", icon: "why" },
];
/** The top-down pages, in reading order. */
const TOP_DOWN: Item[] = [
  { href: "/macro", label: "Macro", icon: "macro" },
  { href: "/markets", label: "Markets", icon: "markets" },
  { href: "/sectors", label: "Sectors", icon: "sectors" },
  { href: "/etfs", label: "ETFs", icon: "etfs" },
  { href: "/indices", label: "Indices", icon: "indices" },
];
const LISTS: Item[] = [
  { href: "/watchlist", label: "Watchlist", icon: "watchlist" },
  { href: "/my-etfs", label: "My ETFs", icon: "etfs" },
];
/** Phone bottom tabs: "Markets" opens the top-down pages, which have their own tab strip. */
const TABS: Item[] = [MAIN[0], TOP_DOWN[1], MAIN[1], { href: "/settings", label: "Settings", icon: "settings" }];

function Icon({ name, size = 18 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {ICONS[name]}
    </svg>
  );
}

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : !href.includes("#") && (path === href || path.startsWith(`${href}/`)));

function NavLink({ item, path, onClick, compact = false }: { item: Item; path: string; onClick?: () => void; compact?: boolean }) {
  const active = isActive(path, item.href);
  return (
    <Link
      href={item.href}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-2xl px-3 ${compact ? "py-1.5" : "py-2.5"} text-sm transition ${
        active ? "glass-pill text-white shadow-[0_0_24px_-8px_rgb(var(--accent-400)/0.9)]" : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-100"
      }`}
    >
      <span className={active ? "text-accent-300" : ""}>
        <Icon name={item.icon} />
      </span>
      {item.label}
    </Link>
  );
}

function SidePanel({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  return (
    <div className="glass-panel no-scrollbar flex h-full flex-col overflow-y-auto rounded-[2rem] p-4">
      <Link href="/" onClick={onNavigate} className="flex items-center gap-3 px-1 pb-4 pt-1" aria-label={APP_FULL_NAME}>
        <LogoMark size={36} />
        <WordmarkText size="sm" />
      </Link>
      <nav className="flex flex-col gap-1" aria-label="Main">
        <NavLink item={MAIN[0]} path={path} onClick={onNavigate} />
        <NavLink item={MAIN[5]} path={path} onClick={onNavigate} />
        <NavLink item={MAIN[2]} path={path} onClick={onNavigate} />
        <NavLink item={MAIN[3]} path={path} onClick={onNavigate} />
        <NavLink item={MAIN[4]} path={path} onClick={onNavigate} />
        <p className="mb-0.5 mt-3 px-3 text-[11px] text-slate-500">Top-down</p>
        {TOP_DOWN.map((i) => (
          <NavLink key={i.href} item={i} path={path} onClick={onNavigate} compact />
        ))}
        <div className="mt-3" />
        <NavLink item={MAIN[1]} path={path} onClick={onNavigate} />
      </nav>
      <p className="mb-1 mt-4 px-3 text-[11px] text-slate-500">Your lists</p>
      <nav className="flex flex-col gap-1" aria-label="Your lists">
        {LISTS.map((i) => (
          <NavLink key={i.href} item={i} path={path} onClick={onNavigate} />
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-1 border-t border-white/10 pt-3">
        <NavLink item={{ href: "/settings", label: "Settings", icon: "settings" }} path={path} onClick={onNavigate} />
        <NavLink item={{ href: "/system", label: "Setup & status", icon: "setup" }} path={path} onClick={onNavigate} />
        <NavLink item={{ href: "/help", label: "Get help", icon: "help" }} path={path} onClick={onNavigate} />
        <form method="POST" action="/api/logout">
          <button type="submit" className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm text-slate-400 hover:bg-white/[0.04] hover:text-slate-100">
            <Icon name="lock" />
            Lock app
          </button>
        </form>
      </div>
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? "/";
  const { brief, loading, elapsed, error, toast, refresh } = useBrief();
  const [drawer, setDrawer] = useState(false);
  const failed = brief?.sources.filter((s) => s.state === "failed") ?? [];
  const partlySample = !!brief && !brief.sampleMode && [brief.macro.sample, brief.markets.sample, brief.stocks.sample, brief.calendar.sample].some(Boolean);
  const ageHours = brief ? (Date.now() - new Date(brief.generatedAt).getTime()) / 3_600_000 : 0;

  useEffect(() => setDrawer(false), [path]);

  return (
    <div className="mx-auto max-w-[96rem] lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:gap-2">
      <PullToRefresh onRefresh={() => void refresh()} busy={loading} />

      {/* Side panel (iPad landscape and wider) */}
      <aside className="sticky top-0 hidden h-screen py-4 pl-4 lg:block">
        <SidePanel path={path} />
      </aside>

      {/* Slide-in menu (portrait iPad and phones) */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-label="Menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] p-3">
            <SidePanel path={path} onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      )}

      <div className="min-w-0 pb-32 md:pb-16">
        {/* Slim top bar */}
        <header className="sticky top-0 z-20 bg-gradient-to-b from-ink via-ink/80 to-transparent px-4 pb-3 pt-[max(0.9rem,env(safe-area-inset-top))]">
          <div className="glass-panel flex items-center gap-3 rounded-full py-2 pl-2 pr-4">
            <button
              type="button"
              onClick={() => setDrawer(true)}
              aria-label="Open menu"
              className="glass-pill flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-200 lg:hidden"
            >
              <Icon name="menu" />
            </button>
            <Link href="/" className="flex min-w-0 items-center gap-2 lg:hidden" aria-label={APP_FULL_NAME}>
              <LogoMark size={30} />
              <span className="hidden sm:block">
                <WordmarkText />
              </span>
            </Link>
            <div className="ml-auto flex min-w-0 items-center gap-2 lg:ml-2">
              <span className={`h-2 w-2 shrink-0 rounded-full ${loading ? "animate-pulse bg-accent-300" : failed.length ? "bg-copper-400" : "bg-sea-400"}`} aria-hidden />
              <p className="truncate text-xs text-slate-300">
                {loading ? "Refreshing…" : `Updated ${brief ? `${formatUkDateTime(brief.generatedAt)} UK` : "…"}`}
              </p>
              {(brief?.sampleMode || partlySample) && (
                <span className="shrink-0 whitespace-nowrap rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-400 ring-1 ring-white/10">
                  {brief?.sampleMode ? "Sample data" : "Partly sample"}
                </span>
              )}
            </div>
            <p className="ml-auto hidden text-xs text-slate-500 xl:block">Pull down to refresh</p>
          </div>
          {loading && (
            <div className="mx-8 mt-1.5 h-0.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Refreshing">
              <div className="h-full w-1/3 animate-indeterminate rounded-full bg-gradient-to-r from-accent-300 to-accent-500" />
            </div>
          )}
        </header>

        {toast && (
          <div className="pointer-events-none fixed inset-x-0 bottom-24 z-30 flex justify-center px-20 pb-[env(safe-area-inset-bottom)] md:bottom-8" role="status">
            <p className={`glass-panel rounded-full px-4 py-2 text-sm ${toast.ok ? "text-sea-300" : "text-copper-300"}`}>{toast.text}</p>
          </div>
        )}

        <main className={`space-y-4 px-4 pt-1 transition-opacity ${loading && brief ? "opacity-80" : ""}`} aria-busy={loading}>
          {loading && elapsed >= 8 && <p className="text-center text-xs text-slate-400">The first refresh of the day can take up to 30 seconds…</p>}
          {!loading && brief && ageHours >= 6 && (
            <p className="glass-panel rounded-2xl p-3 text-sm text-slate-300">This briefing is from {formatUkDateTime(brief.generatedAt)} UK. Pull down from the top to refresh.</p>
          )}
          {error && <p className="rounded-2xl bg-wine-500/15 p-3 text-sm text-wine-300 ring-1 ring-wine-400/30">{error}</p>}
          {failed.length > 0 && (
            <p className="rounded-2xl bg-copper-500/10 p-3 text-sm text-copper-300 ring-1 ring-copper-400/30">
              Some sources failed: {failed.map((s) => `${s.name.split(" (")[0]}${s.detail ? ` (${s.detail})` : ""}`).join(", ")}. Everything else is shown.
            </p>
          )}
          {children}
        </main>

        <footer className="mt-10 px-4 text-center text-xs text-slate-500">{APP.footer}</footer>
      </div>

      <HelpButton />

      {/* Bottom tab bar (phones) */}
      <nav className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-ink via-ink/80 to-transparent px-4 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-6 md:hidden" aria-label="Tabs">
        <div className="glass-panel mr-16 flex justify-around rounded-3xl px-2 py-2">
          {TABS.map((n) => (
            <Link key={n.href} href={n.href} className={`flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[10px] ${isActive(path, n.href) ? "text-accent-300" : "text-slate-400"}`}>
              <Icon name={n.icon} size={20} />
              {n.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
