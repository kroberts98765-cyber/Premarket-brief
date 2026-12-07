"use client";

/**
 * The app frame: glass top bar with pill navigation, a slim icon rail on wide screens (iPad landscape),
 * a bottom tab bar on narrow screens, pull-to-refresh, loading bar, messages and the footer.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBrief } from "./BriefProvider";
import PullToRefresh from "./PullToRefresh";
import { LogoMark, WordmarkText } from "./Wordmark";
import { APP, APP_FULL_NAME } from "@/config/app";
import { formatUkDateTime } from "@/lib/time";

type NavItem = { href: string; label: string; icon: React.ReactNode };

const ICONS = {
  today: <path d="M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6L4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 16a4 4 0 100-8 4 4 0 000 8z" />,
  markets: <path d="M4 20V11M10 20V5M16 20v-6M22 20H2" />,
  calendar: <path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2" />,
  help: <path d="M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9.5a2.5 2.5 0 114 2c-.9.5-1.5 1.1-1.5 2M12 17h.01" />,
  settings: <path d="M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />,
  setup: <path d="M4 7h16M4 12h16M4 17h10M18 15v4M16 17h4" />,
  lock: <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3" />,
};

const MAIN_NAV: NavItem[] = [
  { href: "/", label: "Today", icon: ICONS.today },
  { href: "/markets", label: "Markets", icon: ICONS.markets },
  { href: "/calendar", label: "Calendar", icon: ICONS.calendar },
  { href: "/help", label: "Help", icon: ICONS.help },
];

function Icon({ children, size = 20 }: { children: React.ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? "/";
  const { brief, loading, elapsed, error, toast, refresh } = useBrief();
  const failed = brief?.sources.filter((s) => s.state === "failed") ?? [];
  const partlySample = !!brief && !brief.sampleMode && [brief.macro.sample, brief.markets.sample, brief.stocks.sample, brief.calendar.sample].some(Boolean);
  const ageHours = brief ? (Date.now() - new Date(brief.generatedAt).getTime()) / 3_600_000 : 0;

  return (
    <div className="mx-auto max-w-7xl lg:grid lg:grid-cols-[5rem_minmax(0,1fr)]">
      <PullToRefresh onRefresh={() => void refresh()} busy={loading} />

      {/* Slim icon rail (iPad landscape and wider) */}
      <aside className="sticky top-0 hidden h-screen flex-col items-center gap-3 py-6 pl-4 lg:flex">
        <Link href="/" aria-label={APP_FULL_NAME} className="mb-6">
          <LogoMark size={42} />
        </Link>
        <nav className="flex flex-col gap-3" aria-label="Quick links">
          {[...MAIN_NAV, { href: "/settings", label: "Settings", icon: ICONS.settings }].map((n) => (
            <Link
              key={n.href}
              href={n.href}
              title={n.label}
              aria-label={n.label}
              className={`flex h-12 w-12 items-center justify-center rounded-full ring-1 transition ${
                isActive(path, n.href)
                  ? "bg-accent-500/40 text-accent-200 ring-accent-400/50 shadow-[0_0_18px_-2px_rgb(var(--accent-400)/0.6)]"
                  : "bg-white/[0.04] text-slate-400 ring-white/10 hover:text-slate-200"
              }`}
            >
              <Icon>{n.icon}</Icon>
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-3">
          <Link href="/system" title="Setup & status" aria-label="Setup & status" className="flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.04] text-slate-400 ring-1 ring-white/10">
            <Icon>{ICONS.setup}</Icon>
          </Link>
          <form method="POST" action="/api/logout">
            <button type="submit" title="Lock app" aria-label="Lock app" className="flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.04] text-slate-400 ring-1 ring-white/10">
              <Icon>{ICONS.lock}</Icon>
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0 pb-32 md:pb-12">
        {/* Top bar */}
        <header className="sticky top-0 z-20 bg-gradient-to-b from-ink via-ink/85 to-transparent px-4 pb-3 pt-[max(0.9rem,env(safe-area-inset-top))]">
          <div className="flex items-center gap-3 rounded-[1.75rem] bg-ink-800/80 py-2 pl-3 pr-2 ring-1 ring-white/10 backdrop-blur-xl">
            <Link href="/" className="flex min-w-0 items-center gap-3 lg:hidden" aria-label={APP_FULL_NAME}>
              <LogoMark size={36} />
            </Link>
            <div className="min-w-0 flex-1 md:flex-none">
              <h1 className="min-w-0" aria-label={APP_FULL_NAME}>
                <WordmarkText />
              </h1>
              <div className="mt-1 flex min-w-0 items-center gap-2">
                <p className="truncate text-[11px] text-slate-400">Updated {brief ? `${formatUkDateTime(brief.generatedAt)} UK` : "…"}</p>
                {(brief?.sampleMode || partlySample) && (
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-white/5 px-1.5 py-px text-[9px] font-medium uppercase tracking-wider text-slate-400 ring-1 ring-white/10">
                    {brief?.sampleMode ? "Sample data" : "Partly sample"}
                  </span>
                )}
              </div>
            </div>

            {/* Pill navigation (iPad and wider) */}
            <nav className="mx-auto hidden items-center gap-1 rounded-full bg-black/35 p-1 ring-1 ring-white/10 md:flex" aria-label="Main">
              {MAIN_NAV.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className={`rounded-full px-4 py-2 text-sm transition ${
                    isActive(path, n.href)
                      ? "bg-accent-500/45 text-white ring-1 ring-accent-400/50 shadow-[0_0_20px_-4px_rgb(var(--accent-400)/0.7)]"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {n.label}
                </Link>
              ))}
            </nav>

            <Link
              href="/settings"
              aria-label="Settings"
              title="Settings"
              className={`hidden h-10 w-10 shrink-0 items-center justify-center rounded-full ring-1 md:flex lg:hidden ${
                isActive(path, "/settings") ? "bg-accent-500/40 text-accent-200 ring-accent-400/50" : "bg-white/[0.04] text-slate-300 ring-white/10"
              }`}
            >
              <Icon size={18}>{ICONS.settings}</Icon>
            </Link>
          </div>
          {loading && (
            <div className="mx-6 mt-1.5 h-0.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Refreshing">
              <div className="h-full w-1/3 animate-indeterminate rounded-full bg-gradient-to-r from-accent-300 to-accent-500" />
            </div>
          )}
        </header>

        {toast && (
          <div className="pointer-events-none fixed inset-x-0 bottom-24 z-30 flex justify-center px-4 pb-[env(safe-area-inset-bottom)] md:bottom-8" role="status">
            <p
              className={`rounded-full px-4 py-2 text-sm shadow-xl ring-1 backdrop-blur-xl ${
                toast.ok ? "bg-ink-800/95 text-sea-300 ring-sea-400/30" : "bg-ink-800/95 text-copper-300 ring-copper-400/30"
              }`}
            >
              {toast.text}
            </p>
          </div>
        )}

        <main className={`space-y-4 px-4 pt-2 transition-opacity ${loading && brief ? "opacity-80" : ""}`} aria-busy={loading}>
          {loading && (
            <p className="text-center text-xs text-slate-400">
              Fetching market data, calendar, news and scores…{elapsed >= 8 ? " (first refresh of the day can take up to 30s)" : ""}
            </p>
          )}
          {!loading && brief && ageHours >= 6 && (
            <p className="rounded-2xl bg-white/5 p-3 text-sm text-slate-300 ring-1 ring-white/10">
              This briefing is from {formatUkDateTime(brief.generatedAt)} UK. Pull down from the top to refresh.
            </p>
          )}
          {error && <p className="rounded-2xl bg-wine-500/15 p-3 text-sm text-wine-300 ring-1 ring-wine-400/30">{error}</p>}
          {failed.length > 0 && (
            <p className="rounded-2xl bg-copper-500/10 p-3 text-sm text-copper-300 ring-1 ring-copper-400/30">
              Some sources failed: {failed.map((s) => `${s.name.split(" (")[0]}${s.detail ? ` (${s.detail})` : ""}`).join(", ")}. Everything else is shown.
            </p>
          )}
          {children}
        </main>

        <footer className="mt-10 flex flex-col items-center gap-3 px-4 text-center text-xs text-slate-500">
          <p>{APP.footer}</p>
          <div className="flex gap-4 lg:hidden">
            <Link href="/system" className="underline underline-offset-4">
              Setup & status
            </Link>
            <form method="POST" action="/api/logout">
              <button type="submit" className="underline underline-offset-4">
                Lock app
              </button>
            </form>
          </div>
        </footer>
      </div>

      {/* Bottom tab bar (phones and narrow screens) */}
      <nav className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-ink via-ink/80 to-transparent px-4 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-6 md:hidden" aria-label="Main">
        <div className="mx-auto flex max-w-lg justify-around rounded-3xl bg-ink-800/90 px-2 py-2 ring-1 ring-white/10 backdrop-blur-xl">
          {[...MAIN_NAV, { href: "/settings", label: "Settings", icon: ICONS.settings }].map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[10px] ${isActive(path, n.href) ? "text-accent-300" : "text-slate-400"}`}
            >
              <Icon>{n.icon}</Icon>
              {n.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
