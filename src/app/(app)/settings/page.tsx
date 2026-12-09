"use client";

import Link from "next/link";
import { NoiseSwitch, ViewSwitch } from "@/components/ViewSwitch";
import { useTheme } from "@/components/ThemeProvider";
import { useBrief } from "@/components/BriefProvider";
import { useEffect, useState } from "react";
import { FEATURE_LABELS, PLANS, type Feature, type Plan } from "@/config/features";
import { scaleFromColour, THEMES } from "@/config/themes";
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
  const { watchlist, myEtfs } = useBrief();
  const [plan, setPlan] = useState<{ plan: Plan; features: string[] } | null>(null);
  useEffect(() => {
    fetch("/api/system/status", { cache: "no-store" })
      .then((r) => r.json())
      .then((s) => setPlan({ plan: s.user.plan, features: s.user.features }))
      .catch(() => setPlan({ plan: "pro", features: [] }));
  }, []);
  const customColour = theme.id === "custom" && theme.colour ? theme.colour : "#3b82f6";
  const custom = scaleFromColour(customColour);

  return (
    <>
      <div className="px-1 pt-1">
        <h2 className="font-display text-2xl font-medium tracking-tight text-white">Settings</h2>
        <p className="mt-0.5 text-sm text-slate-400">Your plan, colour theme and lists.</p>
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

      <Panel title="Your plan" hint="The app is private to you. Plans are set up for later; which plan gets what is decided in src/config/features.ts.">
        {plan ? (
          <>
            <p className="flex items-center gap-3">
              <span className="rounded-full bg-accent-500/50 px-3 py-1 text-sm font-medium text-white ring-1 ring-accent-300/40 shadow-[0_0_20px_-6px_rgb(var(--accent-400)/0.9)]">{PLANS[plan.plan].label}</span>
              <span className="text-sm text-slate-300">{PLANS[plan.plan].description}</span>
            </p>
            <p className="mt-4 text-xs text-slate-500">Included ({plan.features.length})</p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {plan.features.map((f) => (
                <li key={f} className="glass-pill rounded-full px-2.5 py-1 text-xs text-slate-200">
                  {FEATURE_LABELS[f as Feature] ?? f}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] text-slate-500">Some features arrive in later build stages. AI summaries aren&apos;t built yet.</p>
          </>
        ) : (
          <p className="text-sm text-slate-500">Loading…</p>
        )}
      </Panel>

      <Panel title="Your lists">
        <div className="flex flex-wrap gap-3">
          <Link href="/watchlist" className="glass-pill rounded-2xl px-4 py-2 text-sm text-slate-100">
            Watchlist ({watchlist?.length ?? 0} stocks · {myEtfs?.length ?? 0} ETFs)
          </Link>
        </div>
      </Panel>

      <Panel title="Your view" hint="Switch whenever you like, here or at the top of Today. It changes what comes first, not what's there. Saved to your account.">
        <ViewSwitch />
        <ul className="mt-3 space-y-1 text-xs text-slate-400">
          <li><b className="font-medium text-slate-200">Day</b>: Today opens with the S&amp;P 500 chart (1 week), today&apos;s events and today&apos;s names. The Screener starts sorted by today&apos;s risers.</li>
          <li><b className="font-medium text-slate-200">Swing</b>: Today opens with this week&apos;s names and upcoming events. The Screener starts sorted by the best past month.</li>
          <li><b className="font-medium text-slate-200">Long-term</b>: Today opens with the top long-term picks and the big picture; the chart shows 1 year. The Screener starts sorted by overall score.</li>
        </ul>
      </Panel>

      <Panel title="Noise filter" hint="Hides things that rarely matter. Anything hidden shows a small 'Show' link, so nothing is lost.">
        <NoiseSwitch />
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
