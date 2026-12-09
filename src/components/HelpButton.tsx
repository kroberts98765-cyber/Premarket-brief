"use client";

/** Floating "?" button (bottom right). Opens quick tips for the page you're on, with a link to the full guide. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const TIPS: { match: (p: string) => boolean; title: string; tips: string[] }[] = [
  {
    match: (p) => p === "/",
    title: "Today",
    tips: [
      "The top cards show key numbers; tap one to open its page. The badge is today's change (green up, red down).",
      "The Top-down tiles open Macro, Markets, Sectors, ETFs and Indices.",
      "Touch and drag the S&P 500 chart to see any day. Switch 1W, 1M, 3M or 1Y.",
      "'Worth your attention' shows the next big event and what changed since your last visit.",
      "Tap a day in the week strip to see its events. Tap a name in the table for its reason and score breakdown.",
      "Pull down from the top of the page to refresh.",
    ],
  },
  {
    match: (p) => ["/macro", "/markets", "/sectors", "/etfs", "/indices"].some((x) => p.startsWith(x)),
    title: "Top-down pages",
    tips: [
      "Read them in order with the numbered tabs at the top: 1 Macro, 2 Markets, 3 Sectors, 4 ETFs, 5 Indices.",
      "Macro = the big picture (rates, dollar, fear). Markets = index moves. Sectors = which parts of the market lead.",
      "'What's happening' at the top is written by simple rules from the data, not AI.",
      "Markets: breadth shows how many stocks joined in; movers are the biggest S&P 500 risers and fallers.",
      "Sectors: tap a heatmap column to sort, or a sector for its biggest companies.",
      "On ETFs, Indices and Sectors, tap a tile for its news, or switch to Table and tap a column to sort.",
      "What worked on the last refresh is on Setup & status → Data sources & delays.",
    ],
  },
  {
    match: (p) => p.startsWith("/calendar"),
    title: "Calendar",
    tips: [
      "Event load: darker squares mean more or bigger events that day.",
      "High impact (red) = CPI, jobs, central banks, mega-cap earnings. All times are UK time.",
    ],
  },
  {
    match: (p) => p.startsWith("/settings"),
    title: "Settings",
    tips: ["Shows your plan and what it includes.", "Pick a colour theme or your own colour; it only changes the accent. Green/red keep their meaning."],
  },
  {
    match: (p) => p.startsWith("/watchlist"),
    title: "Watchlist",
    tips: [
      "Everything you're watching in one place: your stocks, then your ETFs.",
      "Tap the small ☆ on any card in the app to add it, or use 'Add or remove' under each list.",
      "Watched stocks get a small score boost and their own company news. Watched ETFs get their own row on the ETFs page.",
      "Saved to your account, so the same on all your devices.",
    ],
  },
  {
    match: (p) => p.startsWith("/system"),
    title: "Setup & status",
    tips: ["Shows the database, loading data for every ticker, which sources worked, and what your data keys cover.", "Run 'Check my data coverage' again after changing keys."],
  },
];

export default function HelpButton() {
  const path = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const page = TIPS.find((t) => t.match(path)) ?? { title: "Help", tips: ["Tap any card for detail. Pull down from the top to refresh."] };

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (path.startsWith("/help")) return null;

  return (
    <>
      {open && <button type="button" aria-label="Close help" className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />}
      <div className="fixed bottom-[max(0.9rem,env(safe-area-inset-bottom))] right-4 z-40 flex flex-col items-end gap-3 md:bottom-6 md:right-6">
        {open && (
          <div role="dialog" aria-label={`Help: ${page.title}`} className="glass-panel w-[min(22rem,calc(100vw-2rem))] rounded-3xl bg-ink-800/70 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-400">Quick help</p>
              <button type="button" onClick={() => setOpen(false)} className="text-xs text-accent-300">
                Close
              </button>
            </div>
            <h3 className="mt-1 font-display text-lg font-medium text-white">{page.title}</h3>
            <ul className="mt-2 space-y-2 text-sm leading-snug text-slate-300">
              {page.tips.map((t) => (
                <li key={t} className="flex gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-accent-300" />
                  {t}
                </li>
              ))}
            </ul>
            <Link href="/help" className="glass-pill mt-4 block rounded-full px-4 py-2 text-center text-sm text-white">
              Open the full Help guide
            </Link>
          </div>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label="Help"
          className="glass-pill flex h-11 w-11 items-center justify-center rounded-full text-white shadow-[0_8px_24px_-8px_rgb(0_0_0/0.8)] transition active:scale-95"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M9.2 9.2a2.9 2.9 0 115 2.1c-1 .6-2.2 1.3-2.2 2.7M12 17.5h.01" />}
          </svg>
        </button>
      </div>
    </>
  );
}
