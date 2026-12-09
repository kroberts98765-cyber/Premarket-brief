"use client";

import { useBrief } from "@/components/BriefProvider";
import { NOISE_LEVELS, VIEWS } from "@/lib/prefs";

/** Day / Swing / Long-term: switch whenever you like. Remembered on all your devices until you switch again. */
export function ViewSwitch({ showBlurb = true }: { showBlurb?: boolean }) {
  const { prefs, setPrefs } = useBrief();
  const cur = VIEWS.find((v) => v.id === prefs.view)!;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <div className="glass-pill flex rounded-full p-1" role="radiogroup" aria-label="Your view">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            role="radio"
            aria-checked={prefs.view === v.id}
            onClick={() => setPrefs({ view: v.id })}
            className={`rounded-full px-3 py-1 text-xs transition ${prefs.view === v.id ? "bg-accent-500/60 text-white" : "text-slate-400 hover:text-slate-200"}`}
          >
            {v.label}
          </button>
        ))}
      </div>
      {showBlurb && <p className="text-xs text-slate-400">{cur.blurb}</p>}
    </div>
  );
}

/** Off / Normal / Strict. */
export function NoiseSwitch() {
  const { prefs, setPrefs } = useBrief();
  const cur = NOISE_LEVELS.find((v) => v.id === prefs.noise)!;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <div className="glass-pill flex rounded-full p-1" role="radiogroup" aria-label="Noise filter">
        {NOISE_LEVELS.map((v) => (
          <button
            key={v.id}
            type="button"
            role="radio"
            aria-checked={prefs.noise === v.id}
            onClick={() => setPrefs({ noise: v.id })}
            className={`rounded-full px-3 py-1 text-xs transition ${prefs.noise === v.id ? "bg-accent-500/60 text-white" : "text-slate-400 hover:text-slate-200"}`}
          >
            {v.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-slate-400">{cur.blurb}</p>
    </div>
  );
}

/** "3 hidden by the noise filter · Show" */
export function HiddenNote({ n, open, onToggle }: { n: number; open: boolean; onToggle: () => void }) {
  if (n === 0) return null;
  return (
    <p className="mt-2 text-[11px] text-slate-500">
      {n} hidden by the noise filter ·{" "}
      <button type="button" onClick={onToggle} className="text-accent-300">
        {open ? "Hide again" : "Show"}
      </button>
    </p>
  );
}
