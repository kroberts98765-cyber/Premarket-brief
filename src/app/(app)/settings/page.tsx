"use client";

import Link from "next/link";
import { useTheme } from "@/components/ThemeProvider";
import { useBrief } from "@/components/BriefProvider";
import WatchlistEditor from "@/components/WatchlistEditor";
import { scaleFromColour, THEMES } from "@/config/themes";
import { SETTINGS } from "@/config/settings";
import { glass } from "@/lib/theme";

function Panel({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className={`rounded-3xl p-4 sm:p-5 ${glass}`}>
      <h3 className="text-sm font-medium text-slate-100">{title}</h3>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Swatch({ from, to, selected, label, onClick }: { from: string; to: string; selected: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex flex-col items-center gap-2 rounded-2xl p-2 text-xs transition ${selected ? "bg-white/10 text-white ring-1 ring-white/30" : "text-slate-400 hover:text-slate-200"}`}
    >
      <span className="h-12 w-12 rounded-full ring-1 ring-white/15" style={{ background: `linear-gradient(135deg, ${from}, ${to})`, boxShadow: selected ? `0 0 22px -4px ${from}` : undefined }} />
      {label}
    </button>
  );
}

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { watchlist, setWatchlist } = useBrief();
  const customColour = theme.id === "custom" && theme.colour ? theme.colour : "#3b82f6";
  const custom = scaleFromColour(customColour);

  return (
    <>
      <div className="px-1 pt-1">
        <h2 className="font-display text-2xl font-medium tracking-tight text-white">Settings</h2>
        <p className="mt-0.5 text-sm text-slate-400">Saved on this device.</p>
      </div>

      <Panel title="Colour theme" hint="Changes the accent: glow, buttons, the active page and the chart line. Green for up and red for down never change.">
        <div className="flex flex-wrap gap-2">
          {THEMES.map((t) => (
            <Swatch key={t.id} label={t.label} from={t.scale["400"]} to={t.scale["800"]} selected={theme.id === t.id} onClick={() => setTheme({ id: t.id })} />
          ))}
          <label
            className={`relative flex cursor-pointer flex-col items-center gap-2 rounded-2xl p-2 text-xs transition ${theme.id === "custom" ? "bg-white/10 text-white ring-1 ring-white/30" : "text-slate-400"}`}
          >
            <span
              className="flex h-12 w-12 items-center justify-center rounded-full text-lg text-white ring-1 ring-white/15"
              style={{ background: theme.id === "custom" ? `linear-gradient(135deg, ${custom["400"]}, ${custom["800"]})` : "conic-gradient(#ef4444, #f59e0b, #22c55e, #3b82f6, #a855f7, #ef4444)" }}
            >
              {theme.id === "custom" ? "" : "+"}
            </span>
            Your own
            <input
              type="color"
              value={customColour}
              onChange={(e) => setTheme({ id: "custom", colour: e.target.value })}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              aria-label="Pick your own accent colour"
            />
          </label>
        </div>
        {theme.id === "custom" && (
          <p className="mt-3 text-xs text-slate-500">
            Your colour: <span className="font-mono text-slate-300">{customColour}</span>. Tap &quot;Your own&quot; again to change it. Very light colours are darkened a little so text stays readable.
          </p>
        )}
      </Panel>

      <div id="watchlist" className="scroll-mt-24" />
      <Panel title="Watchlist" hint="Watchlist stocks get a score boost and their own company news.">
        {watchlist ? <WatchlistEditor list={watchlist} max={SETTINGS.scoring.watchlistMax} onChange={setWatchlist} /> : <p className="text-sm text-slate-500">Loading…</p>}
      </Panel>

      <Panel title="Coming in later stages" hint="Your trading style (long-term, swing or day trader) and a noise filter will appear here.">
        <p className="text-sm text-slate-400">Nothing to set yet.</p>
      </Panel>

      <Panel title="Data and app">
        <div className="flex flex-wrap gap-3">
          <Link href="/system" className="rounded-2xl bg-white/[0.06] px-4 py-2 text-sm text-slate-100 ring-1 ring-white/10">
            Setup & status
          </Link>
          <Link href="/help" className="rounded-2xl bg-white/[0.06] px-4 py-2 text-sm text-slate-100 ring-1 ring-white/10">
            Help
          </Link>
          <form method="POST" action="/api/logout">
            <button type="submit" className="rounded-2xl bg-white/[0.06] px-4 py-2 text-sm text-slate-100 ring-1 ring-white/10">
              Lock app
            </button>
          </form>
        </div>
      </Panel>
    </>
  );
}
